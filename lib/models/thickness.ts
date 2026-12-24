export interface Thickness {
  id: number;
  value: string;
}

export interface ThicknessListParams {
  pageNumber?: number;
  pageSize?: number;
  search?: string;
}

export interface CreateThicknessRequest {
  value: string;
}

export interface UpdateThicknessRequest {
  value: string;
}
