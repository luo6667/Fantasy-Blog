import Listing, { listingMetadata } from '../Listing';

export const dynamic = 'force-dynamic';
export const metadata = listingMetadata(1);

export default function BlogPage() {
  return <Listing page={1} />;
}
