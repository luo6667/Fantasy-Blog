import { useEffect, useState } from 'react';
import rehypeSanitize from 'rehype-sanitize';
import rehypeStringify from 'rehype-stringify';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import { unified } from 'unified';

import MdxContent from './MdxContent';

/** 在客户端按需解析并消毒 Markdown，供编辑器预览及问题答案使用。 */
export default function MarkdownPreview({ mdx }: { mdx: string }) {
  const [html, setHtml] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setError('');
    unified()
      .use(remarkParse)
      .use(remarkGfm)
      .use(remarkRehype)
      .use(rehypeSanitize)
      .use(rehypeStringify)
      .process(mdx)
      .then((file) => {
        if (!cancelled) setHtml(String(file));
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
  }, [mdx]);

  if (error) {
    return <p className="text-sm text-red-500">正文渲染失败：{error}</p>;
  }
  return <MdxContent html={html} />;
}
