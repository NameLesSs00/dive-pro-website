import { apiRequest } from '@/lib/api/client';
import {
  CreateThicknessRequest,
  Thickness,
  ThicknessListParams,
  UpdateThicknessRequest,
} from '@/lib/models/thickness';

function buildThicknessQuery(params: ThicknessListParams = {}) {
  const query = new URLSearchParams();
  if (params.pageNumber) query.set('PageNumber', String(params.pageNumber));
  if (params.pageSize) query.set('PageSize', String(params.pageSize));
  if (params.search?.trim()) query.set('Search', params.search.trim());
  const queryString = query.toString();
  return queryString ? `/thicknesses?${queryString}` : '/thicknesses';
}

export function getThicknesses(token: string | null, params?: ThicknessListParams) {
  return apiRequest<Thickness[]>(buildThicknessQuery(params), { token, action: 'thicknesses.list' });
}

export function getThicknessById(id: number, token: string) {
  return apiRequest<Thickness>(`/thicknesses/${id}`, { token, action: 'thicknesses.details' });
}

export function createThickness(payload: CreateThicknessRequest, token: string) {
  return apiRequest<Thickness>('/thicknesses', { method: 'POST', body: payload, token, action: 'thicknesses.create' });
}

export function updateThickness(id: number, payload: UpdateThicknessRequest, token: string) {
  return apiRequest<Thickness>(`/thicknesses/${id}`, { method: 'PUT', body: payload, token, action: 'thicknesses.update' });
}

export function deleteThickness(id: number, token: string) {
  return apiRequest<null>(`/thicknesses/${id}`, { method: 'DELETE', token, action: 'thicknesses.delete' });
}
