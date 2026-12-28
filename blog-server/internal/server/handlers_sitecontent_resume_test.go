package server

import (
	"encoding/json"
	"testing"
)

func TestResumeProjectPresentationRoundTrip(t *testing.T) {
	raw := json.RawMessage(`[
		{"title":"项目","meta":"Go","desc":["亮点"],"summary":" 简介 ","cover":" /uploads/project.webp?optimized=1&w=320&h=200 "},
		{"title":"旧项目","meta":"Go","desc":["亮点"]},
		{"title":"清空封面和简介","meta":"Go","desc":["亮点"],"summary":"","cover":""}
	]`)
	normalized, err := validateSiteContent("resumeProjects", raw)
	if err != nil {
		t.Fatal(err)
	}
	var projects []resumeProjectItem
	if err := json.Unmarshal(normalized, &projects); err != nil {
		t.Fatal(err)
	}
	configured, legacy, cleared := projects[0], projects[1], projects[2]
	if configured.Summary == nil || *configured.Summary != "简介" ||
		configured.Cover == nil || *configured.Cover != "/uploads/project.webp?optimized=1&w=320&h=200" {
		t.Fatalf("configured fields were not preserved: %s", normalized)
	}
	if legacy.Summary != nil || legacy.Cover != nil {
		t.Fatalf("missing fields were added to legacy project: %s", normalized)
	}
	if cleared.Summary == nil || *cleared.Summary != "" || cleared.Cover == nil || *cleared.Cover != "" {
		t.Fatalf("explicitly cleared fields were not preserved: %s", normalized)
	}
}

func TestResumeProjectRejectsNonWebPCover(t *testing.T) {
	raw := json.RawMessage(`[{"title":"项目","meta":"Go","desc":["亮点"],"cover":"/uploads/project.png"}]`)
	if _, err := validateSiteContent("resumeProjects", raw); err == nil {
		t.Fatal("expected a validation error for PNG cover URL")
	}
}
