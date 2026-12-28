package service

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"slices"
	"time"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"blog-server/internal/model"
)

type PlanGoal struct {
	ID     string `json:"id"`
	Title  string `json:"title"`
	Desc   string `json:"desc"`
	Status string `json:"status"`
}

type PlanWeeklyGoal struct {
	ID    string `json:"id"`
	Week  string `json:"week"`
	Title string `json:"title"`
	Done  bool   `json:"done"`
}

type PlanQuestion struct {
	ID       string `json:"id"`
	Title    string `json:"title"`
	Status   string `json:"status"`
	NextStep string `json:"nextStep"`
	Answer   string `json:"answer,omitempty"`
	Category string `json:"category,omitempty"`
}

type PlanStage struct {
	ID         string     `json:"id"`
	Order      int        `json:"order"`
	Title      string     `json:"title"`
	Summary    string     `json:"summary"`
	Goals      []PlanGoal `json:"goals"`
	Current    bool       `json:"current,omitempty"`
	ArticleIDs []string   `json:"articleIds,omitempty"`

	// 兼容曾按阶段储存的清单；迁移后统一保存到 PlanContent。
	WeeklyGoals []PlanWeeklyGoal `json:"weeklyGoals,omitempty"`
	Questions   []PlanQuestion   `json:"questions,omitempty"`
}

type PlanContent struct {
	Title       string           `json:"title"`
	Summary     string           `json:"summary"`
	Stages      []PlanStage      `json:"stages"`
	WeeklyGoals []PlanWeeklyGoal `json:"weeklyGoals,omitempty"`
	Questions   []PlanQuestion   `json:"questions,omitempty"`
}

var planTimeZone = time.FixedZone("UTC+8", 8*60*60)

// PlanWeekStart returns Monday at midnight in Beijing.
func PlanWeekStart(now time.Time) time.Time {
	local := now.In(planTimeZone)
	daysSinceMonday := (int(local.Weekday()) + 6) % 7
	return time.Date(local.Year(), local.Month(), local.Day()-daysSinceMonday, 0, 0, 0, 0, planTimeZone)
}

func normalizePlanContent(value json.RawMessage, now time.Time, public bool) (json.RawMessage, bool, error) {
	var plan PlanContent
	if err := json.Unmarshal(value, &plan); err != nil || (plan.Stages == nil && plan.Title == "" && len(plan.WeeklyGoals) == 0 && len(plan.Questions) == 0) {
		// 旧版规划数组继续由现有兼容层处理。
		return value, false, nil
	}

	week := PlanWeekStart(now).Format(time.DateOnly)
	changed := plan.Stages == nil
	switch plan.Summary {
	case "从浏览器基础到 Go 后端、数据层与工程交付的完整成长路线。",
		"从浏览器基础到 Go 后端、数据层与工程交付的完整成长路线",
		"从语言基础走向服务端项目实践，建立可独立交付的 Go 开发能力。":
		plan.Summary = "从前端开发起步，深入 Go 后端与数据库，逐步走向全栈开发"
		changed = true
	}
	if plan.Stages == nil {
		plan.Stages = []PlanStage{}
	}
	keep := func(goal PlanWeeklyGoal) bool {
		visible := goal.Week == week || (!public && goal.Week > week)
		changed = changed || !visible
		return visible
	}
	plan.WeeklyGoals = slices.DeleteFunc(plan.WeeklyGoals, func(goal PlanWeeklyGoal) bool {
		return !keep(goal)
	})

	usedIDs := make(map[string]bool, len(plan.WeeklyGoals))
	for _, goal := range plan.WeeklyGoals {
		usedIDs[goal.ID] = true
	}
	questionIDs := make(map[string]bool, len(plan.Questions))
	for _, question := range plan.Questions {
		questionIDs[question.ID] = true
	}
	for i := range plan.Stages {
		stage := &plan.Stages[i]
		for j, goal := range stage.WeeklyGoals {
			if !keep(goal) {
				continue
			}
			// 旧标识只要求在单个阶段内唯一。合并时保留不同阶段的目标。
			for suffix := 0; usedIDs[goal.ID]; suffix++ {
				goal.ID = fmt.Sprintf("weekly-legacy-%d-%d-%d", i, j, suffix)
			}
			usedIDs[goal.ID] = true
			plan.WeeklyGoals = append(plan.WeeklyGoals, goal)
		}
		changed = changed || len(stage.WeeklyGoals) > 0
		stage.WeeklyGoals = nil
		for j, question := range stage.Questions {
			for suffix := 0; questionIDs[question.ID]; suffix++ {
				question.ID = fmt.Sprintf("question-legacy-%d-%d-%d", i, j, suffix)
			}
			questionIDs[question.ID] = true
			plan.Questions = append(plan.Questions, question)
		}
		changed = changed || len(stage.Questions) > 0
		stage.Questions = nil
	}
	if public {
		for i := range plan.Questions {
			question := &plan.Questions[i]
			if question.Status != "resolved" && question.Answer != "" {
				question.Answer = ""
				changed = true
			}
		}
	}
	if !changed {
		return value, false, nil
	}
	result, err := json.Marshal(plan)
	return result, true, err
}

// PublicPlanForWeek 公开当周目标和已解决问题的答案。
func PublicPlanForWeek(value json.RawMessage, now time.Time) (json.RawMessage, error) {
	result, _, err := normalizePlanContent(value, now, true)
	return result, err
}

func maintainPlanContent(ctx context.Context, db *gorm.DB, now time.Time) error {
	return db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var doc model.SiteContent
		err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("`key` = ?", "plan").Take(&doc).Error
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil
		}
		if err != nil {
			return err
		}
		value, changed, err := normalizePlanContent(json.RawMessage(doc.Value), now, false)
		if err != nil || !changed {
			return err
		}
		return tx.Model(&doc).Update("value", model.JSONValue(value)).Error
	})
}

// MaintainPlanWeeks 启动时合并旧数据，随后在北京时间每周一清理过期目标。
func MaintainPlanWeeks(ctx context.Context, db *gorm.DB) {
	for ctx.Err() == nil {
		now := time.Now()
		next := PlanWeekStart(now).AddDate(0, 0, 7)
		if err := maintainPlanContent(ctx, db, now); err != nil && ctx.Err() == nil {
			slog.Warn("maintain plan content", "error", err)
			next = time.Now().Add(time.Minute)
		}
		timer := time.NewTimer(time.Until(next))
		select {
		case <-ctx.Done():
			timer.Stop()
			return
		case <-timer.C:
		}
	}
}
