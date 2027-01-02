package server

import (
	"testing"
	"time"
)

func TestContributionCacheTTL(t *testing.T) {
	now := time.Date(2027, time.January, 2, 12, 0, 0, 0, time.UTC)
	value := contributionSource{Status: "ok", Days: []contributionDay{{Date: "2027-01-01", Count: 2}}}
	for _, tc := range []struct {
		age  time.Duration
		want string
	}{
		{23*time.Hour + 59*time.Minute, "ok"},
		{24 * time.Hour, "stale"},
	} {
		got := (contributionCache{value: value, at: now.Add(-tc.age)}).current(now)
		if got.Status != tc.want || len(got.Days) != 1 || got.Days[0].Count != 2 {
			t.Errorf("cache at %s: got %+v, want %q with the last data", tc.age, got, tc.want)
		}
	}
	if got := (contributionCache{}).current(now); got.Status != "unavailable" {
		t.Errorf("empty cache: got %q, want unavailable", got.Status)
	}
}

func TestRecentContributionsAcrossYears(t *testing.T) {
	today := time.Date(2025, time.January, 2, 12, 0, 0, 0, time.UTC)
	gitee2024 := parseGiteeYear(`
data-content='20个贡献：2024-01-03' date='20240103'
data-content='3个贡献：2024-12-31' date='20241231'`, "2024")
	gitee2025 := parseGiteeYear(`
data-content='3个贡献：2024-12-31' date='20241231'
data-content='4个贡献：2025-01-02' date='20250102'
data-content='30个贡献：2025-01-03' date='20250103'`, "2025")
	data := contributionData{
		GitHub: contributionSource{Status: "stale", Days: []contributionDay{
			{Date: "2024-01-03", Count: 7},
			{Date: "2024-01-04", Count: 2},
			{Date: "2024-02-29", Count: 5},
			{Date: "2025-01-02", Count: 1},
		}},
		Gitee: contributionSource{Status: "ok", Days: append(gitee2024, gitee2025...)},
	}

	got := data.recent(today)
	if got.StartDate != "2024-01-04" || got.EndDate != "2025-01-02" {
		t.Fatalf("window = %s to %s", got.StartDate, got.EndDate)
	}
	if got.GitHub.Total != 8 || len(got.GitHub.Days) != 3 || got.GitHub.Status != "stale" {
		t.Errorf("unexpected GitHub result: %+v", got.GitHub)
	}
	if got.Gitee.Total != 7 || len(got.Gitee.Days) != 2 {
		t.Errorf("unexpected Gitee result: %+v", got.Gitee)
	}
}
