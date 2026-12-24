export interface Fin {
  id: number;
  value: string;
}

export interface FinListParams {
  pageNumber?: number;
  pageSize?: number;
  search?: string;
}

export interface CreateFinRequest {
  value: string;
}

export interface UpdateFinRequest {
  value: string;
}
