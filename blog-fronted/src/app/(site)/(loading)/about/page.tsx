import StructuredData from '@/components/StructuredData';
import { absoluteSiteUrl, blogMetadata, person } from '@/lib/seo';
import About from '@/views/about';

/** 关于页（RSC）：静态内容，metadata 替代原 useSeo */
export const metadata = blogMetadata('/about', '关于 · Fantasy', '全栈工程师 Fantasy 的技术栈、经历与工具');

export default function AboutPage() {
  return (
    <>
      <StructuredData data={{ '@type': 'ProfilePage', url: absoluteSiteUrl('/about'), mainEntity: person }} />
      <About />
    </>
  );
}
