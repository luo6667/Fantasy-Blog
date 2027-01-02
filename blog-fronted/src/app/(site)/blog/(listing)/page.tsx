import Listing, { listingMetadata } from '../Listing';

export const metadata = listingMetadata(1);
export const revalidate = 300;

export default function BlogPage() {
  return <Listing page={1} />;
}
