import {
  PaymentMethod,
  Product,
  ProductCategory,
  QrisConfig,
  ReportPeriod,
  ReportSummary,
  StoreInfo,
  Transaction,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || '';
const STORE_ID_STORAGE_KEY = 'lokakasir_store_id_v1';

function readStoredStoreId(): string | null {
  try {
    const value = sessionStorage.getItem(STORE_ID_STORAGE_KEY);
    return value && value.trim() ? value.trim() : null;
  } catch {
    return null;
  }
}

let activeStoreId: string | null = readStoredStoreId();

export function getActiveStoreId(): string | null {
  if (!activeStoreId) {
    activeStoreId = readStoredStoreId();
  }
  return activeStoreId;
}

export function setActiveStoreId(storeId: string | null): void {
  const normalized = storeId && storeId.trim() ? storeId.trim() : null;
  activeStoreId = normalized;
  try {
    if (normalized) {
      sessionStorage.setItem(STORE_ID_STORAGE_KEY, normalized);
    } else {
      sessionStorage.removeItem(STORE_ID_STORAGE_KEY);
    }
  } catch {
    // Ignore sessionStorage restrictions
  }
}

function withStoreQuery(path: string): string {
  if (
    path.startsWith('/api/auth/login') ||
    path.startsWith('/api/health') ||
    path.startsWith('/api/upload')
  ) {
    return path;
  }
  const storeId = getActiveStoreId();
  if (!storeId) {
    return path;
  }
  const separator = path.includes('?') ? '&' : '?';
  return `${path}${separator}store_id=${encodeURIComponent(storeId)}`;
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const isFormData = init?.body instanceof FormData;
  const headers = new Headers(init?.headers);
  if (!isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE}${withStoreQuery(path)}`, {
    ...init,
    headers,
  });

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const detail =
      data && typeof data === 'object' && 'detail' in data
        ? String((data as { detail: unknown }).detail)
        : `Permintaan gagal (${response.status})`;
    throw new Error(detail);
  }

  return data as T;
}

export function loginApi(phone: string, pin: string): Promise<StoreInfo> {
  return apiRequest<StoreInfo>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ phone, pin }),
  });
}

export function fetchStoreApi(): Promise<StoreInfo> {
  return apiRequest<StoreInfo>('/api/store');
}

export function toggleStoreOpenApi(isOpen?: boolean): Promise<StoreInfo> {
  return apiRequest<StoreInfo>('/api/store/status', {
    method: 'PATCH',
    body: JSON.stringify(isOpen === undefined ? {} : { isOpen }),
  });
}

export function fetchQrisConfigApi(): Promise<QrisConfig> {
  return apiRequest<QrisConfig>('/api/store/qris');
}

export function saveQrisConfigApi(payload: {
  file?: File;
  merchantName?: string;
  nmid?: string;
}): Promise<QrisConfig> {
  const formData = new FormData();
  if (payload.file) {
    formData.append('file', payload.file);
  }
  if (payload.merchantName !== undefined) {
    formData.append('merchantName', payload.merchantName);
  }
  if (payload.nmid !== undefined) {
    formData.append('nmid', payload.nmid);
  }
  return apiRequest<QrisConfig>('/api/store/qris', {
    method: 'POST',
    body: formData,
  });
}

export function deleteQrisConfigApi(): Promise<QrisConfig> {
  return apiRequest<QrisConfig>('/api/store/qris', {
    method: 'DELETE',
  });
}

export function fetchProductsApi(): Promise<{
  products: Product[];
  autoPurgedCount: number;
}> {
  return apiRequest('/api/products');
}

export async function uploadProductImageApi(file: File): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await apiRequest<{ url: string }>('/api/upload', {
    method: 'POST',
    body: formData,
  });
  return res.url;
}

export function createProductApi(payload: {
  name: string;
  price: number;
  stock: number;
  category: ProductCategory;
  image?: string;
}): Promise<Product> {
  return apiRequest<Product>('/api/products', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateProductApi(
  productId: string,
  payload: {
    name: string;
    price: number;
    stock: number;
    category: ProductCategory;
    available: boolean;
    image?: string;
  }
): Promise<Product> {
  return apiRequest<Product>(`/api/products/${encodeURIComponent(productId)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function adjustProductStockApi(productId: string, delta: number): Promise<Product> {
  return apiRequest<Product>(`/api/products/${encodeURIComponent(productId)}/stock`, {
    method: 'PATCH',
    body: JSON.stringify({ delta }),
  });
}

export function toggleProductAvailabilityApi(productId: string): Promise<Product> {
  return apiRequest<Product>(
    `/api/products/${encodeURIComponent(productId)}/availability`,
    { method: 'PATCH' }
  );
}

export function archiveProductApi(productId: string): Promise<Product> {
  return apiRequest<Product>(`/api/products/${encodeURIComponent(productId)}/archive`, {
    method: 'PATCH',
  });
}

export function restoreProductApi(productId: string): Promise<Product> {
  return apiRequest<Product>(`/api/products/${encodeURIComponent(productId)}/restore`, {
    method: 'PATCH',
  });
}

export function deleteProductPermanentlyApi(productId: string): Promise<{ deleted: boolean }> {
  return apiRequest<{ deleted: boolean }>(
    `/api/products/${encodeURIComponent(productId)}`,
    { method: 'DELETE' }
  );
}

export function fetchTransactionsApi(limit = 50): Promise<Transaction[]> {
  return apiRequest<Transaction[]>(`/api/transactions?limit=${limit}`);
}

export function createTransactionApi(payload: {
  method: PaymentMethod;
  cashReceived?: number;
  items: Array<{ productId: string; qty: number }>;
  clientRequestId?: string;
  qrisConfirmed?: boolean;
}): Promise<{ transaction: Transaction; products: Product[] }> {
  return apiRequest('/api/transactions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchReportApi(period: ReportPeriod): Promise<ReportSummary> {
  return apiRequest<ReportSummary>(`/api/reports?period=${encodeURIComponent(period)}`);
}
