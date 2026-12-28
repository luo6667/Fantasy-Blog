package service

import (
	"bytes"
	"encoding/json"
	"testing"
	"time"
)

func TestNormalizePlanWeeksMigratesAndExpiresGoals(t *testing.T) {
	value := json.RawMessage(`{
		"title": "规划", "summary": "",
		"weeklyGoals": [
			{"id":"expired-done","week":"2026-12-14","title":"已完成旧目标","done":true},
			{"id":"current","week":"2026-12-21","title":"本周目标","done":true},
			{"id":"next","week":"2026-12-28","title":"下周目标"}
		],
		"stages": [{
			"id":"go","order":1,"title":"Go","summary":"","current":true,
			"goals":[{"id":"goal","title":"学习 Go","desc":"","status":"active"}],
			"articleIds":["0123456789abcdef01234567"],
			"questions":[{"id":"q","title":"问题","status":"active","nextStep":""}],
			"weeklyGoals":[
				{"id":"expired-open","week":"2026-12-14","title":"未完成旧目标"},
				{"id":"next","week":"2026-12-28","title":"阶段中的下周目标"}
			]
		}]
	}`)
	boundary := time.Date(2026, time.December, 27, 16, 0, 0, 0, time.UTC)
	before, migrated, err := normalizePlanContent(value, boundary.Add(-time.Second), false)
	if err != nil || !migrated {
		t.Fatalf("startup cleanup: changed=%v err=%v", migrated, err)
	}
	after, expired, err := normalizePlanContent(before, boundary, false)
	if err != nil || !expired {
		t.Fatalf("Monday cleanup: changed=%v err=%v", expired, err)
	}
	var plan PlanContent
	if err := json.Unmarshal(after, &plan); err != nil {
		t.Fatal(err)
	}
	if len(plan.WeeklyGoals) != 2 || plan.WeeklyGoals[0].ID != "next" ||
		plan.WeeklyGoals[1].Title != "阶段中的下周目标" || plan.WeeklyGoals[1].ID == "next" {
		t.Fatalf("weekly goals after cleanup = %#v", plan.WeeklyGoals)
	}
	stage := plan.Stages[0]
	if len(stage.WeeklyGoals) != 0 || !stage.Current || len(stage.Goals) != 1 || len(stage.ArticleIDs) != 1 || len(stage.Questions) != 0 {
		t.Fatalf("stage after cleanup = %#v", stage)
	}
	if len(plan.Questions) != 1 || plan.Questions[0].ID != "q" {
		t.Fatalf("shared questions after cleanup = %#v", plan.Questions)
	}
	again, changed, err := normalizePlanContent(after, boundary, false)
	if err != nil || changed || !bytes.Equal(again, after) {
		t.Fatalf("cleanup should be idempotent: changed=%v err=%v", changed, err)
	}
}

func TestNormalizePlanWeeksPreservesOlderPlanFormat(t *testing.T) {
	legacy := json.RawMessage(`[{"title":"旧规划"}]`)
	result, changed, err := normalizePlanContent(legacy, time.Now(), false)
	if err != nil || changed || !bytes.Equal(result, legacy) {
		t.Fatalf("legacy plan was modified: %s, changed=%v err=%v", result, changed, err)
	}
}

func TestNormalizePlanContentSharesQuestionsAcrossStages(t *testing.T) {
	value := json.RawMessage(`{
		"title": "规划",
		"questions": [{"id":"q","title":"共享记录","status":"research","nextStep":"测试"}],
		"stages": [
			{"id":"one","questions":[{"id":"q","title":"旧的未解决问题","status":"active","nextStep":"排查"}]},
			{"id":"two","questions":[{"id":"q","title":"旧的已解决问题","status":"resolved","nextStep":"复盘"}]}
		]
	}`)
	now := time.Date(2026, time.December, 30, 0, 0, 0, 0, time.UTC)
	result, changed, err := normalizePlanContent(value, now, false)
	if err != nil || !changed {
		t.Fatalf("merge plan questions: changed=%v err=%v", changed, err)
	}
	var plan PlanContent
	if err := json.Unmarshal(result, &plan); err != nil {
		t.Fatal(err)
	}
	if len(plan.Questions) != 3 || len(plan.Stages[0].Questions) != 0 || len(plan.Stages[1].Questions) != 0 ||
		plan.Questions[0].ID != "q" || plan.Questions[1].ID == "q" || plan.Questions[2].ID == plan.Questions[1].ID ||
		plan.Questions[1].Status != "active" || plan.Questions[2].Status != "resolved" || plan.Questions[2].NextStep != "复盘" {
		t.Fatalf("normalized plan = %#v", plan)
	}
	projected, err := PublicPlanForWeek(result, now.AddDate(0, 0, 7))
	if err != nil || !bytes.Equal(projected, result) {
		t.Fatalf("questions should survive rollover: result=%s err=%v", projected, err)
	}
}

func TestPublicPlanOnlyPublishesResolvedAnswers(t *testing.T) {
	value := json.RawMessage(`{
		"title": "规划",
		"questions": [
			{"id":"active","title":"问题一","status":"active","answer":"draft-active"},
			{"id":"resolved","title":"问题二","status":"resolved","answer":"**已验证**"},
			{"id":"old","title":"旧问题","status":"resolved"}
		],
		"stages": [{"id":"legacy","questions":[
			{"id":"research","title":"问题三","status":"research","answer":"draft-legacy"}
		]}]
	}`)
	now := time.Date(2026, time.December, 30, 0, 0, 0, 0, time.UTC)
	private, _, err := normalizePlanContent(value, now, false)
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Contains(private, []byte("draft-active")) || !bytes.Contains(private, []byte("draft-legacy")) {
		t.Fatalf("admin answers were removed: %s", private)
	}
	public, err := PublicPlanForWeek(value, now)
	if err != nil {
		t.Fatal(err)
	}
	var plan PlanContent
	if err := json.Unmarshal(public, &plan); err != nil {
		t.Fatal(err)
	}
	if len(plan.Questions) != 4 || plan.Questions[0].Answer != "" || plan.Questions[1].Answer != "**已验证**" ||
		plan.Questions[2].Answer != "" || plan.Questions[3].Answer != "" ||
		bytes.Contains(public, []byte("draft-")) {
		t.Fatalf("unexpected public answer projection: %s", public)
	}
}
