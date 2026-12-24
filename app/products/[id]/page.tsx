import { notFound } from 'next/navigation';
import ProductDetailClient from '@/app/products/[id]/ProductDetailClient';
import { getProductIdFromParam } from '@/lib/utils/productDisplay';

export default async function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  const productId = getProductIdFromParam(resolvedParams.id);

  if (!productId) notFound();

  return <ProductDetailClient params={Promise.resolve({ id: String(productId) })} />;
}
