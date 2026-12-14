package server

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"

	"blog-server/internal/config"
	"github.com/gin-gonic/gin"
)

type oauthTransport func(*http.Request) (*http.Response, error)

func (fn oauthTransport) RoundTrip(r *http.Request) (*http.Response, error) { return fn(r) }

func TestGitHubLoginRecovery(t *testing.T) {
	app := &App{Cfg: &config.Config{}}
	for _, tc := range []struct {
		name                        string
		exchange, profile, attempts int
		success                     bool
	}{
		{"exchange never replayed", 502, 200, 0, false},
		{"invalid credentials", 200, 401, 1, false},
		{"rate limit", 200, 429, 1, false},
		{"profile recovers", 200, 503, 2, true},
		{"bounded retries", 200, 502, 3, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			posts, gets := 0, 0
			app.githubTransport = oauthTransport(func(r *http.Request) (*http.Response, error) {
				status, body := tc.exchange, `{"access_token":"test"}`
				if r.Method == http.MethodPost {
					posts++
				} else {
					gets++
					status = tc.profile
					if tc.success && gets == tc.attempts {
						status = 200
					}
					body = `{"id":42,"login":"tester"}`
				}
				return &http.Response{StatusCode: status, Body: io.NopCloser(strings.NewReader(body))}, nil
			})
			if tc.success {
				user, err := app.fetchGitHubProfile(context.Background(), "test")
				if err != nil || user.Login != "tester" {
					t.Fatal("profile retry failed")
				}
			} else {
				w := httptest.NewRecorder()
				c, _ := gin.CreateTestContext(w)
				c.Request = httptest.NewRequest("GET", "/api/auth/github/callback?state=test&code=test", nil)
				c.Request.AddCookie(&http.Cookie{Name: githubOAuthStateCookie, Value: "test"})
				c.Request.AddCookie(&http.Cookie{Name: githubOAuthReturnToCookie, Value: "/blog/abc"})
				if err := app.githubCallback(c); err != nil || w.Code != 302 || w.Header().Get("Location") != "/blog/abc?commentLogin=failed#comments" {
					t.Fatalf("unexpected callback %d %v", w.Code, err)
				}
			}
			if posts != 1 || gets != tc.attempts {
				t.Fatalf("exchange=%d profile=%d", posts, gets)
			}
		})
	}
}

func TestGitHubProxy(t *testing.T) {
	t.Setenv("HTTPS_PROXY", "http://localhost:8888")
	req, _ := http.NewRequest("GET", "https://github.com/", nil)
	if proxy, err := newGitHubTransport(&config.Config{}).Proxy(req); err != nil || proxy != nil {
		t.Fatal("expected direct connection")
	}
	hosts := make(chan string, 2)
	proxy := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodConnect || r.Header.Get("Authorization") != "" {
			t.Error("unexpected proxy request")
		}
		hosts <- r.Host
		w.WriteHeader(http.StatusBadGateway)
	}))
	defer proxy.Close()
	u, _ := url.Parse(proxy.URL)
	a := App{githubTransport: newGitHubTransport(&config.Config{GitHubProxyURL: u})}
	for _, host := range []string{"github.com", "api.github.com"} {
		req, _ := http.NewRequest("GET", "https://"+host+"/", nil)
		req.Header.Set("Authorization", "Bearer test")
		if res, err := a.githubClient(time.Second).Do(req); err == nil {
			res.Body.Close()
			t.Fatal("expected proxy failure")
		}
		select {
		case got := <-hosts:
			if got != host+":443" {
				t.Fatal(got)
			}
		default:
			t.Fatal("proxy was bypassed")
		}
	}
}
