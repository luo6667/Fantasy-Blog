package service

import (
	"time"

	"gorm.io/gorm"

	"blog-server/internal/httpx"
)

var beijing = time.FixedZone("Asia/Shanghai", 8*60*60)

const AllVisitorDays = 0

type VisitorDay struct {
	Date  string `json:"date"`
	Count *int64 `json:"count"` // 启用前为 null，启用后无访客为 0。
}

type VisitorStats struct {
	Online      int64        `json:"online"`
	Today       int64        `json:"today"`
	Yesterday   *int64       `json:"yesterday"`
	Total       int64        `json:"total"`
	PageViews   int64        `json:"pageViews"`
	StartedAt   string       `json:"startedAt"`
	GeneratedAt string       `json:"generatedAt"`
	Trend       []VisitorDay `json:"trend"`
}

// RecordVisit 同一浏览器多个标签页可能并发或乱序上报。
func RecordVisit(db *gorm.DB, id string, now time.Time, pageView bool) error {
	now = now.In(beijing).Truncate(time.Microsecond)
	return db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Exec(`INSERT INTO site_visitors (visitorId, firstVisitAt, lastActiveAt)
            VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE
            firstVisitAt = LEAST(firstVisitAt, ?), lastActiveAt = GREATEST(lastActiveAt, ?)`,
			id, now, now, now, now).Error; err != nil {
			return err
		}
		if err := tx.Exec(`INSERT INTO site_daily_visitors (visitDate, visitorId)
            VALUES (?, ?) ON DUPLICATE KEY UPDATE visitorId = ?`,
			now.Format(time.DateOnly), id, id).Error; err != nil {
			return err
		}
		if pageView {
			return tx.Exec("UPDATE site_page_views SET total = total + 1 WHERE id = 1").Error
		}
		return nil
	})
}

func GetVisitorStats(db *gorm.DB, days int, now time.Time) (VisitorStats, error) {
	now = now.In(beijing).Truncate(time.Microsecond)
	stats := VisitorStats{GeneratedAt: httpx.ISO(now)}
	today := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, beijing)
	start := today.AddDate(0, 0, 1-days)
	var enabledDay time.Time
	var daily []struct {
		VisitDate time.Time `gorm:"column:visitDate"`
		Visitors  int64
	}

	// 同一快照中读取总人数与每日人数，复用迁移记录区分未启用的日期。
	err := db.Transaction(func(tx *gorm.DB) error {
		var enabledUnix int64
		if err := tx.Raw("SELECT UNIX_TIMESTAMP(appliedAt) FROM schema_migrations WHERE version = ?", "0008_site_visitors").Row().Scan(&enabledUnix); err != nil {
			return err
		}
		enabled := time.Unix(enabledUnix, 0).In(beijing)
		stats.StartedAt = httpx.ISO(enabled)
		enabledDay = time.Date(enabled.Year(), enabled.Month(), enabled.Day(), 0, 0, 0, 0, beijing)
		if days == AllVisitorDays {
			start = enabledDay
		} else {
			if err := tx.Table("site_daily_visitors").Count(&stats.Total).Error; err != nil {
				return err
			}
		}
		if err := tx.Raw("SELECT total FROM site_page_views WHERE id = 1").Row().Scan(&stats.PageViews); err != nil {
			return err
		}
		if err := tx.Table("site_visitors").Where("lastActiveAt > ?", now.Add(-90*time.Second)).Count(&stats.Online).Error; err != nil {
			return err
		}
		return tx.Table("site_daily_visitors").Select("visitDate, COUNT(*) AS visitors").
			Where("visitDate BETWEEN ? AND ?", start.Format(time.DateOnly), now.Format(time.DateOnly)).
			Group("visitDate").Scan(&daily).Error
	})
	if err != nil {
		return VisitorStats{}, err
	}
	counts := make(map[string]int64, len(daily))
	for _, row := range daily {
		counts[row.VisitDate.Format(time.DateOnly)] = row.Visitors
		if days == AllVisitorDays {
			stats.Total += row.Visitors
		}
	}
	stats.Trend = make([]VisitorDay, 0)
	for day := start; !day.After(today); day = day.AddDate(0, 0, 1) {
		point := VisitorDay{Date: day.Format(time.DateOnly)}
		if !day.Before(enabledDay) {
			count := counts[point.Date]
			point.Count = &count
		}
		stats.Trend = append(stats.Trend, point)
	}
	stats.Today = counts[today.Format(time.DateOnly)]
	yesterday := today.AddDate(0, 0, -1)
	if !yesterday.Before(enabledDay) {
		count := counts[yesterday.Format(time.DateOnly)]
		stats.Yesterday = &count
	}
	return stats, nil
}
