import StructuredData from '@/components/StructuredData';
import { blogMetadata, website } from '@/lib/seo';
import Cover from '@/views/cover';

import NavigationFeedback from './(site)/NavigationFeedback';

export const metadata = blogMetadata('/', website.name, website.description);

export default function CoverPage() {
  return (
    <>
      <StructuredData data={website} />
      <NavigationFeedback>
        <Cover />
      </NavigationFeedback>
    </>
  );
}
