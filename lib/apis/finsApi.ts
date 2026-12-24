import { apiRequest } from '@/lib/api/client';
import { CreateFinRequest, Fin, FinListParams, UpdateFinRequest } from '@/lib/models/fin';

function buildFinQuery(params: FinListParams = {}) {
  const query = new URLSearchParams();
  if (params.pageNumber) query.set('PageNumber', String(params.pageNumber));
  if (params.pageSize) query.set('PageSize', String(params.pageSize));
  if (params.search?.trim()) query.set('Search', params.search.trim());
  const queryString = query.toString();
  return queryString ? `/fins?${queryString}` : '/fins';
}

export function getFins(token: string | null, params?: FinListParams) {
  return apiRequest<Fin[]>(buildFinQuery(params), { token, action: 'fins.list' });
}

export function getFinById(id: number, token: string) {
  return apiRequest<Fin>(`/fins/${id}`, { token, action: 'fins.details' });
}

export function createFin(payload: CreateFinRequest, token: string) {
  return apiRequest<Fin>('/fins', { method: 'POST', body: payload, token, action: 'fins.create' });
}

export function updateFin(id: number, payload: UpdateFinRequest, token: string) {
  return apiRequest<Fin>(`/fins/${id}`, { method: 'PUT', body: payload, token, action: 'fins.update' });
}

export function deleteFin(id: number, token: string) {
  return apiRequest<null>(`/fins/${id}`, { method: 'DELETE', token, action: 'fins.delete' });
}
