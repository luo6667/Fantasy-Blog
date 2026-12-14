package config

import (
	"strings"
	"testing"
)

func TestLoadRequiresMySQLPasswordInProduction(t *testing.T) {
	t.Setenv("NODE_ENV", "production")
	t.Setenv("JWT_SECRET", "0123456789abcdef")
	t.Setenv("MYSQL_PASSWORD", "")

	if _, err := Load(); err == nil || !strings.Contains(err.Error(), "MYSQL_PASSWORD") {
		t.Fatalf("production without MYSQL_PASSWORD should fail, got %v", err)
	}
}

func TestLoadKeepsDevFallbackPassword(t *testing.T) {
	t.Setenv("NODE_ENV", "development")
	t.Setenv("JWT_SECRET", "0123456789abcdef")
	t.Setenv("MYSQL_PASSWORD", "")

	cfg, err := Load()
	if err != nil {
		t.Fatalf("development fallback should load: %v", err)
	}
	if cfg.MySQLPass != "1234" {
		t.Fatalf("development fallback password = %q", cfg.MySQLPass)
	}
}

func TestGitHubProxyURL(t *testing.T) {
	t.Setenv("NODE_ENV", "development")
	t.Setenv("JWT_SECRET", "0123456789abcdef")
	for _, raw := range []string{"", "http://localhost:7890", "https://user:pass@proxy.example:443", "socks5://[::1]:1080", "socks5h://localhost:1080"} {
		t.Setenv("GITHUB_PROXY_URL", raw)
		cfg, err := Load()
		if err != nil || (cfg.GitHubProxyURL == nil) != (raw == "") || (raw != "" && cfg.GitHubProxyURL.String() != raw) {
			t.Fatalf("unexpected proxy config for %q: %v", raw, err)
		}
	}
	for _, raw := range []string{"ftp://proxy:80", "http://:80", "http://host", "http://host:65536", "http://user:secret@host:bad", "http://host:80/path", "http://host:80?secret"} {
		t.Setenv("GITHUB_PROXY_URL", raw)
		if _, err := Load(); err == nil || !strings.Contains(err.Error(), "GITHUB_PROXY_URL") || strings.Contains(err.Error(), "secret") {
			t.Fatalf("expected sanitized configuration error, got %v", err)
		}
	}
}
