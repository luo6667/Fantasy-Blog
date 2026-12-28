package server

import (
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/url"
	"path"
	"strings"
	"time"
	"unicode/utf16"

	"github.com/gin-gonic/gin"

	"blog-server/internal/httpx"
	"blog-server/internal/model"
	"blog-server/internal/service"
)

// 站点内容的规范化结构（与旧版 zod schema 一一对应，校验后回写 trim 结果）。

type educationItem struct {
	Year   string `json:"year"`
	Title  string `json:"title"`
	School string `json:"school"`
	Desc   string `json:"desc"`
}

type resumeProjectItem struct {
	Title   string   `json:"title"`
	Meta    string   `json:"meta"`
	Summary *string  `json:"summary,omitempty"`
	Cover   *string  `json:"cover,omitempty"`
	Desc    []string `json:"desc"`
}

type internshipItem struct {
	Company string   `json:"company"`
	Role    string   `json:"role"`
	Period  string   `json:"period"`
	Desc    []string `json:"desc"`
}

type homeProjectItem struct {
	Name      string   `json:"name"`
	Summary   string   `json:"summary,omitempty"`
	Desc      string   `json:"desc,omitempty"`
	Category  string   `json:"category,omitempty"`
	Year      string   `json:"year,omitempty"`
	Cover     string   `json:"cover,omitempty"`
	CoverAlt  string   `json:"coverAlt,omitempty"`
	Tags      []string `json:"tags"`
	Link      *string  `json:"link,omitempty"`
	LinkLabel string   `json:"linkLabel,omitempty"`
	Featured  bool     `json:"featured"`
	Order     int      `json:"order,omitempty"`
}

// zlen 返回 zod 口径的字符串长度。
func zlen(s string) int { return len(utf16.Encode([]rune(s))) }

const defaultTooLong = "String must contain at most %d character(s)"

// validateSiteContent 按 key 校验并规范化 value。
func validateSiteContent(key string, raw json.RawMessage) (json.RawMessage, error) {
	return validateSiteContentAt(key, raw, time.Now())
}

func validateSiteContentAt(key string, raw json.RawMessage, now time.Time) (json.RawMessage, error) {
	var issues []httpx.Issue
	add := func(index int, msg string) {
		issues = append(issues, httpx.Issue{Path: fmt.Sprintf("%d", index), Message: msg})
	}

	var out any
	switch key {
	case "homeFeaturedArticles":
		var ids []string
		if err := json.Unmarshal(raw, &ids); err != nil || ids == nil || len(ids) > 3 {
			return nil, httpx.BadRequest("首页精选需为最多三个文章 ID 的列表")
		}
		seen := make(map[string]bool, len(ids))
		for _, id := range ids {
			if _, err := hex.DecodeString(id); len(id) != 24 || err != nil || id != strings.ToLower(id) || seen[id] {
				return nil, httpx.BadRequest("首页精选文章 ID 无效或重复")
			}
			seen[id] = true
		}
		out = ids
	case "education":
		var items []educationItem
		if err := json.Unmarshal(raw, &items); err != nil {
			return nil, httpx.BadRequest("Invalid input")
		}
		for i := range items {
			it := &items[i]
			it.Year = strings.TrimSpace(it.Year)
			it.Title = strings.TrimSpace(it.Title)
			it.School = strings.TrimSpace(it.School)
			it.Desc = strings.TrimSpace(it.Desc)
			if it.Year == "" {
				add(i, "年份不能为空")
			} else if zlen(it.Year) > 64 {
				add(i, fmt.Sprintf(defaultTooLong, 64))
			}
			if it.Title == "" {
				add(i, "专业/职位不能为空")
			} else if zlen(it.Title) > 64 {
				add(i, fmt.Sprintf(defaultTooLong, 64))
			}
			if it.School == "" {
				add(i, "学校/公司不能为空")
			} else if zlen(it.School) > 64 {
				add(i, fmt.Sprintf(defaultTooLong, 64))
			}
			if zlen(it.Desc) > 200 {
				add(i, "描述最多 200 字")
			}
		}
		out = items
	case "skills":
		var items []string
		if err := json.Unmarshal(raw, &items); err != nil {
			return nil, httpx.BadRequest("Invalid input")
		}
		for i := range items {
			items[i] = strings.TrimSpace(items[i])
			if items[i] == "" {
				add(i, "String must contain at least 1 character(s)")
			} else if zlen(items[i]) > 500 {
				add(i, "单条技能最多 500 字")
			}
		}
		out = items
	case "internships":
		var items []internshipItem
		if err := json.Unmarshal(raw, &items); err != nil {
			return nil, httpx.BadRequest("Invalid input")
		}
		for i := range items {
			it := &items[i]
			it.Company = strings.TrimSpace(it.Company)
			it.Role = strings.TrimSpace(it.Role)
			it.Period = strings.TrimSpace(it.Period)
			if it.Company == "" || zlen(it.Company) > 128 {
				add(i, "公司不能为空且最多 128 字")
			}
			if it.Role == "" || zlen(it.Role) > 128 {
				add(i, "岗位不能为空且最多 128 字")
			}
			if it.Period == "" || zlen(it.Period) > 64 {
				add(i, "实习时间不能为空且最多 64 字")
			}
			if len(it.Desc) == 0 || len(it.Desc) > 50 {
				add(i, "职责描述需为 1 到 50 段")
			}
			for j := range it.Desc {
				it.Desc[j] = strings.TrimSpace(it.Desc[j])
				if it.Desc[j] == "" || zlen(it.Desc[j]) > 1000 {
					issues = append(issues, httpx.Issue{Path: fmt.Sprintf("%d", i), Message: "每段职责描述不能为空且最多 1000 字"})
				}
			}
		}
		out = items
	case "resumeProjects":
		var items []resumeProjectItem
		if err := json.Unmarshal(raw, &items); err != nil {
			return nil, httpx.BadRequest("Invalid input")
		}
		for i := range items {
			it := &items[i]
			it.Title = strings.TrimSpace(it.Title)
			it.Meta = strings.TrimSpace(it.Meta)
			if it.Title == "" {
				add(i, "项目名不能为空")
			} else if zlen(it.Title) > 128 {
				add(i, fmt.Sprintf(defaultTooLong, 128))
			}
			if zlen(it.Meta) > 256 {
				add(i, "meta 最多 256 字")
			}
			if it.Summary != nil {
				*it.Summary = strings.TrimSpace(*it.Summary)
				if zlen(*it.Summary) > 500 {
					add(i, "项目简介最多 500 字")
				}
			}
			if it.Cover != nil {
				*it.Cover = strings.TrimSpace(*it.Cover)
				if zlen(*it.Cover) > 500 {
					add(i, "封面链接最长 500 字")
				} else if *it.Cover != "" && !validResumeCover(*it.Cover) {
					add(i, "封面需为 WebP 图片地址或上传路径")
				}
			}
			if len(it.Desc) == 0 {
				add(i, "至少一段描述")
			} else if len(it.Desc) > 50 {
				add(i, "描述最多 50 段")
			}
			for j := range it.Desc {
				it.Desc[j] = strings.TrimSpace(it.Desc[j])
				if it.Desc[j] == "" {
					add(i, "String must contain at least 1 character(s)")
				} else if zlen(it.Desc[j]) > 1000 {
					add(i, "单段描述最多 1000 字")
				}
			}
		}
		out = items
	case "homeProjects":
		var items []homeProjectItem
		if err := json.Unmarshal(raw, &items); err != nil {
			return nil, httpx.BadRequest("Invalid input")
		}
		featured := 0
		for i := range items {
			it := &items[i]
			it.Name = strings.TrimSpace(it.Name)
			it.Summary = strings.TrimSpace(it.Summary)
			it.Desc = strings.TrimSpace(it.Desc)
			it.Category = strings.TrimSpace(it.Category)
			it.Year = strings.TrimSpace(it.Year)
			it.Cover = strings.TrimSpace(it.Cover)
			it.CoverAlt = strings.TrimSpace(it.CoverAlt)
			it.LinkLabel = strings.TrimSpace(it.LinkLabel)

			if it.Name == "" {
				add(i, "项目名不能为空")
			} else if zlen(it.Name) > 128 {
				add(i, fmt.Sprintf(defaultTooLong, 128))
			}
			// 旧数据只有 desc：读取时回退为 summary，前端无需感知历史结构。
			if it.Summary == "" && it.Desc != "" {
				it.Summary = it.Desc
			}
			if it.Summary == "" {
				add(i, "项目简介不能为空")
			} else if zlen(it.Summary) > 500 {
				add(i, "项目简介最多 500 字")
			}
			if zlen(it.Category) > 64 {
				add(i, "分类最多 64 字")
			}
			if zlen(it.Year) > 16 {
				add(i, "年份最多 16 字")
			}
			if zlen(it.Cover) > 500 {
				add(i, "封面链接最长 500 字")
			} else if it.Cover != "" && !hasURLPrefix(it.Cover) && !strings.HasPrefix(it.Cover, "/uploads/") {
				add(i, "封面需为 http(s):// 或 /uploads/ 路径")
			}
			if zlen(it.CoverAlt) > 200 {
				add(i, "封面描述最多 200 字")
			}
			if zlen(it.LinkLabel) > 32 {
				add(i, "链接文案最多 32 字")
			}
			if it.Order < 0 {
				it.Order = 0
			} else if it.Order > 9999 {
				add(i, "排序值不能超过 9999")
			}
			if it.Featured {
				featured++
			}
			if len(it.Tags) > 20 {
				add(i, "最多 20 个标签")
			}
			for j := range it.Tags {
				it.Tags[j] = strings.TrimSpace(it.Tags[j])
				if it.Tags[j] == "" {
					add(i, "String must contain at least 1 character(s)")
				} else if zlen(it.Tags[j]) > 32 {
					add(i, "单个标签最多 32 字")
				}
			}
			if it.Link != nil {
				link := strings.TrimSpace(*it.Link)
				if zlen(link) > 500 {
					add(i, "链接最长 500 字")
				} else if !(link == "" || hasURLPrefix(link)) {
					add(i, "链接需以 http(s):// 或 git@ 开头")
				}
				it.Link = &link
			}
			it.Tags = dedupeStrings(it.Tags)
		}
		if featured > 3 {
			return nil, httpx.BadRequest("精选项目最多 3 个")
		}
		out = items
	case "plan":
		var content service.PlanContent
		if err := json.Unmarshal(raw, &content); err != nil {
			return nil, httpx.BadRequest("Invalid input")
		}
		content.Title = strings.TrimSpace(content.Title)
		content.Summary = strings.TrimSpace(content.Summary)
		if content.Title == "" || zlen(content.Title) > 64 {
			return nil, httpx.BadRequest("总目标标题不能为空且最多 64 字")
		}
		if zlen(content.Summary) > 200 {
			return nil, httpx.BadRequest("总目标简介最多 200 字")
		}
		if len(content.Stages) > 12 {
			return nil, httpx.BadRequest("最多 12 个阶段性目标")
		}
		if content.Stages == nil {
			content.Stages = []service.PlanStage{}
		}
		currentWeek := service.PlanWeekStart(now).Format(time.DateOnly)
		weeklyGoals, err := normalizeWeeklyGoals(content.WeeklyGoals, currentWeek)
		if err != nil {
			return nil, httpx.BadRequest(err.Error())
		}
		content.WeeklyGoals = weeklyGoals
		if err := normalizePlanQuestions(content.Questions); err != nil {
			return nil, httpx.BadRequest(err.Error())
		}
		usedOrders := make(map[int]struct{}, len(content.Stages))
		usedStageIDs := make(map[string]struct{}, len(content.Stages))
		currentCount := 0
		for i := range content.Stages {
			stage := &content.Stages[i]
			stage.ID = strings.TrimSpace(stage.ID)
			stage.Title = strings.TrimSpace(stage.Title)
			stage.Summary = strings.TrimSpace(stage.Summary)
			if stage.ID == "" || zlen(stage.ID) > 64 {
				add(i, "阶段标识不能为空且最多 64 字")
			} else if _, dup := usedStageIDs[stage.ID]; dup {
				add(i, "阶段标识不能重复")
			} else {
				usedStageIDs[stage.ID] = struct{}{}
			}
			if stage.Order == 0 {
				stage.Order = i + 1
			} else if stage.Order < 1 || stage.Order > 9999 {
				add(i, "阶段序号必须在 1 到 9999 之间")
			}
			if _, exists := usedOrders[stage.Order]; exists {
				add(i, "阶段序号不能重复")
			}
			usedOrders[stage.Order] = struct{}{}
			if stage.Title == "" || zlen(stage.Title) > 64 {
				add(i, "阶段标题不能为空且最多 64 字")
			}
			if zlen(stage.Summary) > 200 {
				add(i, "阶段简介最多 200 字")
			}
			if stage.Current {
				currentCount++
				if currentCount > 1 {
					add(i, "只能指定一个当前阶段")
				}
			}
			if len(stage.Goals) > 20 {
				add(i, "每个阶段最多 20 个子目标")
			}
			usedGoalIDs := make(map[string]struct{}, len(stage.Goals))
			for j := range stage.Goals {
				goal := &stage.Goals[j]
				goal.ID = strings.TrimSpace(goal.ID)
				goal.Title = strings.TrimSpace(goal.Title)
				goal.Desc = strings.TrimSpace(goal.Desc)
				if goal.ID == "" || zlen(goal.ID) > 64 {
					issues = append(issues, httpx.Issue{Path: fmt.Sprintf("plan:%d:%d", i, j), Message: "目标标识不能为空且最多 64 字"})
				} else if _, dup := usedGoalIDs[goal.ID]; dup {
					issues = append(issues, httpx.Issue{Path: fmt.Sprintf("plan:%d:%d", i, j), Message: "目标标识不能重复"})
				} else {
					usedGoalIDs[goal.ID] = struct{}{}
				}
				if goal.Title == "" || zlen(goal.Title) > 64 {
					issues = append(issues, httpx.Issue{Path: fmt.Sprintf("plan:%d:%d", i, j), Message: "目标标题不能为空且最多 64 字"})
				}
				if zlen(goal.Desc) > 400 {
					issues = append(issues, httpx.Issue{Path: fmt.Sprintf("plan:%d:%d", i, j), Message: "目标描述最多 400 字"})
				}
				if !validPlanStatus(goal.Status) {
					issues = append(issues, httpx.Issue{Path: fmt.Sprintf("plan:%d:%d", i, j), Message: "状态只能是 planned / active / done"})
				}
			}
			if err := normalizePlanStageExtras(stage, currentWeek); err != nil {
				add(i, err.Error())
			}
		}
		out = content
	default:
		return nil, httpx.BadRequest("未知的内容类型：" + key)
	}

	if len(issues) > 0 {
		parts := make([]string, 0, len(issues))
		for _, issue := range issues {
			parts = append(parts, formatSiteContentIssue(issue))
		}
		return nil, httpx.BadRequest(strings.Join(parts, "；"))
	}
	return json.Marshal(out)
}

// dedupeStrings 去重（保持首次出现顺序），用于主题标签等自由字符串数组。
func dedupeStrings(in []string) []string {
	if len(in) == 0 {
		return in
	}
	seen := make(map[string]struct{}, len(in))
	out := make([]string, 0, len(in))
	for _, item := range in {
		if _, ok := seen[item]; ok {
			continue
		}
		seen[item] = struct{}{}
		out = append(out, item)
	}
	return out
}

func formatSiteContentIssue(issue httpx.Issue) string {
	if strings.HasPrefix(issue.Path, "plan:") {
		var stage, goal int
		_, _ = fmt.Sscanf(issue.Path, "plan:%d:%d", &stage, &goal)
		return fmt.Sprintf("第 %d 个阶段第 %d 个目标：%s", stage+1, goal+1, issue.Message)
	}
	var idx int
	if _, err := fmt.Sscanf(issue.Path, "%d", &idx); err == nil {
		return fmt.Sprintf("第 %d 项：%s", idx+1, issue.Message)
	}
	return issue.Message
}

func validPlanStatus(s string) bool {
	return s == "planned" || s == "active" || s == "done"
}

func normalizeWeeklyGoals(goals []service.PlanWeeklyGoal, currentWeek string) ([]service.PlanWeeklyGoal, error) {
	weeklyIDs := make(map[string]bool, len(goals))
	kept := goals[:0]
	for _, goal := range goals {
		week, err := time.Parse(time.DateOnly, goal.Week)
		if err != nil || week.Weekday() != time.Monday {
			return nil, fmt.Errorf("周目标日期必须为周一（YYYY-MM-DD）")
		}
		if goal.Week < currentWeek {
			continue
		}
		goal.ID = strings.TrimSpace(goal.ID)
		goal.Title = strings.TrimSpace(goal.Title)
		if goal.ID == "" || zlen(goal.ID) > 64 || weeklyIDs[goal.ID] {
			return nil, fmt.Errorf("周目标标识无效或重复")
		}
		weeklyIDs[goal.ID] = true
		if goal.Title == "" || zlen(goal.Title) > 64 {
			return nil, fmt.Errorf("周目标标题不能为空且最多 64 字")
		}
		kept = append(kept, goal)
	}
	return kept, nil
}

func normalizePlanStageExtras(stage *service.PlanStage, currentWeek string) error {
	weeklyGoals, err := normalizeWeeklyGoals(stage.WeeklyGoals, currentWeek)
	if err != nil {
		return err
	}
	stage.WeeklyGoals = weeklyGoals
	articleIDs := make(map[string]bool, len(stage.ArticleIDs))
	for _, id := range stage.ArticleIDs {
		if _, err := hex.DecodeString(id); len(id) != 24 || err != nil || id != strings.ToLower(id) || articleIDs[id] {
			return fmt.Errorf("关联文章 ID 无效或重复")
		}
		articleIDs[id] = true
	}

	return normalizePlanQuestions(stage.Questions)
}

func normalizePlanQuestions(questions []service.PlanQuestion) error {
	questionIDs := make(map[string]bool, len(questions))
	for i := range questions {
		question := &questions[i]
		question.ID = strings.TrimSpace(question.ID)
		question.Title = strings.TrimSpace(question.Title)
		question.NextStep = strings.TrimSpace(question.NextStep)
		switch question.Category {
		case "", "frontend", "backend", "database", "http", "ai-agent":
		default:
			return fmt.Errorf("问题分类须为前端、后端、数据库、HTTP 或 AI Agent")
		}
		if strings.TrimSpace(question.Answer) == "" {
			question.Answer = ""
		}
		if question.ID == "" || zlen(question.ID) > 64 || questionIDs[question.ID] {
			return fmt.Errorf("问题标识无效或重复")
		}
		questionIDs[question.ID] = true
		if question.Title == "" || zlen(question.Title) > 64 || zlen(question.NextStep) > 400 {
			return fmt.Errorf("问题标题不能为空且最多 64 字，下一步最多 400 字")
		}
		if question.Status != "research" && question.Status != "active" && question.Status != "resolved" {
			return fmt.Errorf("问题状态只能是待研究、进行中或已解决")
		}
	}
	return nil
}

func hasURLPrefix(s string) bool {
	lower := strings.ToLower(s)
	return strings.HasPrefix(lower, "http://") || strings.HasPrefix(lower, "https://") || strings.HasPrefix(s, "git@")
}

func validResumeCover(cover string) bool {
	u, err := url.Parse(cover)
	if err != nil || !strings.EqualFold(path.Ext(u.Path), ".webp") {
		return false
	}
	if u.IsAbs() {
		return (u.Scheme == "https" || u.Scheme == "http") && u.Hostname() != "" && u.User == nil
	}
	return strings.HasPrefix(cover, "/uploads/") || strings.HasPrefix(cover, "/images/")
}

type siteContentRequest struct {
	Value json.RawMessage `json:"value"`
}

// listSiteContents 全部站点内容（管理员）。
func (a *App) listSiteContents(c *gin.Context) error {
	items, err := service.ListSiteContents(a.DB)
	if err != nil {
		return err
	}
	httpx.Success(c, items)
	return nil
}

// getSiteContent 单个站点内容（公开）。
func (a *App) getSiteContent(c *gin.Context) error {
	key := c.Param("key")
	item, err := service.GetSiteContent(a.DB, key)
	if err != nil {
		return err
	}
	if key == "plan" {
		item.Value, err = service.PublicPlanForWeek(item.Value, time.Now())
		if err != nil {
			return err
		}
	}
	httpx.Success(c, item)
	return nil
}

// updateSiteContent 更新站点内容（管理员）。
func (a *App) updateSiteContent(c *gin.Context) error {
	key := c.Param("key")
	if !service.IsSiteContentKey(key) {
		return httpx.BadRequest("未知的内容类型：" + key)
	}
	var req siteContentRequest
	if err := httpx.DecodeJSON(c, &req); err != nil {
		return err
	}
	value, err := validateSiteContent(key, req.Value)
	if err != nil {
		return err
	}
	if key == "homeFeaturedArticles" {
		var ids []string
		if err := json.Unmarshal(value, &ids); err != nil {
			return err
		}
		if len(ids) > 0 {
			var count int64
			if err := a.DB.Model(&model.Article{}).Where("id IN ?", ids).Count(&count).Error; err != nil {
				return err
			}
			if count != int64(len(ids)) {
				return httpx.BadRequest("所选文章已不存在，请更新选择后再保存")
			}
		}
	}
	item, err := service.UpdateSiteContent(a.DB, key, value)
	if err != nil {
		return err
	}
	httpx.SuccessMsg(c, 200, "Content updated", item)
	return nil
}
