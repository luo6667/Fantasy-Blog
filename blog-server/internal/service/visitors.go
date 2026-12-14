package service

import (
	"time"

	"gorm.io/gorm"

	"blog-server/internal/httpx"
)

var beijing = time.FixedZone("Asia/Shanghai", 8*60*60)

type VisitorDay struct {
	Date  string `json:"date"`
	Count *int64 `json:"count"` // 启用前为 null，启用后无访客为 0。
}

type VisitorStats struct {
	Online      int64        `json:"online"`
	Today       int64        `json:"today"`
	Yesterday   *int64       `json:"yesterday"`
	Total       int64        `json:"total"`
	StartedAt   string       `json:"startedAt"`
	GeneratedAt string       `json:"generatedAt"`
	Trend       []VisitorDay `json:"trend"`
}

// RecordVisit 同一浏览器多个标签页可能并发或乱序上报。
func RecordVisit(db *gorm.DB, id string, now time.Time) error {
	now = now.In(beijing).Truncate(time.Microsecond)
	return db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Exec(`INSERT INTO site_visitors (visitorId, firstVisitAt, lastActiveAt)
            VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE
            firstVisitAt = LEAST(firstVisitAt, ?), lastActiveAt = GREATEST(lastActiveAt, ?)`,
			id, now, now, now, now).Error; err != nil {
			return err
		}
		return tx.Exec(`INSERT INTO site_daily_visitors (visitDate, visitorId)
            VALUES (?, ?) ON DUPLICATE KEY UPDATE visitorId = ?`,
			now.Format(time.DateOnly), id, id).Error
	})
}

func GetVisitorStats(db *gorm.DB, days int, now time.Time) (VisitorStats, error) {
	now = now.In(beijing).Truncate(time.Microsecond)
	stats := VisitorStats{GeneratedAt: httpx.ISO(now)}
	start := now.AddDate(0, 0, 1-days)
	var enabledUnix int64
	var daily []struct {
		VisitDate time.Time `gorm:"column:visitDate"`
		Visitors  int64
	}

	// 同一快照中读取总人数与每日人数，复用迁移记录区分未启用的日期。
	err := db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Raw("SELECT UNIX_TIMESTAMP(appliedAt) FROM schema_migrations WHERE version = ?", "0008_site_visitors").Row().Scan(&enabledUnix); err != nil {
			return err
		}
		if err := tx.Table("site_visitors").Count(&stats.Total).Error; err != nil {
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
	enabled := time.Unix(enabledUnix, 0).In(beijing)
	stats.StartedAt = httpx.ISO(enabled)
	counts := make(map[string]int64, len(daily))
	for _, row := range daily {
		counts[row.VisitDate.Format(time.DateOnly)] = row.Visitors
	}
	for i := range days {
		date := start.AddDate(0, 0, i).Format(time.DateOnly)
		point := VisitorDay{Date: date}
		if date >= enabled.Format(time.DateOnly) {
			count := counts[date]
			point.Count = &count
		}
		stats.Trend = append(stats.Trend, point)
	}
	stats.Today = counts[now.Format(time.DateOnly)]
	stats.Yesterday = stats.Trend[days-2].Count
	return stats, nil
}
