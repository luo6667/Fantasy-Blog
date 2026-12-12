package searchpush

import (
	"context"
	"log/slog"
	"net/http"
	"time"

	"blog-server/internal/config"
	"gorm.io/gorm"
)

// Enqueue runs in the article transaction. The revision guards against a late
// response overwriting a newer change to the same article.
func Enqueue(tx *gorm.DB, platforms []string, id string, deleted bool) error {
	for _, p := range platforms {
		if p == baidu && deleted {
			if err := tx.Exec("DELETE FROM search_jobs WHERE platform=? AND article_id=?", p, id).Error; err != nil {
				return err
			}
			continue
		}
		if err := tx.Exec(`INSERT INTO search_jobs(platform,article_id,next_at) VALUES(?,?,?)
   ON DUPLICATE KEY UPDATE revision=revision+1, status='pending', attempts=0, result='', next_at=?`,
			p, id, time.Now().Unix(), time.Now().Unix()).Error; err != nil {
			return err
		}
	}
	return nil
}

type progress struct {
	LastID    string
	Completed bool
	ResumeAt  int64
}
type job struct {
	ArticleID string
	Revision  int64
	Attempts  int
}

func backfill(db *gorm.DB, platform string) error {
	return db.Transaction(func(tx *gorm.DB) error {
		var state progress
		if err := tx.Raw("SELECT * FROM search_progress WHERE platform=? FOR UPDATE", platform).Scan(&state).Error; err != nil {
			return err
		}
		if state.Completed {
			return nil
		}
		var ids []string
		if err := tx.Raw("SELECT id FROM articles WHERE id>? ORDER BY id LIMIT 50 LOCK IN SHARE MODE", state.LastID).Scan(&ids).Error; err != nil {
			return err
		}
		for _, id := range ids {
			if err := tx.Exec("INSERT INTO search_jobs(platform,article_id) VALUES(?,?) ON DUPLICATE KEY UPDATE revision=revision", platform, id).Error; err != nil {
				return err
			}
			state.LastID = id
		}
		return tx.Exec("UPDATE search_progress SET last_id=?,completed=? WHERE platform=?", state.LastID, len(ids) < 50, platform).Error
	})
}

// ProcessNext attempts at most one delivery per platform per tick.
func ProcessNext(ctx context.Context, db *gorm.DB, platform, key string, client *http.Client) error {
	db = db.WithContext(ctx)
	var state progress
	if err := db.Raw("SELECT * FROM search_progress WHERE platform=?", platform).Scan(&state).Error; err != nil {
		return err
	}
	if state.ResumeAt > time.Now().Unix() {
		return nil
	}
	if !state.Completed {
		if err := db.Exec("INSERT IGNORE INTO search_progress(platform) VALUES(?)", platform).Error; err != nil {
			return err
		}
		if err := backfill(db, platform); err != nil {
			return err
		}
	}
	var j job
	now := time.Now().Unix()
	if err := db.Raw(`SELECT article_id,revision,attempts FROM search_jobs
  WHERE platform=? AND status='pending' AND next_at<=? ORDER BY next_at,article_id LIMIT 1`, platform, now).Scan(&j).Error; err != nil {
		return err
	}
	if j.ArticleID == "" {
		return nil
	}
	// A crashed process releases its claim after 30 seconds.
	const match = " WHERE platform=? AND article_id=? AND revision=?"
	claim := db.Exec("UPDATE search_jobs SET next_at=?"+match+" AND status='pending' AND next_at<=?", now+30, platform, j.ArticleID, j.Revision, now)
	if claim.Error != nil || claim.RowsAffected == 0 {
		return claim.Error
	}
	if platform == baidu {
		var count int64
		if err := db.Table("articles").Where("id=?", j.ArticleID).Count(&count).Error; err != nil {
			return err
		}
		if count == 0 {
			return db.Exec("DELETE FROM search_jobs"+match, platform, j.ArticleID, j.Revision).Error
		}
	}
	out := submit(ctx, client, platform, key, j.ArticleID)
	next := out.pause
	if out.pause == 0 && out.status == "pending" {
		if j.Attempts >= 4 {
			out.status = "failed"
		} else {
			next = time.Now().Unix() + (15 << j.Attempts)
		}
	}
	if out.pause > 0 && out.status == "pending" && out.reason != "daily quota" && j.Attempts >= 4 {
		out.status = "failed"
	}
	fields := []any{"platform", platform, "article", j.ArticleID, "status", out.status, "result", out.reason, "attempt", j.Attempts + 1}
	if out.remain != nil {
		fields = append(fields, "remaining", *out.remain)
	}
	slog.Info("search push", fields...)
	return db.Transaction(func(tx *gorm.DB) error {
		if out.pause > 0 {
			if err := tx.Exec("UPDATE search_progress SET resume_at=? WHERE platform=?", out.pause, platform).Error; err != nil {
				return err
			}
		}
		return tx.Exec("UPDATE search_jobs SET status=?,result=?,attempts=attempts+1,next_at=?"+match, out.status, out.reason, next, platform, j.ArticleID, j.Revision).Error
	})
}

func Start(ctx context.Context, db *gorm.DB, cfg *config.Config) {
	client := &http.Client{Timeout: 8 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	for platform, key := range map[string]string{baidu: cfg.BaiduPushToken, indexNow: cfg.IndexNowKey} {
		if key == "" {
			slog.Info("search push disabled: credential missing", "platform", platform)
			continue
		}
		go func() {
			ticker := time.NewTicker(5 * time.Second)
			defer ticker.Stop()
			for {
				select {
				case <-ctx.Done():
					return
				case <-ticker.C:
					if err := ProcessNext(ctx, db, platform, key, client); err != nil && ctx.Err() == nil {
						slog.Warn("search queue unavailable", "platform", platform, "error", err)
					}
				}
			}
		}()
	}
}
