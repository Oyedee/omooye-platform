/** Response envelope from API spec §1. */
export interface ApiResponse<T> {
  success: true;
  message: string;
  data: T;
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  meta: PageMeta;
}

export interface FieldError {
  field: string;
  message: string;
}

export function ok<T>(data: T, message = 'Request completed successfully'): ApiResponse<T> {
  return { success: true, message, data };
}

export function paginated<T>(
  data: T[],
  page: { page: number; limit: number; total: number },
  message = 'Request completed successfully',
): PaginatedResponse<T> {
  return {
    success: true,
    message,
    data,
    meta: { ...page, totalPages: Math.ceil(page.total / page.limit) },
  };
}
