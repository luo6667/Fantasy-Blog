import { notFound, permanentRedirect } from 'next/navigation';

import Listing, { listingMetadata } from '../../Listing';

type Props = { params: Promise<{ number: string }> };

export const revalidate = 300;

export function generateStaticParams() {
  return [];
}

async function pageNumber({ params }: Props) {
  const { number } = await params;
  if (number === '1') permanentRedirect('/blog');
  if (!/^[1-9]\d*$/.test(number) || Number(number) > 2 ** 30) notFound();
  return Number(number);
}

export async function generateMetadata(props: Props) {
  return listingMetadata(await pageNumber(props));
}

export default async function BlogPage(props: Props) {
  return <Listing page={await pageNumber(props)} />;
}
