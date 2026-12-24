export const BLOG_PAGE_SIZE = 6;

export function blogPath(page: number) {
  return page === 1 ? '/blog' : '/blog/page/' + String(page);
}
