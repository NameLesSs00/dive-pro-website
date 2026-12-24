import { apiRequest } from '@/lib/api/client';
import {
  AddProductColorImagesRequest,
  CreateProductColorBulkRequest,
  CreateProductColorRequest,
  ProductColor,
  ReorderProductColorImagesRequest,
  UpdateProductColorRequest,
} from '@/lib/models/product';

const hiddenHexCode = '---';

function appendFiles(formData: FormData, key: string, files: File[]) {
  files.forEach((file) => {
    formData.append(key, file);
  });
}

export function getProductColors(productId: number, token: string | null) {
  return apiRequest<ProductColor[]>(`/product-colors/product/${productId}`, {
    token,
    action: 'productColors.listByProduct',
  });
}

export function createProductColorsBulk(payload: CreateProductColorBulkRequest, token: string) {
  return apiRequest<ProductColor[]>(`/product-colors/bulk`, {
    method: 'POST',
    body: payload,
    token,
    action: 'productColors.createBulk',
  });
}

export function createProductColor(payload: CreateProductColorRequest, token: string) {
  const formData = new FormData();
  formData.append('ProductId', String(payload.productId));
  formData.append('ColorName', payload.colorName.trim());
  formData.append('HexCode', payload.hexCode?.trim() || hiddenHexCode);
  appendFiles(formData, 'Images', payload.images);

  return apiRequest<ProductColor>('/product-colors', {
    method: 'POST',
    body: formData,
    token,
    action: 'productColors.create',
  });
}

export function updateProductColor(id: number, payload: UpdateProductColorRequest, token: string) {
  const formData = new FormData();
  formData.append('ColorName', payload.colorName.trim());
  formData.append('HexCode', payload.hexCode?.trim() || hiddenHexCode);

  return apiRequest<ProductColor>(`/product-colors/${id}`, {
    method: 'PUT',
    body: formData,
    token,
    action: 'productColors.update',
  });
}

export function addProductColorImages(productColorId: number, payload: AddProductColorImagesRequest, token: string) {
  const formData = new FormData();
  appendFiles(formData, 'Images', payload.images);

  return apiRequest<ProductColor['images']>(`/product-colors/${productColorId}/images`, {
    method: 'POST',
    body: formData,
    token,
    action: 'productColors.addImages',
  });
}

export function reorderProductColorImages(
  productColorId: number,
  payload: ReorderProductColorImagesRequest,
  token: string,
) {
  return apiRequest<ProductColor['images']>(`/product-colors/${productColorId}/images/reorder`, {
    method: 'PATCH',
    body: payload,
    token,
    action: 'productColors.reorderImages',
  });
}

export function deleteProductColorImage(productColorId: number, imageId: number, token: string) {
  return apiRequest<null>(`/product-colors/${productColorId}/images/${imageId}`, {
    method: 'DELETE',
    token,
    action: 'productColors.deleteImage',
  });
}

export function deleteProductColor(id: number, token: string) {
  return apiRequest<null>(`/product-colors/${id}`, {
    method: 'DELETE',
    token,
    action: 'productColors.delete',
  });
}
