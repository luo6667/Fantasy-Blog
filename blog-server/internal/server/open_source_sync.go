package server

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"
)

type githubReader struct {
	client     *http.Client
	token      string
	pauseUntil int64
}

func (g *githubReader) get(ctx context.Context, path string, out any) int {
	req, err := http.NewRequestWithContext(ctx, "GET", "https://api.github.com/repos/"+path, nil)
	if err != nil {
		return 0
	}
	if g.token != "" {
		req.Header.Set("Authorization", "Bearer "+g.token)
	}
	resp, err := g.client.Do(req)
	if err != nil {
		return 0
	}
	defer resp.Body.Close()
	if resp.StatusCode == 429 || resp.StatusCode == 403 {
		now := time.Now().Unix()
		delay, _ := strconv.ParseInt(resp.Header.Get("Retry-After"), 10, 64)
		reset, _ := strconv.ParseInt(resp.Header.Get("X-RateLimit-Reset"), 10, 64)
		g.pauseUntil = max(now+60, now+delay, reset)
	}
	if resp.StatusCode == 200 && json.NewDecoder(io.LimitReader(resp.Body, 4<<20)).Decode(out) != nil {
		return 0
	}
	return resp.StatusCode
}

// A single worker serializes scheduled and manual refreshes. Visitor requests only read MySQL.
func (a *App) SyncOpenSource(ctx context.Context) {
	g := githubReader{client: &http.Client{Timeout: 10 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}, token: a.Cfg.GitHubToken}
	ticker := time.NewTicker(3 * time.Second)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			now := time.Now().Unix()
			if now < g.pauseUntil {
				continue
			}
			var p openSource
			res := a.DB.WithContext(ctx).Where("next_sync <= ?", now).Order("next_sync,id").Limit(1).Find(&p)
			if res.Error != nil || res.RowsAffected == 0 {
				continue
			}
			fields := g.refresh(ctx, p)
			if ctx.Err() != nil {
				return
			}
			a.DB.Model(&openSource{}).Where("id = ? AND requested = ?", p.ID, p.Requested).Updates(fields)
		}
	}
}

func (g *githubReader) refresh(ctx context.Context, p openSource) map[string]any {
	now := time.Now().Unix()
	updates := map[string]any{"attempted": now, "next_sync": now + 900, "problem": "GitHub 请求失败，稍后重试"}
	fail := func(code int, repo bool) map[string]any {
		if code == 404 || code == 410 || code == 301 {
			updates["problem"] = "仓库或 PR 不可访问，请核对链接"
			if repo || p.PR == p.Requested {
				updates["verified"] = false
			}
			updates["next_sync"] = now + 86400
		} else if code == 403 || code == 429 {
			updates["problem"] = "GitHub 限流或权限不足，稍后重试"
			updates["next_sync"] = max(now+900, g.pauseUntil)
		}
		return updates
	}
	var repo struct {
		FullName string `json:"full_name"`
		Private  bool
		Stars    *int64 `json:"stargazers_count"`
		Language string
	}
	if code := g.get(ctx, p.Repo, &repo); code != 200 {
		return fail(code, true)
	}
	if repo.Private || !strings.EqualFold(repo.FullName, p.Repo) {
		return fail(404, true)
	}
	if repo.Stars == nil {
		return updates
	}
	var pull struct {
		State  string
		Merged *bool
		User   struct{ Login string }
	}
	if code := g.get(ctx, p.Repo+"/pulls/"+p.Requested, &pull); code != 200 {
		return fail(code, false)
	}
	if !strings.EqualFold(pull.User.Login, githubUser) {
		updates["problem"] = "PR 作者与站点 GitHub 账号不符"
		updates["next_sync"] = now + 86400
		if p.PR == p.Requested {
			updates["verified"] = false
		}
		return updates
	}
	if pull.Merged == nil || (pull.State != "closed" && pull.State != "open") {
		return updates
	}
	if *pull.Merged {
		pull.State = "merged"
	}
	return map[string]any{"verified": true, "repo": repo.FullName, "stars": *repo.Stars, "pr": p.Requested, "status": pull.State, "language": repo.Language, "synced": now, "attempted": now, "next_sync": now + 86400, "problem": ""}
}
