package server

import (
	"encoding/json"
	"testing"
	"time"

	"blog-server/internal/service"
)

func TestPlanWeeklyGoalsRoundTripAndPublicWeek(t *testing.T) {
	value, err := validateSiteContentAt("plan", json.RawMessage(`{
		"title": "学习 Go",
		"weeklyGoals": [
				{"id":"old","week":"2026-12-14","title":"上周"},
				{"id":"current","week":"2026-12-21","title":" 本周 ","done":true},
				{"id":"upcoming","week":"2026-12-28","title":"下周"}
		],
		"stages": [{
			"id": "go", "order": 1, "title": "Go 基础", "goals": [], "current": true,
			"articleIds": ["0123456789abcdef01234567"],
			"questions": [{"id":"q","title":" 测试问题 ","status":"resolved","nextStep":" 整理记录 "}]
		}]
	}`), time.Date(2026, time.December, 14, 0, 0, 0, 0, time.UTC))
	if err != nil {
		t.Fatal(err)
	}
	var stored service.PlanContent
	if err := json.Unmarshal(value, &stored); err != nil {
		t.Fatal(err)
	}
	stage := stored.Stages[0]
	if len(stored.WeeklyGoals) != 3 || stored.WeeklyGoals[1].Title != "本周" || !stored.WeeklyGoals[1].Done ||
		len(stage.ArticleIDs) != 1 || len(stage.Questions) != 1 || stage.Questions[0].NextStep != "整理记录" {
		t.Fatalf("stored plan = %#v", stored)
	}

	boundary := time.Date(2026, time.December, 27, 16, 0, 0, 0, time.UTC)
	for _, tc := range []struct {
		now  time.Time
		want string
	}{
		{now: boundary.Add(-time.Second), want: "current"},
		{now: boundary, want: "upcoming"},
	} {
		projected, err := service.PublicPlanForWeek(value, tc.now)
		if err != nil {
			t.Fatal(err)
		}
		var public service.PlanContent
		if err := json.Unmarshal(projected, &public); err != nil {
			t.Fatal(err)
		}
		got := public.Stages[0]
		if len(public.WeeklyGoals) != 1 || public.WeeklyGoals[0].ID != tc.want || len(public.Questions) != 1 || len(got.Questions) != 0 || len(got.ArticleIDs) != 1 {
			t.Errorf("public plan at %v = %#v; want weekly goal %q", tc.now, public, tc.want)
		}
	}
}

func TestPlanStageExtrasRejectInvalidInput(t *testing.T) {
	cases := []struct {
		name  string
		stage service.PlanStage
	}{
		{"non-Monday legacy week", service.PlanStage{WeeklyGoals: []service.PlanWeeklyGoal{{ID: "weekly", Week: "2026-12-23", Title: "目标"}}}},
		{"invalid article ID", service.PlanStage{ArticleIDs: []string{"bad"}}},
		{"invalid question status", service.PlanStage{Questions: []service.PlanQuestion{{ID: "q", Title: "问题", Status: "unknown"}}}},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if err := normalizePlanStageExtras(&tc.stage, "2026-12-21"); err == nil {
				t.Fatal("expected validation error")
			}
		})
	}
}

func TestPlanSaveDropsExpiredWeeklyGoalsBeforeValidation(t *testing.T) {
	raw := json.RawMessage(`{
		"title": "修改后的规划",
		"weeklyGoals": [
			{"id":"old","week":"2026-12-14","title":""},
			{"id":"current","week":"2026-12-21","title":" 本周 "},
			{"id":"next","week":"2026-12-28","title":"下周"}
		],
		"stages": [{
			"id":"go","title":"Go","goals":[],
			"weeklyGoals":[{"id":"legacy","week":"2026-12-14","title":""}]
		}]
	}`)
	boundary := time.Date(2026, time.December, 20, 16, 0, 0, 0, time.UTC)
	if _, err := validateSiteContentAt("plan", raw, boundary.Add(-time.Second)); err == nil {
		t.Fatal("expected the blank goal to fail validation while its week is still current")
	}
	value, err := validateSiteContentAt("plan", raw, boundary)
	if err != nil {
		t.Fatal(err)
	}
	var saved service.PlanContent
	if err := json.Unmarshal(value, &saved); err != nil {
		t.Fatal(err)
	}
	if saved.Title != "修改后的规划" || len(saved.WeeklyGoals) != 2 ||
		saved.WeeklyGoals[0].Title != "本周" || saved.WeeklyGoals[1].ID != "next" ||
		len(saved.Stages) != 1 || len(saved.Stages[0].WeeklyGoals) != 0 {
		t.Fatalf("unexpected saved plan: %#v", saved)
	}
}

func TestPlanRejectsInvalidTopLevelWeeklyGoal(t *testing.T) {
	_, err := validateSiteContent("plan", json.RawMessage(`{
		"title": "规划", "stages": [],
		"weeklyGoals": [{"id":"weekly","week":"2026-12-23","title":"目标"}]
	}`))
	if err == nil {
		t.Fatal("expected a non-Monday weekly goal to be rejected")
	}
}

func TestPlanValidatesSharedQuestions(t *testing.T) {
	value, err := validateSiteContent("plan", json.RawMessage(`{
		"title": "规划", "stages": [],
		"questions": [
			{"id":" q ","title":" 已解决的问题 ","status":"resolved","nextStep":" 复盘 ","answer":"    example()\n","category":"backend"},
			{"id":"legacy","title":"旧问题","status":"resolved","answer":" \n "}
		]
	}`))
	if err != nil {
		t.Fatal(err)
	}
	var plan service.PlanContent
	if err := json.Unmarshal(value, &plan); err != nil {
		t.Fatal(err)
	}
	if len(plan.Questions) != 2 || plan.Questions[0].ID != "q" || plan.Questions[0].Status != "resolved" ||
		plan.Questions[0].Title != "已解决的问题" || plan.Questions[0].NextStep != "复盘" ||
		plan.Questions[0].Answer != "    example()\n" || plan.Questions[0].Category != "backend" || plan.Questions[1].Answer != "" {
		t.Fatalf("normalized shared questions = %#v", plan.Questions)
	}
	_, err = validateSiteContent("plan", json.RawMessage(`{
		"title": "规划", "stages": [],
		"questions": [{"id":"q","title":"问题","status":"unknown"}]
	}`))
	if err == nil {
		t.Fatal("expected an invalid shared question status to be rejected")
	}
	_, err = validateSiteContent("plan", json.RawMessage(`{
		"title": "规划", "stages": [],
		"questions": [{"id":"q","title":"问题","status":"research","category":"other"}]
	}`))
	if err == nil {
		t.Fatal("expected an invalid question category to be rejected")
	}
}
