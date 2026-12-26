import { useEffect, useState, useCallback } from 'react';
import {
  INITIAL_CART,
  INITIAL_PRODUCTS,
  INITIAL_STORE,
  INITIAL_TRANSACTIONS,
  generateReceiptNumber,
  getTimeLabelWIB,
} from '../data/seed';
import { PaymentMethod, Product, ProductCategory, StoreInfo, Transaction, TransactionItem } from '../types';

const STORAGE_KEY = 'lokakasir_pos_state_v1';

export const ARCHIVE_RETENTION_DAYS = 90;
const ARCHIVE_RETENTION_MS = ARCHIVE_RETENTION_DAYS * 24 * 60 * 60 * 1000;

interface PersistedState {
  store: StoreInfo;
  products: Product[];
  deletedProductIds: string[];
  transactions: Transaction[];
  sessionAddedTransactions: Transaction[];
  cart: Record<string, number>;
}

const DEFAULT_PRODUCT_IMAGE_MAP = new Map(
  INITIAL_PRODUCTS.map((p) => [p.id, p.image])
);

function reconcileAndPurgeProducts(
  savedProducts: Product[],
  savedDeletedIds: string[] = []
): { products: Product[]; deletedProductIds: string[]; purgedCount: number } {
  const now = Date.now();
  const deletedSet = new Set(savedDeletedIds);
  const existingIds = new Set<string>();
  const keptProducts: Product[] = [];
  let purgedCount = 0;

  for (const p of savedProducts) {
    if (deletedSet.has(p.id)) continue;

    const isArchived = Boolean(p.archived);
    const archivedAt = isArchived ? (p.archivedAt ?? now) : undefined;

    // Auto-delete products archived for 90 days or longer
    if (isArchived && archivedAt !== undefined && now - archivedAt >= ARCHIVE_RETENTION_MS) {
      deletedSet.add(p.id);
      purgedCount++;
      continue;
    }

    existingIds.add(p.id);
    const defaultImg = DEFAULT_PRODUCT_IMAGE_MAP.get(p.id);
    const currentImg = p.image || p.imageUrl || p.imagePath;
    const normalizedImg = defaultImg && !currentImg ? defaultImg : currentImg;

    keptProducts.push({
      ...p,
      archived: isArchived,
      archivedAt,
      image: normalizedImg,
    });
  }

  // Ensure default products missing from older storage are present (unless permanently deleted)
  for (const def of INITIAL_PRODUCTS) {
    if (!existingIds.has(def.id) && !deletedSet.has(def.id)) {
      keptProducts.push({ ...def, archived: false, archivedAt: undefined });
    }
  }

  return {
    products: keptProducts,
    deletedProductIds: Array.from(deletedSet),
    purgedCount,
  };
}

function loadInitialState(): { state: PersistedState; purgedCount: number } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (parsed.products && Array.isArray(parsed.products)) {
        const result = reconcileAndPurgeProducts(
          parsed.products,
          Array.isArray(parsed.deletedProductIds) ? parsed.deletedProductIds : []
        );
        return {
          state: {
            store: parsed.store ?? INITIAL_STORE,
            products: result.products,
            deletedProductIds: result.deletedProductIds,
            transactions: parsed.transactions ?? INITIAL_TRANSACTIONS,
            sessionAddedTransactions: parsed.sessionAddedTransactions ?? [],
            cart: parsed.cart ?? INITIAL_CART,
          },
          purgedCount: result.purgedCount,
        };
      }
    }
  } catch {
    // Fallback to seed data on parse failure
  }
  return {
    state: {
      store: INITIAL_STORE,
      products: INITIAL_PRODUCTS,
      deletedProductIds: [],
      transactions: INITIAL_TRANSACTIONS,
      sessionAddedTransactions: [],
      cart: INITIAL_CART,
    },
    purgedCount: 0,
  };
}

export function usePosStore() {
  const [{ state: initialState, purgedCount: initialPurgedCount }] = useState(loadInitialState);
  const [state, setState] = useState<PersistedState>(initialState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues
    }
  }, [state]);

  const setStorePhone = useCallback((phone: string) => {
    setState((prev) => ({
      ...prev,
      store: { ...prev.store, phone },
    }));
  }, []);

  const toggleStoreOpen = useCallback(() => {
    setState((prev) => ({
      ...prev,
      store: { ...prev.store, isOpen: !prev.store.isOpen },
    }));
  }, []);

  const updateCartQty = useCallback((productId: string, delta: number) => {
    setState((prev) => {
      const product = prev.products.find((p) => p.id === productId);
      const maxStock = product ? product.stock : 99;
      const currentQty = prev.cart[productId] || 0;
      const nextQty = Math.max(0, Math.min(maxStock, currentQty + delta));
      const nextCart = { ...prev.cart };
      if (nextQty === 0) {
        delete nextCart[productId];
      } else {
        nextCart[productId] = nextQty;
      }
      return { ...prev, cart: nextCart };
    });
  }, []);

  const clearCart = useCallback(() => {
    setState((prev) => ({ ...prev, cart: {} }));
  }, []);

  const adjustProductStock = useCallback((productId: string, delta: number) => {
    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) => {
        if (p.id !== productId) return p;
        const nextStock = Math.max(0, p.stock + delta);
        const nextAvailable = nextStock === 0 ? false : delta > 0 ? true : p.available;
        return { ...p, stock: nextStock, available: nextAvailable };
      }),
    }));
  }, []);

  const toggleProductAvailability = useCallback((productId: string) => {
    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) => {
        if (p.id !== productId) return p;
        const nextAvailable = !p.available;
        const nextStock = nextAvailable && p.stock === 0 ? 1 : p.stock;
        return { ...p, available: nextAvailable, stock: nextStock };
      }),
    }));
  }, []);

  const addProduct = useCallback(
    (payload: {
      name: string;
      price: number;
      stock: number;
      category: ProductCategory;
      image?: string;
    }) => {
      const newProduct: Product = {
        id: `prod-${Date.now()}`,
        name: payload.name.trim(),
        price: payload.price,
        stock: Math.max(0, payload.stock),
        category: payload.category,
        available: payload.stock > 0,
        archived: false,
        image: payload.image,
      };
      setState((prev) => ({
        ...prev,
        products: [newProduct, ...prev.products],
      }));
      return newProduct;
    },
    []
  );

  const updateProduct = useCallback(
    (
      productId: string,
      payload: {
        name: string;
        price: number;
        stock: number;
        category: ProductCategory;
        available: boolean;
        image?: string;
      }
    ) => {
      setState((prev) => {
        const nextStock = Math.max(0, payload.stock);
        const nextAvailable = nextStock === 0 ? false : payload.available;
        const nextProducts = prev.products.map((p) => {
          if (p.id !== productId) return p;
          const keptImage =
            payload.image !== undefined
              ? payload.image
              : p.image ?? p.imageUrl ?? p.imagePath;
          return {
            ...p,
            // Preserve exact product id so historical transaction relations stay intact
            name: payload.name.trim(),
            price: payload.price,
            stock: nextStock,
            category: payload.category,
            available: nextAvailable,
            image: keptImage,
            imageUrl: undefined,
            imagePath: undefined,
          };
        });

        // Keep active cart aligned if stock dropped or product became unavailable
        const nextCart = { ...prev.cart };
        if (nextCart[productId] !== undefined) {
          if (!nextAvailable || nextStock === 0) {
            delete nextCart[productId];
          } else if (nextCart[productId] > nextStock) {
            nextCart[productId] = nextStock;
          }
        }

        return {
          ...prev,
          products: nextProducts,
          cart: nextCart,
        };
      });
    },
    []
  );

  const archiveProduct = useCallback((productId: string) => {
    setState((prev) => {
      const nextCart = { ...prev.cart };
      delete nextCart[productId];
      return {
        ...prev,
        products: prev.products.map((p) =>
          p.id === productId
            ? { ...p, archived: true, available: false, archivedAt: Date.now() }
            : p
        ),
        cart: nextCart,
      };
    });
  }, []);

  const restoreProduct = useCallback((productId: string) => {
    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) =>
        p.id === productId
          ? { ...p, archived: false, archivedAt: undefined, available: p.stock > 0 }
          : p
      ),
    }));
  }, []);

  const permanentlyDeleteProduct = useCallback((productId: string) => {
    setState((prev) => {
      const nextCart = { ...prev.cart };
      delete nextCart[productId];
      const nextDeletedIds = prev.deletedProductIds.includes(productId)
        ? prev.deletedProductIds
        : [...prev.deletedProductIds, productId];
      return {
        ...prev,
        products: prev.products.filter((p) => p.id !== productId),
        deletedProductIds: nextDeletedIds,
        cart: nextCart,
      };
    });
  }, []);

  const completeOrder = useCallback(
    (method: PaymentMethod, cashReceived?: number): Transaction => {
      let createdTx!: Transaction;
      setState((prev) => {
        const items: TransactionItem[] = [];
        let total = 0;

        for (const [productId, qty] of Object.entries(prev.cart)) {
          if (qty <= 0) continue;
          const prod = prev.products.find((p) => p.id === productId);
          if (!prod) continue;
          items.push({
            productId: prod.id,
            name: prod.name,
            price: prod.price,
            qty,
            category: prod.category,
          });
          total += prod.price * qty;
        }

        const seq = 33 + prev.sessionAddedTransactions.length;
        const receiptNo = generateReceiptNumber(seq);
        const timeLabel = getTimeLabelWIB();
        const summaryText =
          items.map((item) => (item.qty > 1 ? `${item.name} (${item.qty})` : item.name)).join(', ') ||
          'Transaksi Kasir';

        const change =
          method === 'tunai' && typeof cashReceived === 'number'
            ? Math.max(0, cashReceived - total)
            : 0;

        createdTx = {
          id: `tx-${Date.now()}`,
          receiptNo,
          timeLabel,
          timestamp: Date.now(),
          method,
          total,
          cashReceived: method === 'tunai' ? cashReceived : undefined,
          change: method === 'tunai' ? change : 0,
          items,
          summaryText,
        };

        // Deduct purchased quantities from stock
        const updatedProducts = prev.products.map((prod) => {
          const orderedQty = prev.cart[prod.id] || 0;
          if (orderedQty <= 0) return prod;
          const nextStock = Math.max(0, prod.stock - orderedQty);
          return {
            ...prod,
            stock: nextStock,
            available: nextStock > 0 ? prod.available : false,
          };
        });

        return {
          ...prev,
          products: updatedProducts,
          transactions: [createdTx, ...prev.transactions],
          sessionAddedTransactions: [createdTx, ...prev.sessionAddedTransactions],
        };
      });
      return createdTx;
    },
    []
  );

  return {
    store: state.store,
    products: state.products,
    transactions: state.transactions,
    sessionAddedTransactions: state.sessionAddedTransactions,
    cart: state.cart,
    setStorePhone,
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
    autoPurgedCount: initialPurgedCount,
    completeOrder,
  };
}
