package server

import (
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"blog-server/internal/httpx"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type openSource struct {
	ID        uint64
	Repo      string
	Requested string
	PR        string
	Intro     string
	Visible   bool
	Featured  bool
	Position  int
	Stars     int64
	Language  string
	Status    string
	Verified  bool
	Synced    int64
	NextSync  int64
	Attempted int64
	Problem   string
}

type projectInput struct {
	Link     string `json:"link"`
	Intro    string `json:"intro"`
	Visible  bool   `json:"visible"`
	Featured bool   `json:"featured"`
}

var prPath = regexp.MustCompile(`^/([a-zA-Z0-9-]{1,39}/[a-zA-Z0-9_.-]{1,100})/pull/([1-9][0-9]{0,17})/?$`)

func parseProjects(items []projectInput) ([]openSource, error) {
	seen := map[string]bool{}
	rows := make([]openSource, 0, len(items))
	count := 0
	for i, x := range items {
		u, err := url.Parse(strings.TrimSpace(x.Link))
		if err != nil || u.Scheme != "https" || !strings.EqualFold(u.Host, "github.com") || u.User != nil {
			return nil, httpx.BadRequest("请输入 GitHub PR 的 HTTPS 链接")
		}
		m := prPath.FindStringSubmatch(u.Path)
		if m == nil || strings.HasSuffix(m[1], "/.") || strings.HasSuffix(m[1], "/..") {
			return nil, httpx.BadRequest("链接应为 https://github.com/组织/仓库/pull/编号")
		}
		key := strings.ToLower(m[1])
		if seen[key] {
			return nil, httpx.BadRequest("仓库重复，请修改已有项目的 PR 链接")
		}
		seen[key] = true
		intro := strings.TrimSpace(x.Intro)
		if intro == "" || utf8.RuneCountInString(intro) > 240 {
			return nil, httpx.BadRequest("项目简介应为 1 至 240 个字")
		}
		if x.Featured && x.Visible {
			count++
		}
		if count > 4 {
			return nil, httpx.BadRequest("首页最多精选四个开源项目")
		}
		rows = append(rows, openSource{Repo: m[1], Requested: m[2], Intro: intro, Visible: x.Visible, Featured: x.Visible && x.Featured, Position: i})
	}
	return rows, nil
}

func (a *App) saveProjects(c *gin.Context) error {
	var req struct {
		Items []projectInput `json:"items"`
	}
	if err := httpx.DecodeJSON(c, &req); err != nil {
		return err
	}
	if req.Items == nil {
		return httpx.BadRequest("请提供项目列表")
	}
	rows, err := parseProjects(req.Items)
	if err != nil {
		return err
	}
	err = a.DB.Transaction(func(tx *gorm.DB) error {
		var old []openSource
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Find(&old).Error; err != nil {
			return err
		}
		existing := map[string]openSource{}
		for _, row := range old {
			existing[strings.ToLower(row.Repo)] = row
		}
		for _, row := range rows {
			key := strings.ToLower(row.Repo)
			prev, ok := existing[key]
			if !ok {
				if err := tx.Create(&row).Error; err != nil {
					return err
				}
				continue
			}
			delete(existing, key)
			fields := map[string]any{"intro": row.Intro, "position": row.Position, "visible": row.Visible, "featured": row.Featured}
			if row.Requested != prev.Requested {
				fields["requested"] = row.Requested
				fields["next_sync"] = 0
				fields["problem"] = ""
			}
			if err := tx.Model(&prev).Updates(fields).Error; err != nil {
				return err
			}
		}
		for _, removed := range existing {
			if err := tx.Delete(&removed).Error; err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return err
	}
	return a.adminProjects(c)
}

func (a *App) adminProjects(c *gin.Context) error {
	var rows []openSource
	if err := a.DB.Order("position,id").Find(&rows).Error; err != nil {
		return err
	}
	items := make([]gin.H, 0, len(rows))
	for _, p := range rows {
		items = append(items, gin.H{"link": "https://github.com/" + p.Repo + "/pull/" + p.Requested, "intro": p.Intro, "visible": p.Visible, "featured": p.Featured, "problem": p.Problem, "synced": p.Synced, "attempted": p.Attempted, "pending": p.NextSync <= time.Now().Unix(), "status": p.Status, "stars": p.Stars, "id": p.ID})
	}
	c.Header("Cache-Control", "private, no-store")
	httpx.Success(c, items)
	return nil
}

func (a *App) queueProjects(c *gin.Context) error {
	var req struct {
		ID uint64 `json:"id"`
	}
	if err := httpx.DecodeJSON(c, &req); err != nil {
		return err
	}
	q := a.DB.Model(&openSource{}).Where("next_sync > 0")
	if req.ID != 0 {
		q = q.Where("id = ?", req.ID)
	}
	if err := q.Update("next_sync", 0).Error; err != nil {
		return err
	}
	return a.adminProjects(c)
}

func (a *App) publicProjects(c *gin.Context) error {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	if page < 1 || page > 100000 {
		return httpx.BadRequest("无效页码")
	}
	db := a.DB.WithContext(c.Request.Context()).Model(&openSource{}).Where("visible = ? AND verified = ?", true, true)
	home := c.Query("view") == "home"
	size := 6
	order := "position,id"
	var total int64
	hasMore := false
	q := db.Session(&gorm.Session{})
	if home {
		size = 4
		q = q.Where("featured = ?", true)
		var one []uint64
		if err := db.Session(&gorm.Session{}).Where("featured = ?", false).Limit(1).Pluck("id", &one).Error; err != nil {
			return err
		}
		hasMore = len(one) > 0
	} else if s := c.Query("status"); s != "" {
		if s != "open" && s != "closed" && s != "merged" {
			return httpx.BadRequest("未知状态")
		}
		q = q.Where("status = ?", s)
	}
	if !home {
		// 先对全部公开项目排序，再分页。首页继续沿用管理员的精选顺序。
		order = "CASE status WHEN 'merged' THEN 0 WHEN 'open' THEN 1 ELSE 2 END, stars DESC, position, id"
		if err := q.Session(&gorm.Session{}).Count(&total).Error; err != nil {
			return err
		}
	}
	var rows []openSource
	if err := q.Select("repo,pr,intro,stars,language,status").Order(order).Offset((page - 1) * size).Limit(size + 1).Find(&rows).Error; err != nil {
		return err
	}
	if len(rows) > size {
		rows = rows[:size]
		hasMore = true
	}
	items := make([]gin.H, 0, len(rows))
	for _, p := range rows {
		items = append(items, gin.H{"repo": p.Repo, "pr": p.PR, "intro": p.Intro, "stars": p.Stars, "language": p.Language, "status": p.Status})
	}
	c.Header("Cache-Control", "no-store")
	result := gin.H{"items": items, "more": hasMore}
	if !home {
		result["total"] = total
		result["pageSize"] = size
	}
	httpx.Success(c, result)
	return nil
}
