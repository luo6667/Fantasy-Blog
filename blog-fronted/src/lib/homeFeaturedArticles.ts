import type { ArticleListItem } from '@/types/api';

export const HOME_FEATURED_ARTICLES = 'homeFeaturedArticles';
export const MAX_HOME_ARTICLES = 3;

export type HomeArticle = Pick<ArticleListItem, 'id' | 'title' | 'date' | 'primaryTag' | 'cover'>;

export function readFeaturedArticleIds(value: unknown) {
  if (!Array.isArray(value)) return [];
  const ids = value.filter((id): id is string => typeof id === 'string');
  return [...new Set(ids)].slice(0, MAX_HOME_ARTICLES);
}
