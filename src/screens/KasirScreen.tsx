import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Minus,
  Plus,
  QrCode,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { formatRupiah } from '../data/seed';
import { Product, ProductCategory, ScreenId, StoreInfo } from '../types';
import { AppShell } from '../components/AppShell';
import { ProductImage } from '../components/ProductImage';

interface KasirScreenProps {
  store: StoreInfo;
  products: Product[];
  cart: Record<string, number>;
  onUpdateCartQty: (productId: string, delta: number) => void;
  onClearCart: () => void;
  onNavigate: (screen: ScreenId) => void;
  onLogout: () => void;
  onShowToast: (msg: string) => void;
}

const CATEGORIES: Array<'Semua' | ProductCategory> = [
  'Semua',
  'Makanan',
  'Minuman',
  'Paket',
  'Snack',
  'Lainnya',
];

export function KasirScreen({
  store,
  products,
  cart,
  onUpdateCartQty,
  onClearCart,
  onNavigate,
  onLogout,
  onShowToast,
}: KasirScreenProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<'Semua' | ProductCategory>('Semua');
  const [showQuickScan, setShowQuickScan] = useState(false);

  const alertProducts = products.filter((p) => !p.archived && (!p.available || p.stock <= 5));

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (p.archived) return false;
      const matchesCat = activeCategory === 'Semua' || p.category === activeCategory;
      const matchesQuery =
        !q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [products, activeCategory, searchQuery]);

  const cartSummary = useMemo(() => {
    let totalItems = 0;
    let totalPrice = 0;
    const lines: Array<{ product: Product; qty: number }> = [];

    for (const product of products) {
      const qty = cart[product.id] || 0;
      if (qty > 0) {
        totalItems += qty;
        totalPrice += qty * product.price;
        lines.push({ product, qty });
      }
    }
    return { totalItems, totalPrice, lines };
  }, [products, cart]);

  const handleCheckout = () => {
    if (cartSummary.totalItems === 0) {
      onShowToast('Pilih minimal 1 menu terlebih dahulu');
      return;
    }
    onNavigate('pembayaran');
  };

  return (
    <AppShell
      activeScreen="kasir"
      onNavigate={onNavigate}
      store={store}
      onLogout={onLogout}
      lowStockProducts={alertProducts}
      headerMode="brand"
    >
      {/* Sticky Search & Category Chips (Mobile & Tablet) */}
      <div className="sticky top-16 z-30 bg-surface/95 backdrop-blur-sm border-b border-outline-variant/30">
        <div className="max-w-6xl mx-auto px-4 md:px-6 pt-3 pb-2.5 space-y-2.5">
          {/* Search Bar */}
          <div className="relative flex items-center max-w-2xl">
            <Search className="w-5 h-5 text-on-surface-variant absolute left-3.5 pointer-events-none" />
            <input
              id="search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari menu..."
              className="w-full h-12 pl-11 pr-12 rounded-xl bg-surface-container-lowest border border-outline-variant text-[14px] text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-fixed transition-all"
            />
            <button
              type="button"
              aria-label="Scan Barcode"
              onClick={() => setShowQuickScan(true)}
              className="absolute right-2 w-9 h-9 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container active:scale-95 transition-all"
            >
              <QrCode className="w-5 h-5" />
            </button>
          </div>

          {/* Horizontal Category Chips */}
          <div
            id="category-chips"
            className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5"
          >
            {CATEGORIES.map((cat) => {
              const isSelected = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  data-category={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={`category-chip shrink-0 h-9 px-4 rounded-full text-[13px] font-semibold border active:scale-95 transition-all whitespace-nowrap ${
                    isSelected
                      ? 'bg-primary-fixed text-primary border-primary-fixed-dim'
                      : 'bg-surface-container-lowest text-on-surface-variant border-outline-variant hover:bg-surface-container'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Content: Responsive Split (Product Grid + Desktop Order Panel / Mobile Sticky Checkout Bar) */}
      <main className="max-w-6xl mx-auto px-4 md:px-6 pt-3 pb-40 lg:pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Product Grid */}
          <div className="lg:col-span-8">
            {filteredProducts.length === 0 ? (
              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-10 text-center space-y-2">
                <p className="text-[16px] font-semibold text-on-surface">Menu tidak ditemukan</p>
                <p className="text-[13px] text-on-surface-variant">
                  Coba kata kunci lain atau pilih kategori Semua.
                </p>
              </div>
            ) : (
              <div id="product-grid" className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {filteredProducts.map((product) => {
                  const qty = cart[product.id] || 0;
                  const isOutOfStock = !product.available || product.stock <= 0;
                  const isLowStock = product.available && product.stock > 0 && product.stock <= 5;

                  return (
                    <article
                      key={product.id}
                      className={`product-card bg-surface-container-lowest rounded-xl border p-2.5 flex flex-col justify-between shadow-xs transition-all ${
                        qty > 0
                          ? 'border-primary-container ring-1 ring-primary-fixed'
                          : 'border-outline-variant/70'
                      } ${isOutOfStock ? 'opacity-70' : ''}`}
                    >
                      <div>
                        <div className="relative w-full aspect-[4/3] rounded-lg overflow-hidden bg-surface-container mb-2.5">
                          <ProductImage
                            product={product}
                            alt={product.name}
                            category={product.category}
                            grayscale={isOutOfStock}
                          />
                        </div>
                        <div className="flex items-center justify-between gap-1.5 text-[11px] font-semibold mb-1">
                          <span className="text-on-surface-variant truncate">{product.category}</span>
                          <span aria-hidden="true" className="text-outline-variant">·</span>
                          <span
                            className={`tabular-nums shrink-0 ${
                              isOutOfStock
                                ? 'text-error'
                                : isLowStock
                                ? 'text-secondary'
                                : 'text-primary'
                            }`}
                          >
                            {isOutOfStock ? 'Habis' : `Stok: ${product.stock}`}
                          </span>
                        </div>
                        <h2 className="text-[15px] font-semibold text-on-surface line-clamp-1">
                          {product.name}
                        </h2>
                        <p className="text-[17px] font-semibold text-primary tabular-nums mt-0.5">
                          {formatRupiah(product.price)}
                        </p>
                      </div>

                      {/* Quantity Stepper */}
                      <div className="mt-3 flex items-center justify-between bg-surface-container-low rounded-lg p-1">
                        <button
                          type="button"
                          aria-label={`Kurangi ${product.name}`}
                          disabled={qty === 0}
                          onClick={() => onUpdateCartQty(product.id, -1)}
                          className="btn-minus w-9 h-9 rounded-lg bg-surface-container-lowest border border-outline-variant flex items-center justify-center text-on-surface disabled:opacity-40 active:scale-95 transition-all"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="qty-value text-[15px] font-semibold text-on-surface tabular-nums px-2">
                          {qty}
                        </span>
                        <button
                          type="button"
                          aria-label={`Tambah ${product.name}`}
                          disabled={isOutOfStock || qty >= product.stock}
                          onClick={() => onUpdateCartQty(product.id, 1)}
                          className="btn-plus w-9 h-9 rounded-lg bg-primary-container text-on-primary flex items-center justify-center disabled:opacity-40 active:scale-95 transition-all"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* Responsive Checkout Panel: Sticky bottom bar on mobile, sticky side card on lg desktop */}
          <aside className="lg:col-span-4 lg:sticky lg:top-44">
            {/* Desktop Order Details */}
            <div className="hidden lg:flex flex-col bg-surface-container-lowest border border-outline-variant/70 rounded-xl p-4 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-outline-variant/50 pb-3">
                <h2 className="text-[17px] font-bold text-on-surface">Pesanan Aktif</h2>
                {cartSummary.totalItems > 0 && (
                  <button
                    type="button"
                    onClick={onClearCart}
                    className="inline-flex items-center gap-1 text-[12px] font-semibold text-error hover:underline"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Kosongkan</span>
                  </button>
                )}
              </div>

              {cartSummary.lines.length === 0 ? (
                <p className="text-[13px] text-on-surface-variant py-6 text-center">
                  Belum ada menu dipilih. Tekan tombol + pada menu untuk menambahkan ke pesanan.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                  {cartSummary.lines.map(({ product, qty }) => (
                    <div key={product.id} className="flex items-center justify-between gap-2 text-[13px]">
                      <div className="min-w-0">
                        <p className="font-semibold text-on-surface truncate">{product.name}</p>
                        <p className="text-on-surface-variant tabular-nums">
                          {qty}x {formatRupiah(product.price)}
                        </p>
                      </div>
                      <span className="font-semibold text-on-surface tabular-nums shrink-0">
                        {formatRupiah(product.price * qty)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Unified Checkout Bar (#checkout-bar & #btn-checkout — single DOM instance) */}
            <div
              id="checkout-bar"
              className="fixed bottom-16 md:bottom-0 left-0 right-0 z-40 lg:static lg:mt-3 px-4 py-2.5 lg:p-4 bg-surface-container-lowest lg:rounded-xl lg:border lg:border-outline-variant/70 shadow-[0_-4px_12px_rgba(15,23,42,0.06)] lg:shadow-xs flex items-center justify-between gap-3"
            >
              <div className="flex flex-col min-w-0">
                <span className="text-[11px] font-semibold text-on-surface-variant">
                  Ringkasan Pesanan
                </span>
                <span
                  id="cart-summary"
                  className="text-[17px] font-semibold text-on-surface tabular-nums truncate"
                >
                  {cartSummary.totalItems} Item • {formatRupiah(cartSummary.totalPrice)}
                </span>
              </div>
              <button
                id="btn-checkout"
                type="button"
                onClick={handleCheckout}
                className="h-12 px-5 rounded-xl bg-primary-container text-on-primary text-[15px] font-semibold flex items-center justify-center gap-1.5 shadow-xs hover:bg-primary active:scale-95 transition-all whitespace-nowrap shrink-0"
              >
                <span>Lanjut Bayar</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </aside>
        </div>
      </main>

      {/* Quick Barcode / Menu Tambah Cepat Modal */}
      {showQuickScan && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowQuickScan(false)}
        >
          <div
            className="bg-surface-container-lowest w-full max-w-md rounded-t-2xl sm:rounded-2xl p-5 space-y-4 shadow-xl border border-outline-variant"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] font-semibold text-on-surface">Pilih Cepat / SKU Menu</h2>
              <button
                type="button"
                aria-label="Tutup pilih cepat"
                onClick={() => setShowQuickScan(false)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-[13px] text-on-surface-variant">
              Ketuk menu di bawah untuk menambahkan langsung ke keranjang pesanan:
            </p>
            <div className="divide-y divide-outline-variant/50 max-h-72 overflow-y-auto">
              {products
                .filter((p) => !p.archived && p.available && p.stock > 0)
                .map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onUpdateCartQty(p.id, 1);
                      onShowToast(`${p.name} ditambahkan`);
                      setShowQuickScan(false);
                    }}
                    className="w-full py-3 flex items-center justify-between text-left hover:bg-surface-container-low px-2 rounded-lg transition-colors"
                  >
                    <div>
                      <p className="text-[14px] font-semibold text-on-surface">{p.name}</p>
                      <p className="text-[12px] text-on-surface-variant tabular-nums">
                        {p.category} · Stok {p.stock}
                      </p>
                    </div>
                    <span className="text-[14px] font-semibold text-primary tabular-nums">
                      {formatRupiah(p.price)}
                    </span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
