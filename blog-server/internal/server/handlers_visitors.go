package server

import (
	"regexp"
	"time"

	"github.com/gin-gonic/gin"

	"blog-server/internal/httpx"
	"blog-server/internal/service"
)

var visitorIDPattern = regexp.MustCompile("^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$")
var crawlerAgent = regexp.MustCompile("(?i)bot|spider|crawler|slurp|lighthouse|facebookexternalhit|bingpreview")

func (a *App) visitorHeartbeat(c *gin.Context) error {
	var body struct {
		VisitorID string `json:"visitorId"`
	}
	if err := httpx.DecodeJSON(c, &body); err != nil {
		return err
	}
	if !visitorIDPattern.MatchString(body.VisitorID) {
		return httpx.BadRequest("访客标识无效")
	}
	if !crawlerAgent.MatchString(c.Request.UserAgent()) && a.Auth.OptionalAdminFrom(c) == nil {
		if err := service.RecordVisit(a.DB.WithContext(c.Request.Context()), body.VisitorID, time.Now()); err != nil {
			return err
		}
	}
	httpx.Success(c, nil)
	return nil
}

func (a *App) visitorStats(c *gin.Context) error {
	days := 7
	switch c.DefaultQuery("days", "7") {
	case "7":
	case "30":
		days = 30
	default:
		return httpx.BadRequest("统计天数仅支持 7 或 30")
	}
	stats, err := service.GetVisitorStats(a.DB.WithContext(c.Request.Context()), days, time.Now())
	if err != nil {
		return err
	}
	c.Header("Cache-Control", "private, no-store")
	httpx.Success(c, stats)
	return nil
}
