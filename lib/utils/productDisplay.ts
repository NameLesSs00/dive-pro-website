import { getApiAssetUrl } from '@/lib/config/api';
import { Product, ProductColorImage } from '@/lib/models/product';

export const fallbackProductImage = '/products/Dumm/iamge1.png';

export function sortProductImages(images: ProductColorImage[] = []) {
  return images
    .map((image, index) => ({ image, index }))
    .sort((first, second) => {
      const firstOrder = Number.isFinite(Number(first.image.displayOrder))
        ? Number(first.image.displayOrder)
        : Number.MAX_SAFE_INTEGER;
      const secondOrder = Number.isFinite(Number(second.image.displayOrder))
        ? Number(second.image.displayOrder)
        : Number.MAX_SAFE_INTEGER;
      return firstOrder - secondOrder || first.index - second.index;
    })
    .map(({ image }) => image);
}

export function getProductImage(product: Product | null | undefined) {
  const firstColorWithImages = product?.colors?.find((color) => color.images?.length);
  const firstImage = firstColorWithImages ? sortProductImages(firstColorWithImages.images)[0] : undefined;
  return getApiAssetUrl(firstImage?.imageUrl) || fallbackProductImage;
}

export function normalizeCatalogName(name: string | null | undefined) {
  return (name ?? '').replace(/[\s-]+/g, '').toLowerCase();
}

export function isWetSuitName(name: string | null | undefined) {
  const normalizedName = normalizeCatalogName(name);
  return normalizedName === 'wetsuit' || normalizedName === 'wetsuits';
}

export function isDiveWearName(name: string | null | undefined) {
  return normalizeCatalogName(name) === 'divewear';
}

export function isWetSuitProduct(
  categoryName: string | null | undefined,
  subCategoryName: string | null | undefined
) {
  if (!isWetSuitName(subCategoryName)) return false;
  if (!categoryName) return true;
  return isDiveWearName(categoryName) || isWetSuitName(categoryName);
}

export function getProductSubtitle(product: Product) {
  const visibleType = product.type && product.type !== 'None' ? product.type : '';
  return product.subCategoryName || product.categoryName || visibleType || 'Dive Pro gear';
}

export function slugifyProductName(name: string) {
  const slug = name
    .toLowerCase()
    .trim()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return slug || 'product';
}

export function getProductPath(product: Pick<Product, 'id' | 'name'>) {
  return `/products/${product.id}-${slugifyProductName(product.name)}`;
}

export function getProductIdFromParam(value: string) {
  const [idPart] = value.split('-');
  const productId = Number(idPart);

  return Number.isFinite(productId) && productId > 0 ? productId : null;
}
