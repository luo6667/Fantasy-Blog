package server

import (
	"net/http"
	"net/http/httptest"
	"net/url"
	"testing"
	"time"

	"blog-server/internal/config"
)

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
