import { useCallback, useEffect, useRef, useState } from 'react';
import {
  adjustProductStockApi,
  archiveProductApi,
  createProductApi,
  createTransactionApi,
  deleteProductPermanentlyApi,
  deleteQrisConfigApi,
  fetchProductsApi,
  fetchQrisConfigApi,
  fetchReportApi,
  fetchStoreApi,
  fetchTransactionsApi,
  getActiveStoreId,
  loginApi,
  restoreProductApi,
  saveQrisConfigApi,
  setActiveStoreId,
  toggleProductAvailabilityApi,
  toggleStoreOpenApi,
  updateProductApi,
  uploadProductImageApi,
} from '../api/client';
import { INITIAL_STORE } from '../data/seed';
import {
  PaymentMethod,
  Product,
  ProductCategory,
  QrisConfig,
  ReportSummary,
  StoreInfo,
  Transaction,
} from '../types';

const CART_STORAGE_PREFIX = 'lokakasir_pos_cart_v1';
export const ARCHIVE_RETENTION_DAYS = 90;

function getCartStorageKey(storeId: string | null | undefined): string {
  return `${CART_STORAGE_PREFIX}:${storeId || 'default'}`;
}

function loadSavedCart(storeId?: string | null): Record<string, number> {
  try {
    const raw = localStorage.getItem(getCartStorageKey(storeId));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, number>;
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return {};
}

function reconcileCartWithProducts(
  cart: Record<string, number>,
  products: Product[]
): Record<string, number> {
  const productMap = new Map(products.map((p) => [p.id, p]));
  const nextCart: Record<string, number> = {};
  for (const [productId, qty] of Object.entries(cart)) {
    const prod = productMap.get(productId);
    if (!prod || prod.archived || !prod.available || prod.stock <= 0 || qty <= 0) {
      continue;
    }
    nextCart[productId] = Math.min(qty, prod.stock);
  }
  return nextCart;
}

export function usePosStore() {
  const [store, setStore] = useState<StoreInfo>(INITIAL_STORE);
  const [qrisConfig, setQrisConfig] = useState<QrisConfig | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [todayReport, setTodayReport] = useState<ReportSummary | null>(null);
  const [cart, setCart] = useState<Record<string, number>>(() =>
    loadSavedCart(getActiveStoreId())
  );
  const [autoPurgedCount, setAutoPurgedCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const stateRef = useRef({ products, cart });
  stateRef.current = { products, cart };

  useEffect(() => {
    const storeId = store.id ?? getActiveStoreId();
    if (!storeId) return;
    try {
      localStorage.setItem(getCartStorageKey(storeId), JSON.stringify(cart));
    } catch {
      // Ignore storage quota issues
    }
  }, [cart, store.id]);

  const refreshData = useCallback(async () => {
    setIsLoading(true);
    setApiError(null);
    try {
      const [storeRes, productsRes, txRes, reportRes, qrisRes] = await Promise.all([
        fetchStoreApi(),
        fetchProductsApi(),
        fetchTransactionsApi(50),
        fetchReportApi('hari-ini'),
        fetchQrisConfigApi().catch(() => null),
      ]);
      setStore(storeRes);
      if (qrisRes) {
        setQrisConfig(qrisRes);
      }
      setProducts(productsRes.products);
      setAutoPurgedCount(productsRes.autoPurgedCount);
      setTransactions(txRes);
      setTodayReport(reportRes);
      setCart((prev) => reconcileCartWithProducts(prev, productsRes.products));
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal terhubung ke server backend.';
      setApiError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const login = useCallback(
    async (phone: string, pin: string): Promise<StoreInfo> => {
      const storeData = await loginApi(phone, pin);
      const nextStoreId = storeData.id ?? null;
      setActiveStoreId(nextStoreId);
      setStore(storeData);
      setQrisConfig(null);
      setProducts([]);
      setTransactions([]);
      setTodayReport(null);
      setAutoPurgedCount(0);
      setApiError(null);
      setCart(loadSavedCart(nextStoreId));
      await refreshData();
      return storeData;
    },
    [refreshData]
  );

  const logoutSession = useCallback(() => {
    setActiveStoreId(null);
    setStore(INITIAL_STORE);
    setQrisConfig(null);
    setProducts([]);
    setTransactions([]);
    setTodayReport(null);
    setCart({});
    setAutoPurgedCount(0);
    setApiError(null);
  }, []);

  const toggleStoreOpen = useCallback(async () => {
    const updated = await toggleStoreOpenApi();
    setStore(updated);
    return updated;
  }, []);

  const refreshQrisConfig = useCallback(async () => {
    const latest = await fetchQrisConfigApi();
    setQrisConfig(latest);
    return latest;
  }, []);

  const saveQrisConfig = useCallback(
    async (payload: { file?: File; merchantName?: string; nmid?: string }) => {
      const updated = await saveQrisConfigApi(payload);
      setQrisConfig(updated);
      return updated;
    },
    []
  );

  const deleteQrisConfig = useCallback(async () => {
    const updated = await deleteQrisConfigApi();
    setQrisConfig(updated);
    return updated;
  }, []);

  const updateCartQty = useCallback((productId: string, delta: number) => {
    setCart((prev) => {
      const product = stateRef.current.products.find((p) => p.id === productId);
      const maxStock = product ? product.stock : 99;
      const currentQty = prev[productId] || 0;
      const nextQty = Math.max(0, Math.min(maxStock, currentQty + delta));
      const nextCart = { ...prev };
      if (nextQty === 0) {
        delete nextCart[productId];
      } else {
        nextCart[productId] = nextQty;
      }
      return nextCart;
    });
  }, []);

  const clearCart = useCallback(() => {
    setCart({});
  }, []);

  const adjustProductStock = useCallback(async (productId: string, delta: number) => {
    const updated = await adjustProductStockApi(productId, delta);
    setProducts((prev) => prev.map((p) => (p.id === productId ? updated : p)));
    setCart((prev) => {
      if (prev[productId] === undefined) return prev;
      if (!updated.available || updated.stock === 0) {
        const next = { ...prev };
        delete next[productId];
        return next;
      }
      if (prev[productId] > updated.stock) {
        return { ...prev, [productId]: updated.stock };
      }
      return prev;
    });
    return updated;
  }, []);

  const toggleProductAvailability = useCallback(async (productId: string) => {
    const updated = await toggleProductAvailabilityApi(productId);
    setProducts((prev) => prev.map((p) => (p.id === productId ? updated : p)));
    setCart((prev) => {
      if (prev[productId] === undefined) return prev;
      if (!updated.available || updated.stock === 0) {
        const next = { ...prev };
        delete next[productId];
        return next;
      }
      return prev;
    });
    return updated;
  }, []);

  const addProduct = useCallback(
    async (payload: {
      name: string;
      price: number;
      stock: number;
      category: ProductCategory;
      image?: string;
      imageFile?: File;
    }) => {
      let imageUrl = payload.image;
      if (payload.imageFile) {
        imageUrl = await uploadProductImageApi(payload.imageFile);
      }
      const created = await createProductApi({
        name: payload.name.trim(),
        price: payload.price,
        stock: Math.max(0, payload.stock),
        category: payload.category,
        image: imageUrl,
      });
      setProducts((prev) => [created, ...prev]);
      return created;
    },
    []
  );

  const updateProduct = useCallback(
    async (
      productId: string,
      payload: {
        name: string;
        price: number;
        stock: number;
        category: ProductCategory;
        available: boolean;
        image?: string;
        imageFile?: File;
      }
    ) => {
      let imageUrl = payload.image;
      if (payload.imageFile) {
        imageUrl = await uploadProductImageApi(payload.imageFile);
      }
      const updated = await updateProductApi(productId, {
        name: payload.name.trim(),
        price: payload.price,
        stock: Math.max(0, payload.stock),
        category: payload.category,
        available: payload.stock > 0 ? payload.available : false,
        image: imageUrl,
      });
      setProducts((prev) => prev.map((p) => (p.id === productId ? updated : p)));
      setCart((prev) => {
        if (prev[productId] === undefined) return prev;
        const next = { ...prev };
        if (!updated.available || updated.stock === 0) {
          delete next[productId];
        } else if (next[productId] > updated.stock) {
          next[productId] = updated.stock;
        }
        return next;
      });
      return updated;
    },
    []
  );

  const archiveProduct = useCallback(async (productId: string) => {
    const updated = await archiveProductApi(productId);
    setProducts((prev) => prev.map((p) => (p.id === productId ? updated : p)));
    setCart((prev) => {
      if (prev[productId] === undefined) return prev;
      const next = { ...prev };
      delete next[productId];
      return next;
    });
    return updated;
  }, []);

  const restoreProduct = useCallback(async (productId: string) => {
    const updated = await restoreProductApi(productId);
    setProducts((prev) => prev.map((p) => (p.id === productId ? updated : p)));
    return updated;
  }, []);

  const permanentlyDeleteProduct = useCallback(async (productId: string) => {
    await deleteProductPermanentlyApi(productId);
    setProducts((prev) => prev.filter((p) => p.id !== productId));
    setCart((prev) => {
      if (prev[productId] === undefined) return prev;
      const next = { ...prev };
      delete next[productId];
      return next;
    });
  }, []);

  const completeOrder = useCallback(
    async (
      method: PaymentMethod,
      options?: {
        cashReceived?: number;
        clientRequestId?: string;
        qrisConfirmed?: boolean;
      }
    ): Promise<Transaction> => {
      const items = Object.entries(stateRef.current.cart)
        .filter(([, qty]) => qty > 0)
        .map(([productId, qty]) => ({ productId, qty }));

      if (items.length === 0) {
        throw new Error('Keranjang pesanan masih kosong.');
      }

      const res = await createTransactionApi({
        method,
        cashReceived: method === 'tunai' ? options?.cashReceived : undefined,
        items,
        clientRequestId: options?.clientRequestId,
        qrisConfirmed: method === 'qris' ? options?.qrisConfirmed : undefined,
      });

      setProducts(res.products);
      setTransactions((prev) => {
        if (prev.some((t) => t.id === res.transaction.id)) {
          return prev;
        }
        return [res.transaction, ...prev];
      });

      // Refresh today's SQL report so Beranda stays in sync
      try {
        const latestReport = await fetchReportApi('hari-ini');
        setTodayReport(latestReport);
      } catch {
        // Non-blocking report refresh
      }

      return res.transaction;
    },
    []
  );

  return {
    store,
    qrisConfig,
    products,
    transactions,
    todayReport,
    cart,
    isLoading,
    apiError,
    autoPurgedCount,
    refreshData,
    refreshQrisConfig,
    saveQrisConfig,
    deleteQrisConfig,
    login,
    logoutSession,
    toggleStoreOpen,
    updateCartQty,
    clearCart,
    adjustProductStock,
    toggleProductAvailability,
    addProduct,
    updateProduct,
    archiveProduct,
    restoreProduct,
    permanentlyDeleteProduct,
    completeOrder,
  };
}
