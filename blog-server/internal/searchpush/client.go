// Package searchpush delivers canonical article URLs to verified search platforms.
package searchpush

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	"blog-server/internal/config"
)

const (
	origin   = "https://fantasynote.cloud"
	baidu    = "baidu"
	indexNow = "indexnow"
)

func Platforms(cfg *config.Config) []string {
	var active []string
	if cfg.BaiduPushToken != "" {
		active = append(active, baidu)
	}
	if cfg.IndexNowKey != "" {
		active = append(active, indexNow)
	}
	return active
}

type result struct {
	status string
	reason string
	pause  int64
	remain *int
}

func nextDay(now time.Time) int64 {
	t := now.In(time.FixedZone("CST", 8*3600))
	return time.Date(t.Year(), t.Month(), t.Day()+1, 0, 5, 0, 0, t.Location()).Unix()
}

func submit(ctx context.Context, client *http.Client, platform, key, id string) result {
	link := origin + "/blog/" + url.PathEscape(id)
	endpoint := "https://api.indexnow.org/indexnow"
	mime := "application/json; charset=utf-8"
	payload := ""
	if platform == baidu {
		endpoint = "https://data.zz.baidu.com/urls?" + url.Values{"site": {origin}, "token": {key}}.Encode()
		mime = "text/plain"
		payload = link
	} else {
		body, _ := json.Marshal(map[string]any{"host": "fantasynote.cloud", "key": key, "keyLocation": origin + "/" + key + ".txt", "urlList": []string{link}})
		payload = string(body)
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, strings.NewReader(payload))
	if err != nil {
		return result{status: "failed", reason: "invalid request"}
	}
	req.Header.Set("Content-Type", mime)
	resp, err := client.Do(req)
	// Transport errors may contain a URL with the Baidu token. Never persist the raw error.
	if err != nil {
		return result{status: "pending", reason: "network error"}
	}
	defer resp.Body.Close()
	code := resp.StatusCode
	outcome := result{status: "failed", reason: fmt.Sprintf("HTTP %d", code)}
	switch {
	case code == 429:
		outcome.status = "pending"
		outcome.pause = time.Now().Add(15 * time.Minute).Unix()
	case code >= 500 || code == 408:
		outcome.status = "pending"
	case platform == indexNow:
		if code == 200 || code == 202 {
			outcome.status = "accepted"
		}
	case platform == baidu:
		var response struct {
			Success int
			Remain  *int
			Message string
		}
		if err := json.NewDecoder(io.LimitReader(resp.Body, 8192)).Decode(&response); err != nil {
			if code == 200 {
				outcome.status = "pending"
				outcome.reason = "invalid response"
			}
			return outcome
		}
		outcome.remain = response.Remain
		if code == 200 && response.Success == 1 {
			outcome.status = "accepted"
			if response.Remain != nil && *response.Remain == 0 {
				outcome.pause = nextDay(time.Now())
			}
		} else if strings.Contains(strings.ToLower(response.Message), "over quota") {
			outcome.status = "pending"
			outcome.pause = nextDay(time.Now())
			outcome.reason = "daily quota"
		} else if code == 200 {
			outcome.reason = "URL not accepted"
		}
	}
	return outcome
}
