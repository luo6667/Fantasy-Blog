package server

import (
	"bytes"
	"database/sql"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	_ "github.com/go-sql-driver/mysql"
	"gorm.io/gorm"

	"blog-server/internal/config"
	"blog-server/internal/database"
	"blog-server/internal/migrate"
	"blog-server/internal/model"
	"blog-server/internal/service"
)

const (
	testDB      = "blog_redesign_test"
	testAdmin   = "admin"
	testPass    = "Test@12345"
	testSecret  = "integration-test-secret-0123456789"
	testArticle = "集成测试文章"
)

// testConfig 构造指向独立测试库的配置。
func testConfig(t *testing.T) *config.Config {
	t.Helper()
	pass := os.Getenv("MYSQL_PASSWORD")
	if pass == "" {
		pass = "1234"
	}
	port := 3306
	if value := os.Getenv("MYSQL_TEST_PORT"); value != "" {
		var err error
		port, err = strconv.Atoi(value)
		if err != nil || port < 1 || port > 65535 {
			t.Fatalf("invalid MYSQL_TEST_PORT: %q", value)
		}
	}
	return &config.Config{
		NodeEnv:       "test",
		Port:          0,
		MySQLHost:     "127.0.0.1",
		MySQLPort:     port,
		MySQLUser:     "root",
		MySQLPass:     pass,
		MySQLDB:       testDB,
		JWTSecret:     testSecret,
		JWTExpires:    time.Hour,
		CORSOrigins:   []string{"http://localhost:3000"},
		UploadDir:     "uploads",
		UploadDirAbs:  t.TempDir(),
		UploadMaxSize: 5 * 1024 * 1024,
	}
}

// resetTestDB 重建空库并跑迁移；MySQL 不可用时跳过。
func resetTestDB(t *testing.T, cfg *config.Config) *gorm.DB {
	t.Helper()
	dsn := fmt.Sprintf("%s:%s@tcp(%s:%d)/?charset=utf8mb4&parseTime=true",
		cfg.MySQLUser, cfg.MySQLPass, cfg.MySQLHost, cfg.MySQLPort)
	conn, err := sql.Open("mysql", dsn)
	if err != nil {
		t.Skipf("MySQL 不可用：%v", err)
	}
	defer conn.Close()
	if err := conn.Ping(); err != nil {
		t.Skipf("MySQL 不可用：%v", err)
	}
	if _, err := conn.Exec("DROP DATABASE IF EXISTS `" + cfg.MySQLDB + "`"); err != nil {
		t.Fatalf("drop database: %v", err)
	}
	if err := database.EnsureDatabase(cfg); err != nil {
		t.Fatalf("ensure database: %v", err)
	}
	db, err := database.Open(cfg)
	if err != nil {
		t.Fatalf("open database: %v", err)
	}
	if _, err := migrate.Apply(db); err != nil {
		t.Fatalf("migrate: %v", err)
	}
	if _, err := service.SeedAdmin(db, testAdmin, testPass); err != nil {
		t.Fatalf("seed admin: %v", err)
	}
	if err := service.SeedSiteContent(db); err != nil {
		t.Fatalf("seed site content: %v", err)
	}
	return db
}

type envelope struct {
	Code int             `json:"code"`
	Msg  string          `json:"msg"`
	Data json.RawMessage `json:"data"`
}

type client struct {
	t     *testing.T
	srv   *httptest.Server
	token string
}

func newClient(t *testing.T, db *gorm.DB) *client {
	t.Helper()
	cfg := testConfig(t)
	app, err := New(cfg, db)
	if err != nil {
		t.Fatalf("new app: %v", err)
	}
	return &client{t: t, srv: httptest.NewServer(app.Router())}
}

func (c *client) do(method, path, token string, body any) (int, envelope) {
	c.t.Helper()
	var reader *bytes.Reader
	if body == nil {
		reader = bytes.NewReader(nil)
	} else {
		raw, err := json.Marshal(body)
		if err != nil {
			c.t.Fatalf("marshal body: %v", err)
		}
		reader = bytes.NewReader(raw)
	}
	req, err := http.NewRequest(method, c.srv.URL+path, reader)
	if err != nil {
		c.t.Fatalf("new request: %v", err)
	}
	req.Header.Set("Content-Type", "application/json")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		c.t.Fatalf("do request: %v", err)
	}
	defer resp.Body.Close()
	var env envelope
	if err := json.NewDecoder(resp.Body).Decode(&env); err != nil && resp.StatusCode != http.StatusOK {
		c.t.Fatalf("%s %s: decode response: %v", method, path, err)
	}
	return resp.StatusCode, env
}

// login 返回管理员 token。
func (c *client) login() string {
	c.t.Helper()
	status, env := c.do(http.MethodPost, "/api/auth/login", "", map[string]string{
		"username": testAdmin,
		"password": testPass,
	})
	if status != http.StatusOK || env.Code != 0 {
		c.t.Fatalf("login: status=%d msg=%s", status, env.Msg)
	}
	var data struct {
		Token string `json:"token"`
	}
	if err := json.Unmarshal(env.Data, &data); err != nil || data.Token == "" {
		c.t.Fatalf("login: bad token payload: %s", string(env.Data))
	}
	return data.Token
}

func TestPublicProjectOrder(t *testing.T) {
	db := resetTestDB(t, testConfig(t))
	c := newClient(t, db)
	defer c.srv.Close()

	var rows []openSource
	for i, status := range []string{"open", "closed", "merged", "merged", "merged", "merged", "merged", "merged", "merged", "merged", "merged", "open"} {
		rows = append(rows, openSource{
			Repo: fmt.Sprintf("owner/%d", i), Position: i, Status: status,
			Stars: int64(i), Featured: i == 0 || i == 7, Visible: i != 8, Verified: i != 9,
		})
	}
	if err := db.Create(&rows).Error; err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		query string
		want  string
		total int
		more  bool
	}{
		{"", "owner/10,owner/7,owner/6,owner/5,owner/4,owner/3", 7, true},
		{"?page=2", "owner/2", 7, false},
		{"?status=open", "", 0, false},
		{"?status=closed", "", 0, false},
		{"?view=home", "owner/7", 0, true},
	} {
		status, env := c.do(http.MethodGet, "/api/open-source"+tc.query, "", nil)
		var result struct {
			Items []struct{ Repo string }
			Total int
			More  bool
		}
		if status != http.StatusOK || json.Unmarshal(env.Data, &result) != nil {
			t.Fatalf("%s: %d %s", tc.query, status, env.Data)
		}
		var got []string
		for _, item := range result.Items {
			got = append(got, item.Repo)
		}
		if strings.Join(got, ",") != tc.want || result.Total != tc.total || result.More != tc.more {
			t.Errorf("%s: got %v, total %d, more %t", tc.query, got, result.Total, result.More)
		}
	}
	status, env := c.do(http.MethodGet, "/api/admin/open-source", c.login(), nil)
	var adminItems []struct{ Status string }
	if status != http.StatusOK || json.Unmarshal(env.Data, &adminItems) != nil {
		t.Fatalf("admin projects: %d %s", status, env.Data)
	}
	openCount := 0
	for _, item := range adminItems {
		if item.Status == "open" {
			openCount++
		}
	}
	if openCount != 2 {
		t.Errorf("admin projects: got %d open, want 2", openCount)
	}
}

func TestHealth(t *testing.T) {
	db := resetTestDB(t, testConfig(t))
	c := newClient(t, db)
	defer c.srv.Close()

	status, env := c.do(http.MethodGet, "/api/health", "", nil)
	if status != http.StatusOK || env.Code != 0 {
		t.Fatalf("health: status=%d body=%+v", status, env)
	}
}

func TestRemovedRoutesReturn404(t *testing.T) {
	db := resetTestDB(t, testConfig(t))
	c := newClient(t, db)
	defer c.srv.Close()
	token := c.login()

	cases := []struct{ method, path string }{
		{http.MethodPost, "/api/auth/register"},
		{http.MethodPost, "/api/articles/abc/like"},
		{http.MethodPost, "/api/comments/abc/replies"},
		{http.MethodGet, "/api/notifications"},
		{http.MethodGet, "/api/notifications/unread-count"},
		{http.MethodGet, "/api/users/manage"},
		{http.MethodGet, "/api/ai/settings"},
		{http.MethodPost, "/api/ai/chat"},
	}
	for _, tc := range cases {
		status, env := c.do(tc.method, tc.path, token, nil)
		if status != http.StatusNotFound || env.Code != http.StatusNotFound {
			t.Errorf("%s %s: status=%d body=%+v，期望 404", tc.method, tc.path, status, env)
		}
		if !strings.HasPrefix(env.Msg, "Route not found: ") {
			t.Errorf("%s %s: msg=%q，期望 Route not found 前缀", tc.method, tc.path, env.Msg)
		}
	}
}

func TestAdminLoginOnly(t *testing.T) {
	db := resetTestDB(t, testConfig(t))
	c := newClient(t, db)
	defer c.srv.Close()

	status, env := c.do(http.MethodPost, "/api/auth/login", "", map[string]string{
		"username": testAdmin,
		"password": "wrong-password",
	})
	if status != http.StatusUnauthorized {
		t.Fatalf("wrong password: status=%d body=%+v", status, env)
	}
	if env.Msg != "管理员账号或密码错误" {
		t.Fatalf("wrong password msg=%q", env.Msg)
	}

	// 旧的 role 字段已不属于登录契约：严格解码应直接拒绝，而不是静默忽略。
	status, env = c.do(http.MethodPost, "/api/auth/login", "", map[string]string{
		"username": testAdmin,
		"password": testPass,
		"role":     "user",
	})
	if status != http.StatusBadRequest {
		t.Fatalf("unknown role field: status=%d body=%+v，期望 400", status, env)
	}
	if !strings.Contains(env.Msg, "未知字段") || !strings.Contains(env.Msg, "role") {
		t.Fatalf("unknown role field msg=%q", env.Msg)
	}

	// 任意未知字段都拒绝。
	status, env = c.do(http.MethodPost, "/api/auth/login", "", map[string]string{
		"username": testAdmin,
		"password": testPass,
		"remember": "1",
	})
	if status != http.StatusBadRequest || !strings.Contains(env.Msg, "remember") {
		t.Fatalf("unknown field: status=%d msg=%q", status, env.Msg)
	}

	token := c.login()
	status, env = c.do(http.MethodGet, "/api/auth/me", token, nil)
	if status != http.StatusOK || env.Code != 0 {
		t.Fatalf("me: status=%d body=%+v", status, env)
	}
	var me service.AuthUser
	if err := json.Unmarshal(env.Data, &me); err != nil || me.Role != "admin" {
		t.Fatalf("me payload: %s", string(env.Data))
	}
}

func TestUnknownFieldsRejected(t *testing.T) {
	db := resetTestDB(t, testConfig(t))
	c := newClient(t, db)
	defer c.srv.Close()
	token := c.login()

	// 写接口同样严格：未知字段不能被静默丢弃。
	status, env := c.do(http.MethodPost, "/api/tags", token, map[string]string{
		"name":  "严格解码标签",
		"color": "red",
	})
	if status != http.StatusBadRequest || !strings.Contains(env.Msg, "color") {
		t.Fatalf("tag unknown field: status=%d msg=%q", status, env.Msg)
	}

	// 已删除的注册路由仍然 404，不受严格解码影响。
	status, env = c.do(http.MethodPost, "/api/auth/register", "", map[string]string{
		"username": "someone",
		"password": "whatever",
	})
	if status != http.StatusNotFound {
		t.Fatalf("register: status=%d body=%+v，期望 404", status, env)
	}
}

func TestPrimaryTagCRUD(t *testing.T) {
	db := resetTestDB(t, testConfig(t))
	c := newClient(t, db)
	defer c.srv.Close()
	token := c.login()

	status, env := c.do(http.MethodPost, "/api/tags", token, map[string]string{"name": "测试标签"})
	if status != http.StatusCreated {
		t.Fatalf("create tag: status=%d body=%+v", status, env)
	}
	var tag model.Tag
	if err := json.Unmarshal(env.Data, &tag); err != nil || tag.ID == "" {
		t.Fatalf("create tag payload: %s", string(env.Data))
	}

	status, env = c.do(http.MethodPost, "/api/tags", token, map[string]string{"name": "测试标签"})
	if status != http.StatusConflict || !strings.Contains(env.Msg, "已存在") {
		t.Fatalf("duplicate tag: status=%d msg=%q", status, env.Msg)
	}

	status, env = c.do(http.MethodPut, "/api/tags/"+tag.ID, token, map[string]string{"name": "重命名标签"})
	if status != http.StatusOK {
		t.Fatalf("rename tag: status=%d body=%+v", status, env)
	}

	status, env = c.do(http.MethodGet, "/api/tags", "", nil)
	if status != http.StatusOK {
		t.Fatalf("list tags: status=%d body=%+v", status, env)
	}
	var tags []struct {
		ID   string `json:"id"`
		Name string `json:"name"`
	}
	if err := json.Unmarshal(env.Data, &tags); err != nil {
		t.Fatalf("list tags payload: %s", string(env.Data))
	}
	found := false
	for _, item := range tags {
		if item.ID == tag.ID {
			found = true
			if item.Name != "重命名标签" {
				t.Fatalf("rename not applied: %+v", item)
			}
		}
	}
	if !found {
		t.Fatalf("list tags payload: %s", string(env.Data))
	}
}

func TestArticlePrimaryAndSubTags(t *testing.T) {
	db := resetTestDB(t, testConfig(t))
	c := newClient(t, db)
	defer c.srv.Close()
	token := c.login()

	// 建两个主标签
	var tagIDs []string
	for _, name := range []string{"主标签甲", "主标签乙"} {
		status, env := c.do(http.MethodPost, "/api/tags", token, map[string]string{"name": name})
		if status != http.StatusCreated {
			t.Fatalf("seed tag %s: status=%d body=%+v", name, status, env)
		}
		var tag model.Tag
		if err := json.Unmarshal(env.Data, &tag); err != nil {
			t.Fatalf("tag payload: %s", string(env.Data))
		}
		tagIDs = append(tagIDs, tag.ID)
	}

	// 缺主标签
	status, env := c.do(http.MethodPost, "/api/articles", token, map[string]any{
		"title": testArticle, "excerpt": "摘要", "content": "# 正文", "subTags": []string{},
	})
	if status != http.StatusBadRequest || !strings.Contains(env.Msg, "请选择主标签") {
		t.Fatalf("missing primary tag: status=%d msg=%q", status, env.Msg)
	}

	// 不存在的主标签
	status, env = c.do(http.MethodPost, "/api/articles", token, map[string]any{
		"title": testArticle, "excerpt": "摘要", "content": "# 正文",
		"primaryTagId": "000000000000000000000000", "subTags": []string{},
	})
	if status != http.StatusBadRequest || !strings.Contains(env.Msg, "请选择有效的主标签") {
		t.Fatalf("invalid primary tag: status=%d msg=%q", status, env.Msg)
	}

	// 子标签去重 + 去空
	status, env = c.do(http.MethodPost, "/api/articles", token, map[string]any{
		"title": testArticle, "excerpt": "摘要", "content": "# 正文",
		"primaryTagId": tagIDs[0],
		"subTags":      []string{"Go", " Go ", "", "  ", "Gin", "Go"},
	})
	if status != http.StatusCreated {
		t.Fatalf("create article: status=%d msg=%q", status, env.Msg)
	}
	var created struct {
		ID         string `json:"id"`
		PrimaryTag struct {
			ID   string `json:"id"`
			Name string `json:"name"`
		} `json:"primaryTag"`
		SubTags []string `json:"subTags"`
	}
	if err := json.Unmarshal(env.Data, &created); err != nil {
		t.Fatalf("article payload: %s", string(env.Data))
	}
	if created.PrimaryTag.ID != tagIDs[0] {
		t.Fatalf("primaryTag=%+v，期望 id=%s", created.PrimaryTag, tagIDs[0])
	}
	gotSub := strings.Join(created.SubTags, ",")
	if gotSub != "Go,Gin" {
		t.Fatalf("subTags=%v，期望 [Go Gin]", created.SubTags)
	}

	// 按主标签筛选
	status, env = c.do(http.MethodGet, "/api/articles?tag="+created.PrimaryTag.Name, "", nil)
	if status != http.StatusOK {
		t.Fatalf("list by tag: status=%d body=%+v", status, env)
	}
	var page struct {
		Total int `json:"total"`
	}
	if err := json.Unmarshal(env.Data, &page); err != nil || page.Total != 1 {
		t.Fatalf("list by tag payload: %s", string(env.Data))
	}

	status, env = c.do(http.MethodGet, "/api/articles?tag=主标签乙", "", nil)
	if err := json.Unmarshal(env.Data, &page); err != nil || page.Total != 0 {
		t.Fatalf("empty tag filter payload: %s", string(env.Data))
	}

	// 被引用的主标签不能删除
	status, env = c.do(http.MethodDelete, "/api/tags/"+tagIDs[0], token, nil)
	if status != http.StatusConflict || !strings.Contains(env.Msg, "仍有文章") {
		t.Fatalf("delete used tag: status=%d msg=%q", status, env.Msg)
	}

	// 未被引用的主标签可以删除
	status, env = c.do(http.MethodDelete, "/api/tags/"+tagIDs[1], token, nil)
	if status != http.StatusOK {
		t.Fatalf("delete unused tag: status=%d msg=%q", status, env.Msg)
	}

	// 详情带主标签与子标签
	status, env = c.do(http.MethodGet, "/api/articles/"+created.ID, "", nil)
	if status != http.StatusOK {
		t.Fatalf("detail: status=%d body=%+v", status, env)
	}
	if !strings.Contains(string(env.Data), `"subTags":["Go","Gin"]`) {
		t.Fatalf("detail payload 缺少 subTags: %s", string(env.Data))
	}
}

func TestArticleKeywordSearch(t *testing.T) {
	db := resetTestDB(t, testConfig(t))
	c := newClient(t, db)
	defer c.srv.Close()
	tag, err := service.CreateTag(db, "前端")
	if err != nil {
		t.Fatal(err)
	}
	for _, input := range []service.CreateArticleInput{
		{Title: "Web Worker 入门", Excerpt: "主线程与子线程", Content: "消息通信成功率 100%", PrimaryTagID: tag.ID},
		{Title: "Worker 工具", Excerpt: "离线缓存", Content: "缓存状态 100 次", PrimaryTagID: tag.ID},
	} {
		if _, err := service.CreateArticle(db, input); err != nil {
			t.Fatal(err)
		}
	}
	for _, check := range []struct {
		search string
		tag    string
		want   int
	}{
		{"ork", "", 2},
		{"通信　主线程 Work", "", 1},
		{"通信 缓存", "", 0},
		{"Worker 100%", "", 1},
		{"通信 Work", tag.Name, 1},
		{"通信 Work", "后端", 0},
	} {
		query := url.Values{"search": {check.search}, "tag": {check.tag}, "pageSize": {"1"}}
		status, env := c.do(http.MethodGet, "/api/articles?"+query.Encode(), "", nil)
		var page struct {
			Total int                      `json:"total"`
			List  []struct{ Title string } `json:"list"`
		}
		if err := json.Unmarshal(env.Data, &page); err != nil || status != http.StatusOK || page.Total != check.want || len(page.List) != min(check.want, 1) {
			t.Errorf("search %q, tag %q: want %d, status=%d body=%+v", check.search, check.tag, check.want, status, env)
		}
	}
}

func TestArticleManualReadingMinutes(t *testing.T) {
	db := resetTestDB(t, testConfig(t))
	c := newClient(t, db)
	defer c.srv.Close()
	token := c.login()
	tag, err := service.CreateTag(db, "阅读时长测试")
	if err != nil {
		t.Fatal(err)
	}
	status, env := c.do(http.MethodPost, "/api/articles", token, map[string]any{
		"title": testArticle, "excerpt": "摘要", "content": "# 正文", "primaryTagId": tag.ID, "readingMinutes": 12,
	})
	type articleDuration struct {
		ID             string `json:"id"`
		ReadingMinutes int32  `json:"readingMinutes"`
	}
	var created articleDuration
	if err := json.Unmarshal(env.Data, &created); err != nil || status != http.StatusCreated || created.ReadingMinutes != 12 {
		t.Fatalf("create: status=%d body=%+v", status, env)
	}
	path := "/api/articles/" + created.ID
	for _, check := range []struct {
		input map[string]any
		want  int32
	}{
		{map[string]any{"readingMinutes": 7}, 7},
		{map[string]any{"content": "修改正文"}, 7},
		{map[string]any{"readingMinutes": 0}, 0},
	} {
		status, env = c.do(http.MethodPut, path, token, check.input)
		var updated articleDuration
		if err := json.Unmarshal(env.Data, &updated); err != nil || status != http.StatusOK || updated.ReadingMinutes != check.want {
			t.Fatalf("update: want %d, status=%d body=%+v", check.want, status, env)
		}
		status, env = c.do(http.MethodGet, "/api/articles", "", nil)
		var page struct {
			List []articleDuration `json:"list"`
		}
		if err := json.Unmarshal(env.Data, &page); err != nil || status != http.StatusOK || len(page.List) != 1 || page.List[0].ReadingMinutes != check.want {
			t.Fatalf("list: want %d, status=%d body=%+v", check.want, status, env)
		}
		if check.want == 0 && bytes.Contains(env.Data, []byte(`"readingMinutes"`)) {
			t.Fatalf("cleared duration should be omitted: %s", env.Data)
		}
	}
	status, env = c.do(http.MethodPut, path, token, map[string]any{"readingMinutes": -1})
	if status != http.StatusBadRequest || !strings.Contains(env.Msg, "阅读时长不能为负数") {
		t.Fatalf("negative duration: status=%d body=%+v", status, env)
	}
}

func TestArticlePrimaryTagForeignKey(t *testing.T) {
	db := resetTestDB(t, testConfig(t))

	err := db.Exec(
		"INSERT INTO articles (id, title, excerpt, content, contentHtml, primaryTagId, subTags, cover, createdAt, updatedAt) "+
			"VALUES (?, ?, ?, ?, ?, ?, JSON_ARRAY(), '', NOW(), NOW())",
		"fk-test-article-id-00001", "t", "e", "c", "h", "missing-tag-id",
	).Error
	if err == nil {
		t.Fatal("孤儿 primaryTagId 应被外键拒绝")
	}
}

func TestSiteContentPlan(t *testing.T) {
	db := resetTestDB(t, testConfig(t))
	c := newClient(t, db)
	defer c.srv.Close()

	status, env := c.do(http.MethodGet, "/api/site-content/plan", "", nil)
	if status != http.StatusOK || env.Code != 0 {
		t.Fatalf("plan: status=%d body=%+v", status, env)
	}
	var item struct {
		Value struct {
			Title  string `json:"title"`
			Stages []struct {
				ID    string `json:"id"`
				Order int    `json:"order"`
				Goals []struct {
					Title string `json:"title"`
				} `json:"goals"`
			} `json:"stages"`
		} `json:"value"`
	}
	if err := json.Unmarshal(env.Data, &item); err != nil {
		t.Fatalf("plan payload: %s", string(env.Data))
	}
	if item.Value.Title == "" || len(item.Value.Stages) != 3 {
		t.Fatalf("plan 默认数据不完整: %+v", item.Value)
	}
	for _, stage := range item.Value.Stages {
		if stage.ID == "" || stage.Order < 1 || len(stage.Goals) == 0 {
			t.Fatalf("plan stage 数据不完整: %+v", stage)
		}
	}

	token := c.login()
	status, env = c.do(http.MethodPut, "/api/site-content/plan", token, map[string]any{
		"value": map[string]any{
			"title":   "学习 Go",
			"summary": "建立 Go 服务端开发能力。",
			"stages": []map[string]any{{
				"id": "stage-basics", "order": 2, "title": "基础与工具链", "summary": "掌握语法和开发环境。",
				"goals": []map[string]any{{
					"id": "goal-syntax", "title": "掌握 Go 基础语法", "desc": "变量、函数、结构体与接口。", "status": "active",
				}},
			}},
		},
	})
	if status != http.StatusOK || env.Code != 0 {
		t.Fatalf("update plan: status=%d body=%+v", status, env)
	}
}

func TestSiteContentFeaturedRoundTrip(t *testing.T) {
	db := resetTestDB(t, testConfig(t))
	c := newClient(t, db)
	defer c.srv.Close()

	token := c.login()
	status, env := c.do(http.MethodPut, "/api/site-content/homeProjects", token, map[string]any{
		"value": []map[string]any{
			{"name": "未精选项目", "summary": "不应出现在首页精选。", "tags": []string{"Go"}, "featured": false, "order": 2},
			{"name": "精选项目", "summary": "应出现在首页精选。", "tags": []string{"Go"}, "featured": true, "order": 1},
		},
	})
	if status != http.StatusOK || env.Code != 0 {
		t.Fatalf("update homeProjects: status=%d body=%+v", status, env)
	}

	status, env = c.do(http.MethodGet, "/api/site-content/homeProjects", "", nil)
	if status != http.StatusOK || env.Code != 0 {
		t.Fatalf("get homeProjects: status=%d body=%+v", status, env)
	}
	var item struct {
		Value []homeProjectItem `json:"value"`
	}
	if err := json.Unmarshal(env.Data, &item); err != nil {
		t.Fatalf("homeProjects payload: %s", string(env.Data))
	}
	if len(item.Value) != 2 {
		t.Fatalf("homeProjects 数量不符: %+v", item.Value)
	}
	if item.Value[0].Featured || !item.Value[1].Featured {
		t.Fatalf("featured 未按保存值回读: %+v", item.Value)
	}
}

func TestHomeArticlesKeepFeaturedOrderAndFillDeletedEntries(t *testing.T) {
	db := resetTestDB(t, testConfig(t))
	c := newClient(t, db)
	defer c.srv.Close()

	tag, err := service.CreateTag(db, "Home")
	if err != nil {
		t.Fatal(err)
	}
	ids := make([]string, 4)
	for i := range ids {
		post, err := service.CreateArticle(db, service.CreateArticleInput{
			Title: fmt.Sprintf("Article %d", i), Content: "A full article body", PrimaryTagID: tag.ID,
		})
		if err != nil {
			t.Fatal(err)
		}
		ids[i] = post.ID
		if err := db.Model(&model.Article{}).Where("id = ?", post.ID).
			UpdateColumn("createdAt", time.Date(2025, time.January, i+1, 0, 0, 0, 0, time.UTC)).Error; err != nil {
			t.Fatal(err)
		}
	}
	token := c.login()
	status, env := c.do(http.MethodPut, "/api/site-content/homeFeaturedArticles", token, map[string]any{
		"value": []string{ids[1], ids[0], ids[2]},
	})
	if status != http.StatusOK || env.Code != 0 {
		t.Fatalf("save featured: status=%d msg=%s", status, env.Msg)
	}
	status, env = c.do(http.MethodDelete, "/api/articles/"+ids[2], token, nil)
	if status != http.StatusOK || env.Code != 0 {
		t.Fatalf("delete featured article: status=%d msg=%s", status, env.Msg)
	}
	status, env = c.do(http.MethodGet, "/api/home/articles", "", nil)
	var cards []service.HomeArticle
	if status != http.StatusOK || env.Code != 0 || json.Unmarshal(env.Data, &cards) != nil {
		t.Fatalf("get home articles: status=%d body=%s", status, env.Data)
	}
	if len(cards) != 3 || cards[0].ID != ids[1] || cards[1].ID != ids[0] || cards[2].ID != ids[3] {
		t.Fatalf("unexpected home order: %+v", cards)
	}
	if cards[0].PrimaryTag.Name != tag.Name || bytes.Contains(env.Data, []byte("A full article body")) {
		t.Fatalf("expected only the card data: %s", env.Data)
	}
}

func TestSiteContentInternships(t *testing.T) {
	db := resetTestDB(t, testConfig(t))
	c := newClient(t, db)
	defer c.srv.Close()

	status, env := c.do(http.MethodGet, "/api/site-content/internships", "", nil)
	if status != http.StatusOK || env.Code != 0 || string(env.Data) == "" {
		t.Fatalf("get internships: status=%d body=%+v", status, env)
	}

	token := c.login()
	status, env = c.do(http.MethodPut, "/api/site-content/internships", token, map[string]any{
		"value": []map[string]any{{
			"company": "示例科技", "role": "前端开发实习生", "period": "2026.07 – 2026.09",
			"desc": []string{"参与业务页面开发与组件维护。"},
		}},
	})
	if status != http.StatusOK || env.Code != 0 {
		t.Fatalf("update internships: status=%d body=%+v", status, env)
	}
	if !strings.Contains(string(env.Data), "前端开发实习生") {
		t.Fatalf("internship response missing role: %s", string(env.Data))
	}
}

func TestSiteContentRejectsDuplicatePlanIDs(t *testing.T) {
	db := resetTestDB(t, testConfig(t))
	c := newClient(t, db)
	defer c.srv.Close()
	token := c.login()

	status, env := c.do(http.MethodPut, "/api/site-content/plan", token, map[string]any{
		"value": map[string]any{
			"title": "测试规划", "summary": "",
			"stages": []map[string]any{
				{
					"id": "stage-a", "order": 1, "title": "阶段 A", "summary": "",
					"goals": []map[string]any{
						{"id": "goal-x", "title": "目标一", "desc": "", "status": "planned"},
						{"id": "goal-x", "title": "目标二", "desc": "", "status": "planned"},
					},
				},
				{"id": "stage-a", "order": 2, "title": "阶段 B", "summary": "", "goals": []map[string]any{}},
			},
		},
	})
	if status != http.StatusBadRequest {
		t.Fatalf("duplicate ids should be rejected: status=%d msg=%q", status, env.Msg)
	}
	if !strings.Contains(env.Msg, "阶段标识不能重复") || !strings.Contains(env.Msg, "目标标识不能重复") {
		t.Fatalf("unexpected message: %q", env.Msg)
	}
}

func TestSiteContentDedupesHomeProjectTags(t *testing.T) {
	db := resetTestDB(t, testConfig(t))
	c := newClient(t, db)
	defer c.srv.Close()
	token := c.login()

	status, env := c.do(http.MethodPut, "/api/site-content/homeProjects", token, map[string]any{
		"value": []map[string]any{{
			"name": "去重项目", "summary": "标签应去重。", "tags": []string{"Go", "Go", "React"}, "featured": true, "order": 1,
		}},
	})
	if status != http.StatusOK {
		t.Fatalf("update homeProjects: status=%d body=%+v", status, env)
	}

	var item struct {
		Value []homeProjectItem `json:"value"`
	}
	if err := json.Unmarshal(env.Data, &item); err != nil || len(item.Value) != 1 {
		t.Fatalf("payload: %s", string(env.Data))
	}
	if len(item.Value[0].Tags) != 2 {
		t.Fatalf("tags not deduped: %+v", item.Value[0].Tags)
	}
}

func TestSiteContentCurrentStageOverride(t *testing.T) {
	db := resetTestDB(t, testConfig(t))
	c := newClient(t, db)
	defer c.srv.Close()
	token := c.login()

	stage := func(id string, current bool, order int) map[string]any {
		return map[string]any{
			"id": id, "order": order, "title": "阶段 " + id, "summary": "", "current": current,
			"goals": []map[string]any{{"id": "goal-" + id, "title": "目标", "desc": "", "status": "planned"}},
		}
	}
	payload := func(stages ...map[string]any) map[string]any {
		return map[string]any{"value": map[string]any{"title": "路线", "summary": "", "stages": stages}}
	}

	status, env := c.do(http.MethodPut, "/api/site-content/plan", token, payload(stage("a", true, 1), stage("b", true, 2)))
	if status != http.StatusBadRequest || !strings.Contains(env.Msg, "只能指定一个当前阶段") {
		t.Fatalf("multiple current stages: status=%d msg=%q", status, env.Msg)
	}

	status, env = c.do(http.MethodPut, "/api/site-content/plan", token, payload(stage("a", false, 1), stage("b", true, 2)))
	if status != http.StatusOK || env.Code != 0 {
		t.Fatalf("save current stage: status=%d body=%+v", status, env)
	}
	status, env = c.do(http.MethodGet, "/api/site-content/plan", "", nil)
	if status != http.StatusOK || env.Code != 0 {
		t.Fatalf("get plan: status=%d body=%+v", status, env)
	}
	var item struct {
		Value struct {
			Stages []struct {
				ID      string `json:"id"`
				Current bool   `json:"current"`
			} `json:"stages"`
		} `json:"value"`
	}
	if err := json.Unmarshal(env.Data, &item); err != nil {
		t.Fatalf("plan payload: %s", string(env.Data))
	}
	if len(item.Value.Stages) != 2 || item.Value.Stages[0].Current || !item.Value.Stages[1].Current {
		t.Fatalf("current stage 未按保存值回读: %+v", item.Value.Stages)
	}
}

func TestVisitorEndpoints(t *testing.T) {
	db := resetTestDB(t, testConfig(t))
	client := newClient(t, db)
	defer client.srv.Close()
	token := client.login()
	const statsPath = "/api/admin/visitors/stats"
	const heartbeat = "/api/visitors/heartbeat"
	const id = "ef513cbc-7f78-475e-8def-48369e753cca"

	get := func(days string) service.VisitorStats {
		t.Helper()
		status, env := client.do("GET", statsPath+days, token, nil)
		var result service.VisitorStats
		if status != 200 || json.Unmarshal(env.Data, &result) != nil {
			t.Fatalf("stats: %d %+v", status, env)
		}
		return result
	}

	if status, _ := client.do("GET", statsPath, "", nil); status != 401 {
		t.Fatalf("anonymous stats: %d", status)
	}
	if status, _ := client.do("GET", statsPath+"?days=8", token, nil); status != 400 {
		t.Fatalf("invalid days: %d", status)
	}
	if status, _ := client.do("POST", heartbeat, "", map[string]string{"visitorId": "invalid"}); status != 400 {
		t.Fatalf("bad visitor: %d", status)
	}
	if status, _ := client.do("POST", heartbeat, token, map[string]any{"visitorId": id, "pageView": true}); status != 200 {
		t.Fatalf("admin heartbeat: %d", status)
	}
	router := client.srv.Config.Handler
	post := func(agent string, pageView bool) int {
		body, _ := json.Marshal(map[string]any{"visitorId": id, "pageView": pageView})
		req := httptest.NewRequest("POST", heartbeat, strings.NewReader(string(body)))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("User-Agent", agent)
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		return rec.Code
	}
	if post("Googlebot/2.1", true) != http.StatusOK {
		t.Fatal("bot heartbeat failed")
	}
	empty := get("")
	if empty.PageViews != 100 || empty.Total != 0 || empty.Today != 0 || empty.Online != 0 || len(empty.Trend) != 7 || empty.Yesterday != nil || empty.Trend[6].Count == nil || *empty.Trend[6].Count != 0 {
		t.Fatalf("unexpected initial stats: %+v", empty)
	}
	var group sync.WaitGroup
	for i := range 8 {
		group.Go(func() {
			if status := post("Mozilla/5.0", i%2 == 0); status != 200 {
				t.Errorf("concurrent heartbeat: %d", status)
			}
		})
	}
	group.Wait()
	stats := get("?days=30")
	if stats.PageViews != 104 || stats.Total != 1 || stats.Online != 1 || stats.Today != 1 || len(stats.Trend) != 30 || *stats.Trend[29].Count != 1 {
		t.Fatalf("unexpected stats: %+v", stats)
	}
	all := get("?days=all")
	if len(all.Trend) == 0 || all.Trend[0].Count == nil || all.Total != stats.Total || all.Today != stats.Today {
		t.Fatalf("unexpected all-time stats: %+v", all)
	}
	for range 120 {
		if post("Googlebot", false) == 429 {
			return
		}
	}
	t.Fatal("expected heartbeat rate limit")
}

func TestVisitorDayAndExpiry(t *testing.T) {
	db := resetTestDB(t, testConfig(t))
	// 下一次北京时间零点。用 UTC 输入，确认统计日期与运行机器的时区无关。
	now := time.Now().In(time.FixedZone("CST", 8*3600))
	midnight := time.Date(now.Year(), now.Month(), now.Day()+1, 0, 0, 0, 0, now.Location()).UTC()
	visit := func(id string, at time.Time) {
		t.Helper()
		if err := service.RecordVisit(db, id, at, false); err != nil {
			t.Fatal(err)
		}
	}
	visit("A", midnight)
	visit("A", midnight.Add(-time.Second))
	visit("B", midnight.Add(-time.Second))
	stats, err := service.GetVisitorStats(db, 7, midnight.Add(89*time.Second))
	if err != nil || stats.Online != 1 || stats.Total != 3 || stats.Today != 1 || stats.Yesterday == nil || *stats.Yesterday != 2 {
		t.Fatalf("midnight: %+v, err %v", stats, err)
	}
	later, err := service.GetVisitorStats(db, 7, midnight.Add(24*time.Hour))
	if err != nil || later.Total != 3 || later.Online != 0 || later.Today != 0 || *later.Trend[6].Count != 0 || *later.Yesterday != 1 {
		t.Fatalf("empty day: %+v, err %v", later, err)
	}
	if err := db.Exec("UPDATE schema_migrations SET appliedAt = DATE_SUB(appliedAt, INTERVAL 40 DAY) WHERE version = ?", "0008_site_visitors").Error; err != nil {
		t.Fatal(err)
	}
	historicalDay := midnight.AddDate(0, 0, -35)
	visit("A", historicalDay)
	all, err := service.GetVisitorStats(db, service.AllVisitorDays, midnight)
	if err != nil || len(all.Trend) != 42 || all.Total != 4 ||
		all.Trend[6].Date != historicalDay.In(now.Location()).Format(time.DateOnly) ||
		all.Trend[6].Count == nil || *all.Trend[6].Count != 1 ||
		all.Trend[7].Count == nil || *all.Trend[7].Count != 0 {
		t.Fatalf("all-time stats: %+v, err %v", all, err)
	}
}
