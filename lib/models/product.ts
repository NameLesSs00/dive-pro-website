export type ProductType = 'Shorty' | 'Full' | 'None';

export const WETSUIT_TYPES: Array<'Shorty' | 'Full'> = ['Shorty', 'Full'];

export interface ProductSectionItem {
  productSectionId: number;
  key: string;
  value: string;
}

export interface ProductSection {
  id: number;
  name: string;
  items: ProductSectionItem[];
}

export interface ProductColor {
  id: number;
  productId: number;
  colorName: string;
  hexCode: string;
  images: ProductColorImage[];
}

export interface ProductColorImage {
  id: number;
  imageUrl: string;
  displayOrder: number;
}

export interface CreateProductColorRequest {
  productId: number;
  colorName: string;
  hexCode?: string;
  images: File[];
}

export interface UpdateProductColorRequest {
  colorName: string;
  hexCode?: string;
}

export interface AddProductColorImagesRequest {
  images: File[];
}

export interface ReorderProductColorImagesRequest {
  imageOrders: Array<{
    imageId: number;
    displayOrder: number;
  }>;
}

export interface CreateProductColorBulkItemRequest {
  colorName: string;
  hexCode: string;
}

export interface CreateProductColorBulkRequest {
  productId: number;
  colors: CreateProductColorBulkItemRequest[];
}

export interface ProductSize {
  sizeId: number;
  name: string;
}

export interface ProductLookup {
  id: number;
  value: string;
}

export interface Product {
  id: number;
  name: string;
  description: string;
  categoryId: number;
  categoryName: string;
  subCategoryId: number;
  subCategoryName: string;
  materialId: number;
  materialName: string;
  type: ProductType;
  isFeatured: boolean;
  thicknesses: ProductLookup[];
  fins: ProductLookup[];
  sections: ProductSection[];
  colors: ProductColor[];
  sizes: ProductSize[];
  highlights: string[];
}

export interface ProductReviewSummary {
  productId: number;
  averageRate: number;
  totalReviews: number;
}

export interface ProductListParams {
  categoryId?: number | string | null;
  subCategoryId?: number | string | null;
  materialId?: number | string | null;
  type?: ProductType | string | null;
  color?: string | null;
  sizeId?: number | string | null;
  size?: string | null;
  thicknessId?: number | string | null;
  finId?: number | string | null;
  sectionName?: string | null;
  key?: string | null;
  value?: string | null;
  pageNumber?: number;
  pageSize?: number;
  search?: string;
}

export interface ProductSectionItemInput {
  key: string;
  value: string;
}

export interface ProductSectionInput {
  name: string;
  items: ProductSectionItemInput[];
}

export interface CreateProductRequest {
  name: string;
  description: string;
  categoryId: number;
  subCategoryId: number;
  materialId: number;
  type: ProductType;
  isFeatured: boolean;
  thicknessIds: number[];
  finIds: number[];
  sizes: number[];
  sections: ProductSectionInput[];
  highlights: string[];
}

export type UpdateProductRequest = CreateProductRequest;
