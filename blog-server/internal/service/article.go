package service

import (
	"blog-server/internal/searchpush"
	"encoding/json"
	"errors"
	"slices"
	"strings"

	"gorm.io/gorm"

	"blog-server/internal/httpx"
	"blog-server/internal/model"
)

// ArticleListQuery 是文章列表查询参数。Tag 为主标签名。
type ArticleListQuery struct {
	Page     int
	PageSize int
	Tag      string
	Search   string
	Title    string
}

// PrimaryTag 是文章所属的主标签。
type PrimaryTag struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

// ArticleListItem 是列表视图（不含正文）。
type ArticleListItem struct {
	ID             string     `json:"id"`
	Title          string     `json:"title"`
	Excerpt        string     `json:"excerpt"`
	PrimaryTag     PrimaryTag `json:"primaryTag"`
	SubTags        []string   `json:"subTags"`
	Cover          string     `json:"cover,omitempty"`
	Date           string     `json:"date"`
	ReadingMinutes int32      `json:"readingMinutes,omitempty"`
	CreatedAt      httpx.Time `json:"createdAt"`
	UpdatedAt      httpx.Time `json:"updatedAt"`
}

// ArticleDetail 是详情视图：列表字段 + 正文。
type ArticleDetail struct {
	ArticleListItem
	Content     string    `json:"content"`
	ContentHTML string    `json:"contentHtml"`
	TOC         []Heading `json:"toc"`
}

// ArticlePage 是分页结果。
type ArticlePage struct {
	List     []ArticleListItem `json:"list"`
	Total    int64             `json:"total"`
	Page     int               `json:"page"`
	PageSize int               `json:"pageSize"`
}

// articleRow 是列表/详情查询的联表结果。
type articleRow struct {
	model.Article
	TagName string `gorm:"column:tagName"`
}

const articleListColumns = "articles.id, articles.title, articles.excerpt, articles.cover, " +
	"articles.primaryTagId, articles.subTags, articles.readingMinutes, articles.createdAt, articles.updatedAt, tags.name AS tagName"

const articleDetailColumns = articleListColumns + ", articles.content, articles.contentHtml"

const homeArticleLimit = 3
const homeArticleColumns = "articles.id, articles.title, articles.cover, articles.primaryTagId, articles.createdAt, tags.name AS tagName"

type HomeArticle struct {
	ID         string     `json:"id"`
	Title      string     `json:"title"`
	Date       string     `json:"date"`
	PrimaryTag PrimaryTag `json:"primaryTag"`
	Cover      string     `json:"cover,omitempty"`
}

// HomeArticles keeps the configured order and fills vacancies with the latest articles.
func HomeArticles(db *gorm.DB) ([]HomeArticle, error) {
	var config model.SiteContent
	err := db.Select("value").Where("`key` = ?", "homeFeaturedArticles").Take(&config).Error
	if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, err
	}
	var configured []any
	if json.Unmarshal(config.Value, &configured) != nil {
		configured = nil
	}
	ids := make([]string, 0, homeArticleLimit)
	for _, value := range configured {
		id, ok := value.(string)
		if ok && !slices.Contains(ids, id) {
			ids = append(ids, id)
			if len(ids) == homeArticleLimit {
				break
			}
		}
	}

	toHomeArticle := func(row articleRow) HomeArticle {
		return HomeArticle{
			ID: row.ID, Title: row.Title, Date: httpx.Date(row.CreatedAt), Cover: row.Cover,
			PrimaryTag: PrimaryTag{ID: row.PrimaryTagID, Name: row.TagName},
		}
	}
	articles := make([]HomeArticle, 0, homeArticleLimit)
	if len(ids) > 0 {
		var selected []articleRow
		if err := baseArticleQuery(db).Select(homeArticleColumns).Where("articles.id IN ?", ids).Scan(&selected).Error; err != nil {
			return nil, err
		}
		for _, id := range ids {
			for _, row := range selected {
				if row.ID == id {
					articles = append(articles, toHomeArticle(row))
					break
				}
			}
		}
	}
	if remaining := homeArticleLimit - len(articles); remaining > 0 {
		query := baseArticleQuery(db).Select(homeArticleColumns)
		if len(ids) > 0 {
			query = query.Where("articles.id NOT IN ?", ids)
		}
		var latest []articleRow
		if err := query.Order("articles.createdAt DESC, articles.id ASC").Limit(remaining).Scan(&latest).Error; err != nil {
			return nil, err
		}
		for _, row := range latest {
			articles = append(articles, toHomeArticle(row))
		}
	}
	return articles, nil
}

func toListItem(a *articleRow) ArticleListItem {
	subs := []string(a.SubTags)
	if subs == nil {
		subs = []string{}
	}
	return ArticleListItem{
		ID:             a.ID,
		Title:          a.Title,
		Excerpt:        a.Excerpt,
		PrimaryTag:     PrimaryTag{ID: a.PrimaryTagID, Name: a.TagName},
		SubTags:        subs,
		Cover:          a.Cover,
		Date:           httpx.Date(a.CreatedAt),
		ReadingMinutes: a.ReadingMinutes,
		CreatedAt:      httpx.Time(a.CreatedAt),
		UpdatedAt:      httpx.Time(a.UpdatedAt),
	}
}

func toDetail(a *articleRow) ArticleDetail {
	contentHTML, toc := BuildTableOfContents(a.ContentHTML)
	return ArticleDetail{
		ArticleListItem: toListItem(a),
		Content:         a.Content,
		ContentHTML:     contentHTML,
		TOC:             toc,
	}
}

func baseArticleQuery(db *gorm.DB) *gorm.DB {
	return db.Table("articles").Joins("JOIN tags ON tags.id = articles.primaryTagId")
}

// ListArticles 按主标签筛选，并在标题、摘要和正文中匹配所有搜索词。
func ListArticles(db *gorm.DB, q ArticleListQuery) (*ArticlePage, error) {
	base := baseArticleQuery(db)
	if q.Tag != "" {
		base = base.Where("tags.name = ?", q.Tag)
	}
	for _, term := range strings.Fields(q.Search) {
		kw := "%" + EscapeLike(term) + "%"
		base = base.Where("(articles.title LIKE ? OR articles.excerpt LIKE ? OR articles.content LIKE ?)", kw, kw, kw)
	}
	if q.Title != "" {
		base = base.Where("articles.title LIKE ?", "%"+EscapeLike(q.Title)+"%")
	}

	var total int64
	if err := base.Count(&total).Error; err != nil {
		return nil, err
	}

	var rows []articleRow
	err := base.Select(articleListColumns).
		Order("articles.createdAt DESC, articles.id ASC").
		Offset((q.Page - 1) * q.PageSize).
		Limit(q.PageSize).
		Scan(&rows).Error
	if err != nil {
		return nil, err
	}

	list := make([]ArticleListItem, 0, len(rows))
	for i := range rows {
		list = append(list, toListItem(&rows[i]))
	}
	return &ArticlePage{List: list, Total: total, Page: q.Page, PageSize: q.PageSize}, nil
}

// GetArticle 返回文章详情。
func GetArticle(db *gorm.DB, id string) (*ArticleDetail, error) {
	var row articleRow
	err := baseArticleQuery(db).Select(articleDetailColumns).Where("articles.id = ?", id).Limit(1).Scan(&row).Error
	if err != nil {
		return nil, err
	}
	if row.ID == "" {
		return nil, httpx.NotFound("Article not found")
	}
	detail := toDetail(&row)
	return &detail, nil
}

// CreateArticleInput 是已校验的创建入参。
type CreateArticleInput struct {
	Title          string
	Excerpt        string
	Content        string
	Cover          string
	PrimaryTagID   string
	SubTags        []string
	ReadingMinutes int32
}

// UpdateArticleInput 是部分更新入参；nil 表示该字段不更新。
type UpdateArticleInput struct {
	Title          *string
	Excerpt        *string
	Content        *string
	Cover          *string
	PrimaryTagID   *string
	SubTags        *[]string
	ReadingMinutes *int32
}

// CreateArticle 编译并消毒 Markdown、校验主标签后落库。
func CreateArticle(db *gorm.DB, in CreateArticleInput, platforms ...string) (*ArticleDetail, error) {
	if _, err := FindPrimaryTag(db, in.PrimaryTagID); err != nil {
		return nil, err
	}
	html, err := RenderMarkdown(in.Content)
	if err != nil {
		return nil, err
	}
	doc := model.Article{
		ID:             NewID(),
		Title:          in.Title,
		Excerpt:        in.Excerpt,
		Content:        in.Content,
		ContentHTML:    html,
		PrimaryTagID:   in.PrimaryTagID,
		SubTags:        NormalizeSubTags(in.SubTags),
		Cover:          in.Cover,
		ReadingMinutes: in.ReadingMinutes,
	}
	if err := db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&doc).Error; err != nil {
			return err
		}
		return searchpush.Enqueue(tx, platforms, doc.ID, false)
	}); err != nil {
		if isMySQLErr(err, 1452) {
			return nil, httpx.BadRequest("请选择有效的主标签")
		}
		return nil, err
	}
	revalidateArticle(doc.ID)
	return GetArticle(db, doc.ID)
}

// UpdateArticle 局部更新文章；正文变更时重新编译，主标签变更时校验存在性。
func UpdateArticle(db *gorm.DB, id string, in UpdateArticleInput, platforms ...string) (*ArticleDetail, error) {
	var doc model.Article
	if err := db.Where("id = ?", id).Take(&doc).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, httpx.NotFound("Article not found")
		}
		return nil, err
	}

	updates := map[string]any{}
	if in.Title != nil && *in.Title != doc.Title {
		updates["title"] = *in.Title
	}
	if in.Excerpt != nil && *in.Excerpt != doc.Excerpt {
		updates["excerpt"] = *in.Excerpt
	}
	if in.Cover != nil && *in.Cover != doc.Cover {
		updates["cover"] = *in.Cover
	}
	if in.ReadingMinutes != nil && *in.ReadingMinutes != doc.ReadingMinutes {
		updates["readingMinutes"] = *in.ReadingMinutes
	}
	if in.Content != nil && *in.Content != doc.Content {
		html, err := RenderMarkdown(*in.Content)
		if err != nil {
			return nil, err
		}
		updates["content"] = *in.Content
		updates["contentHtml"] = html
	}
	if in.PrimaryTagID != nil && *in.PrimaryTagID != doc.PrimaryTagID {
		if _, err := FindPrimaryTag(db, *in.PrimaryTagID); err != nil {
			return nil, err
		}
		updates["primaryTagId"] = *in.PrimaryTagID
	}
	if in.SubTags != nil {
		if tags := model.StringList(NormalizeSubTags(*in.SubTags)); !slices.Equal(tags, doc.SubTags) {
			updates["subTags"] = tags
		}
	}

	if len(updates) > 0 {
		if err := db.Transaction(func(tx *gorm.DB) error {
			result := tx.Model(&model.Article{}).Where("id = ?", doc.ID).Updates(updates)
			if result.Error != nil || result.RowsAffected == 0 {
				return result.Error
			}
			return searchpush.Enqueue(tx, platforms, doc.ID, false)
		}); err != nil {
			if isMySQLErr(err, 1452) {
				return nil, httpx.BadRequest("请选择有效的主标签")
			}
			return nil, err
		}
		revalidateArticle(id)
	}
	return GetArticle(db, id)
}

// DeleteArticle 删除文章。
func DeleteArticle(db *gorm.DB, id string, platforms ...string) (map[string]string, error) {
	var doc model.Article
	if err := db.Select("id").Where("id = ?", id).Take(&doc).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, httpx.NotFound("Article not found")
		}
		return nil, err
	}
	if err := db.Transaction(func(tx *gorm.DB) error {
		result := tx.Where("id = ?", doc.ID).Delete(&model.Article{})
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected == 0 {
			return httpx.NotFound("Article not found")
		}
		return searchpush.Enqueue(tx, platforms, doc.ID, true)
	}); err != nil {
		return nil, err
	}
	revalidateArticle(id)
	return map[string]string{"id": id}, nil
}

func revalidateArticle(id string) {
	triggerRevalidate([]string{"/blog/" + id, "/blog", "/home", "/sitemap.xml"})
}
