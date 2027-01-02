package server

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"regexp"
	"sort"
	"strconv"
	"sync"
	"time"

	"github.com/gin-gonic/gin"

	"blog-server/internal/httpx"
)

const githubUser = "luo6667"
const giteeUser = "fantasyluo66"
const contributionCacheTTL = 24 * time.Hour
const contributionRefreshRetry = 5 * time.Minute
const contributionWindowDays = 365

type contributionDay struct {
	Date  string `json:"date"`
	Count int    `json:"count"`
	Level int    `json:"level"`
}
type contributionSource struct {
	Status string            `json:"status"`
	Total  int               `json:"total"`
	Days   []contributionDay `json:"days"`
}

func (s contributionSource) MarshalJSON() ([]byte, error) {
	type plain contributionSource
	if s.Days == nil {
		s.Days = []contributionDay{}
	}
	return json.Marshal(plain(s))
}

type contributionData struct {
	StartDate string             `json:"startDate"`
	EndDate   string             `json:"endDate"`
	GitHub    contributionSource `json:"github"`
	Gitee     contributionSource `json:"gitee"`
}
type contributionCache struct {
	value contributionSource
	at    time.Time
}

func (c contributionCache) current(now time.Time) contributionSource {
	source := c.value
	if len(source.Days) == 0 {
		source.Status = "unavailable"
	} else if now.Sub(c.at) >= contributionCacheTTL {
		source.Status = "stale"
	}
	return source
}

var contributionState struct {
	sync.Mutex
	github, gitee contributionCache
	refreshing    bool
	lastRefresh   time.Time
	loading       chan struct{}
}
var contributionClient = &http.Client{Timeout: 6 * time.Second}
var giteeDayPattern = regexp.MustCompile(`data-content=\\?'([0-9]+)个贡献：[0-9]{4}-[0-9]{2}-[0-9]{2}\\?'.*?date=\\?'([0-9]{8})\\?'`)

func (a *App) contributions(c *gin.Context) error {
	now := time.Now().UTC()
	var data contributionData
	if cached, exists, fresh := cachedContributions(); exists {
		if !fresh {
			go a.refreshContributions(now)
		}
		data = cached
	} else {
		data = a.loadContributions(c.Request.Context(), now)
	}
	c.Header("Cache-Control", "public, max-age=300")
	httpx.Success(c, data.recent(now))
	return nil
}

func (data contributionData) recent(today time.Time) contributionData {
	data.StartDate = today.AddDate(0, 0, 1-contributionWindowDays).Format(time.DateOnly)
	data.EndDate = today.Format(time.DateOnly)
	data.GitHub = data.GitHub.within(data.StartDate, data.EndDate)
	data.Gitee = data.Gitee.within(data.StartDate, data.EndDate)
	return data
}

func (s contributionSource) within(start, end string) contributionSource {
	result := contributionSource{Status: s.Status}
	for _, day := range s.Days {
		if day.Date >= start && day.Date <= end {
			result.Days = append(result.Days, day)
			result.Total += day.Count
		}
	}
	return result
}

// loadContributions 合并冷启动时的并发请求：只有第一个请求拉取上游，
// 其余请求等待同一次结果，避免同时打满 GitHub/Gitee。
func (a *App) loadContributions(ctx context.Context, today time.Time) contributionData {
	contributionState.Lock()
	if waiting := contributionState.loading; waiting != nil {
		contributionState.Unlock()
		select {
		case <-waiting:
		case <-ctx.Done():
		}
		if data, exists, _ := cachedContributions(); exists {
			return data
		}
		return unavailableContributions()
	}
	done := make(chan struct{})
	contributionState.loading = done
	contributionState.Unlock()

	defer func() {
		contributionState.Lock()
		contributionState.loading = nil
		close(done)
		contributionState.Unlock()
	}()
	return a.fetchContributions(ctx, today)
}

func unavailableContributions() contributionData {
	return contributionData{
		GitHub: contributionSource{Status: "unavailable"},
		Gitee:  contributionSource{Status: "unavailable"},
	}
}

func (a *App) refreshContributions(today time.Time) {
	contributionState.Lock()
	if contributionState.refreshing || contributionState.loading != nil ||
		time.Since(contributionState.lastRefresh) < contributionRefreshRetry {
		contributionState.Unlock()
		return
	}
	contributionState.refreshing = true
	contributionState.lastRefresh = time.Now()
	contributionState.Unlock()
	defer func() { contributionState.Lock(); contributionState.refreshing = false; contributionState.Unlock() }()
	ctx, cancel := context.WithTimeout(context.Background(), 7*time.Second)
	defer cancel()
	a.fetchContributions(ctx, today)
}

func (a *App) fetchContributions(parent context.Context, today time.Time) contributionData {
	ctx, cancel := context.WithTimeout(parent, 7*time.Second)
	defer cancel()
	var wg sync.WaitGroup
	cached, _, _ := cachedContributions()
	gh, gt := cached.GitHub, cached.Gitee
	if gh.Status != "ok" {
		wg.Go(func() { gh = cachedContribution("github", a.fetchGitHub(ctx, a.Cfg.GitHubToken)) })
	}
	if gt.Status != "ok" {
		wg.Go(func() { gt = cachedContribution("gitee", fetchGitee(ctx, today)) })
	}
	wg.Wait()
	return contributionData{GitHub: gh, Gitee: gt}
}

func cachedContributions() (contributionData, bool, bool) {
	contributionState.Lock()
	defer contributionState.Unlock()
	if len(contributionState.github.value.Days) == 0 && len(contributionState.gitee.value.Days) == 0 {
		return contributionData{}, false, false
	}
	now := time.Now()
	data := contributionData{
		GitHub: contributionState.github.current(now),
		Gitee:  contributionState.gitee.current(now),
	}
	return data, true, data.GitHub.Status == "ok" && data.Gitee.Status == "ok"
}

func cachedContribution(kind string, fresh contributionSource) contributionSource {
	contributionState.Lock()
	defer contributionState.Unlock()
	cache := &contributionState.github
	if kind == "gitee" {
		cache = &contributionState.gitee
	}
	if fresh.Status == "ok" {
		*cache = contributionCache{value: fresh, at: time.Now()}
		return fresh
	}
	return cache.current(time.Now())
}

func (a *App) fetchGitHub(ctx context.Context, token string) contributionSource {
	if token == "" {
		return contributionSource{Status: "unavailable"}
	}
	query := fmt.Sprintf(`query { user(login: %q) { contributionsCollection { contributionCalendar { weeks { contributionDays { date contributionCount contributionLevel } } } } } }`, githubUser)
	body, _ := json.Marshal(map[string]string{"query": query})
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, "https://api.github.com/graphql", bytes.NewReader(body))
	if err != nil {
		return contributionSource{Status: "unavailable"}
	}
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Content-Type", "application/json")
	res, err := a.githubClient(6 * time.Second).Do(req)
	if err != nil || res.StatusCode != 200 {
		if res != nil {
			res.Body.Close()
		}
		return contributionSource{Status: "unavailable"}
	}
	defer res.Body.Close()
	var data struct {
		Data struct {
			User struct {
				ContributionsCollection struct {
					ContributionCalendar struct {
						Weeks []struct {
							Days []struct {
								Date  string
								Count int    `json:"contributionCount"`
								Level string `json:"contributionLevel"`
							} `json:"contributionDays"`
						} `json:"weeks"`
					} `json:"contributionCalendar"`
				} `json:"contributionsCollection"`
			} `json:"user"`
		} `json:"data"`
	}
	if json.NewDecoder(res.Body).Decode(&data) != nil {
		return contributionSource{Status: "unavailable"}
	}
	out := contributionSource{Status: "ok"}
	for _, w := range data.Data.User.ContributionsCollection.ContributionCalendar.Weeks {
		for _, d := range w.Days {
			out.Days = append(out.Days, contributionDay{d.Date, d.Count, map[string]int{"NONE": 0, "FIRST_QUARTILE": 1, "SECOND_QUARTILE": 2, "THIRD_QUARTILE": 3, "FOURTH_QUARTILE": 4}[d.Level]})
		}
	}
	if len(out.Days) == 0 {
		return contributionSource{Status: "unavailable"}
	}
	return out
}

func fetchGitee(ctx context.Context, today time.Time) contributionSource {
	firstYear, lastYear := today.AddDate(0, 0, 1-contributionWindowDays).Year(), today.Year()
	years := make([][]contributionDay, lastYear-firstYear+1)
	var wg sync.WaitGroup
	for year := firstYear; year <= lastYear; year++ {
		wg.Go(func() { years[year-firstYear] = fetchGiteeYear(ctx, year) })
	}
	wg.Wait()

	var all []contributionDay
	for _, days := range years {
		if len(days) == 0 {
			return contributionSource{Status: "unavailable"}
		}
		all = append(all, days...)
	}
	return contributionSource{Status: "ok", Days: all}
}

func fetchGiteeYear(ctx context.Context, year int) []contributionDay {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, fmt.Sprintf("https://gitee.com/%s/contribution_calendar?year=%d", giteeUser, year), nil)
	if err != nil {
		return nil
	}
	req.Header.Set("X-Requested-With", "XMLHttpRequest")
	req.Header.Set("Referer", "https://gitee.com/"+giteeUser)
	res, err := contributionClient.Do(req)
	if err != nil || res.StatusCode != 200 {
		if res != nil {
			res.Body.Close()
		}
		return nil
	}
	defer res.Body.Close()
	raw, err := io.ReadAll(io.LimitReader(res.Body, 2<<20))
	if err != nil {
		return nil
	}
	return parseGiteeYear(string(raw), strconv.Itoa(year))
}

func parseGiteeYear(raw, year string) []contributionDay {
	var days []contributionDay
	for _, m := range giteeDayPattern.FindAllStringSubmatch(raw, -1) {
		// Gitee 的日历可能带上上一年的最后一天。
		if m[2][:4] != year {
			continue
		}
		count, _ := strconv.Atoi(m[1])
		date := m[2][:4] + "-" + m[2][4:6] + "-" + m[2][6:]
		day := contributionDay{Date: date, Count: count}
		if count > 0 {
			day.Level = 1
		}
		days = append(days, day)
	}
	sort.Slice(days, func(i, j int) bool { return days[i].Date < days[j].Date })
	return days
}
