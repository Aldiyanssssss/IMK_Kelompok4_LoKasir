import { useMemo, useState } from 'react';
import {
  Archive,
  Minus,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { formatRupiah } from '../data/seed';
import { Product, ProductCategory, ScreenId, StoreInfo } from '../types';
import { AppShell } from '../components/AppShell';
import { ProductImage } from '../components/ProductImage';
import { AddProductModal } from '../components/AddProductModal';
import { EditProductModal } from '../components/EditProductModal';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { ARCHIVE_RETENTION_DAYS } from '../store/usePosStore';

function getRemainingArchiveDays(archivedAt?: number): number {
  if (!archivedAt) return ARCHIVE_RETENTION_DAYS;
  const elapsedDays = Math.floor((Date.now() - archivedAt) / (24 * 60 * 60 * 1000));
  return Math.max(0, ARCHIVE_RETENTION_DAYS - elapsedDays);
}

interface ProdukScreenProps {
  store: StoreInfo;
  products: Product[];
  onAdjustStock: (productId: string, delta: number) => Promise<unknown> | void;
  onToggleAvailability: (productId: string) => Promise<unknown> | void;
  onAddProduct: (payload: {
    name: string;
    price: number;
    stock: number;
    category: ProductCategory;
    imageFile?: File;
  }) => Promise<unknown> | void;
  onUpdateProduct: (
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
  ) => Promise<unknown> | void;
  onArchiveProduct: (productId: string) => Promise<unknown> | void;
  onRestoreProduct: (productId: string) => Promise<unknown> | void;
  onPermanentlyDeleteProduct: (productId: string) => Promise<unknown> | void;
  onNavigate: (screen: ScreenId) => void;
  onLogout: () => void;
  onShowToast: (msg: string) => void;
}

type StockFilter = 'semua' | 'menipis' | 'habis' | 'diarsipkan';

export function ProdukScreen({
  store,
  products,
  onAdjustStock,
  onToggleAvailability,
  onAddProduct,
  onUpdateProduct,
  onArchiveProduct,
  onRestoreProduct,
  onPermanentlyDeleteProduct,
  onNavigate,
  onLogout,
  onShowToast,
}: ProdukScreenProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<StockFilter>('semua');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [permanentDeleteProduct, setPermanentDeleteProduct] = useState<Product | null>(null);

  const counts = useMemo(() => {
    let semua = 0;
    let menipis = 0;
    let habis = 0;
    let diarsipkan = 0;
    for (const p of products) {
      if (p.archived) {
        diarsipkan++;
        continue;
      }
      semua++;
      if (!p.available || p.stock === 0) {
        habis++;
      } else if (p.stock <= 5) {
        menipis++;
      }
    }
    return { semua, menipis, habis, diarsipkan };
  }, [products]);

  const alertProducts = products.filter((p) => !p.archived && (!p.available || p.stock <= 5));

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchesSearch =
        !q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
      if (!matchesSearch) return false;
      if (filter === 'diarsipkan') return Boolean(p.archived);
      if (p.archived) return false;
      if (filter === 'menipis') return p.available && p.stock > 0 && p.stock <= 5;
      if (filter === 'habis') return !p.available || p.stock === 0;
      return true;
    });
  }, [products, searchQuery, filter]);

  return (
    <AppShell
      activeScreen="produk"
      onNavigate={onNavigate}
      store={store}
      onLogout={onLogout}
      lowStockProducts={alertProducts}
      headerMode="brand"
    >
      <main className="max-w-md md:max-w-6xl mx-auto px-4 md:px-6 pt-4 pb-24 md:pb-10 space-y-4">
        {/* Page Header: Produk & Stok + CTA */}
        <section className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-[24px] leading-8 font-bold tracking-tight text-on-surface">
              Produk &amp; Stok
            </h1>
            <p className="text-[12px] text-on-surface-variant">
              Kelola menu warung &amp; ketersediaan stok
            </p>
          </div>
          <button
            id="btn-add-product"
            type="button"
            onClick={() => setShowAddModal(true)}
            className="min-h-[48px] px-4 rounded-xl bg-primary-container text-on-primary flex items-center gap-1.5 text-[13px] font-semibold shadow-xs hover:bg-primary active:scale-95 transition-all duration-150 shrink-0 whitespace-nowrap"
          >
            <Plus className="w-5 h-5" />
            <span>+ Produk Baru</span>
          </button>
        </section>

        {/* Search & Filter Row */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex items-center flex-1 max-w-md">
            <Search className="w-5 h-5 text-on-surface-variant absolute left-3.5 pointer-events-none" />
            <input
              id="search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama produk atau kategori..."
              className="w-full min-h-[48px] pl-11 pr-4 rounded-xl bg-surface-container-lowest border border-outline-variant text-[14px] text-on-surface placeholder:text-outline focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-fixed transition-all"
            />
          </div>

          {/* Filter Tabs */}
          <section
            aria-label="Filter status stok"
            role="tablist"
            className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 md:pb-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'semua'}
              onClick={() => setFilter('semua')}
              className={`min-h-[40px] px-4 rounded-full text-[13px] font-semibold flex items-center gap-2 shrink-0 active:scale-95 transition-all duration-150 whitespace-nowrap ${
                filter === 'semua'
                  ? 'bg-primary-fixed text-primary'
                  : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:bg-surface-container'
              }`}
            >
              <span>Semua</span>
              <span className="tabular-nums font-bold" id="count-semua">
                {counts.semua}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={filter === 'menipis'}
              onClick={() => setFilter('menipis')}
              className={`min-h-[40px] px-4 rounded-full text-[13px] font-semibold flex items-center gap-2 shrink-0 active:scale-95 transition-all duration-150 whitespace-nowrap ${
                filter === 'menipis'
                  ? 'bg-secondary-fixed text-on-secondary-fixed-variant border border-secondary-fixed-dim'
                  : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:bg-surface-container'
              }`}
            >
              <span>Menipis</span>
              <span className="tabular-nums font-bold text-secondary" id="count-menipis">
                {counts.menipis}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={filter === 'habis'}
              onClick={() => setFilter('habis')}
              className={`min-h-[40px] px-4 rounded-full text-[13px] font-semibold flex items-center gap-2 shrink-0 active:scale-95 transition-all duration-150 whitespace-nowrap ${
                filter === 'habis'
                  ? 'bg-error-container text-on-error-container border border-error/30'
                  : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:bg-surface-container'
              }`}
            >
              <span>Habis</span>
              <span className="tabular-nums font-bold text-error" id="count-habis">
                {counts.habis}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={filter === 'diarsipkan'}
              onClick={() => setFilter('diarsipkan')}
              className={`min-h-[40px] px-4 rounded-full text-[13px] font-semibold flex items-center gap-2 shrink-0 active:scale-95 transition-all duration-150 whitespace-nowrap ${
                filter === 'diarsipkan'
                  ? 'bg-surface-container-highest text-on-surface border border-outline-variant'
                  : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:bg-surface-container'
              }`}
            >
              <span>Diarsipkan</span>
              <span className="tabular-nums font-bold" id="count-diarsipkan">
                {counts.diarsipkan}
              </span>
            </button>
          </section>
        </div>

        {/* 90-day auto-cleanup note on Diarsipkan tab */}
        {filter === 'diarsipkan' && (
          <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-surface-container-low border border-outline-variant/60 text-[12px] text-on-surface-variant">
            <Archive className="w-4 h-4 text-primary shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Produk diarsipkan akan otomatis dihapus permanen setelah{' '}
              <span className="font-semibold text-on-surface tabular-nums">
                {ARCHIVE_RETENTION_DAYS} hari
              </span>
              . Anda juga dapat menghapusnya secara permanen kapan saja — riwayat transaksi lama
              tetap aman.
            </p>
          </div>
        )}

        {/* Product List */}
        {filteredProducts.length === 0 ? (
          <section
            id="empty-state"
            className="text-center py-12 px-4 bg-surface-container-lowest rounded-xl border border-outline-variant"
          >
            <div className="w-12 h-12 rounded-full bg-surface-container mx-auto flex items-center justify-center text-on-surface-variant mb-3">
              {filter === 'diarsipkan' ? (
                <Archive className="w-6 h-6" />
              ) : (
                <Package className="w-6 h-6" />
              )}
            </div>
            <h3 className="text-[18px] font-semibold text-on-surface">
              {filter === 'diarsipkan'
                ? 'Belum ada produk yang diarsipkan'
                : 'Produk tidak ditemukan'}
            </h3>
            <p className="text-[12px] text-on-surface-variant mt-1">
              {filter === 'diarsipkan'
                ? 'Produk yang Anda hapus akan tersimpan di sini dan dapat diaktifkan kembali kapan saja.'
                : 'Coba kata kunci lain atau ubah filter status stok.'}
            </p>
          </section>
        ) : (
          <section
            id="product-list"
            aria-live="polite"
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3"
          >
            {filteredProducts.map((product) => {
              const isArchived = Boolean(product.archived);
              const isOut = !isArchived && (!product.available || product.stock === 0);
              const isLow = !isArchived && product.available && product.stock > 0 && product.stock <= 5;
              const statusLabel = isArchived
                ? 'Diarsipkan'
                : isOut
                ? 'Habis'
                : isLow
                ? 'Menipis'
                : 'Tersedia';
              const statusTextClass = isArchived
                ? 'text-on-surface-variant'
                : isOut
                ? 'text-error'
                : isLow
                ? 'text-secondary'
                : 'text-primary';

              return (
                <article
                  key={product.id}
                  className={`product-card bg-surface-container-lowest border border-outline-variant rounded-xl p-4 shadow-xs transition-all flex flex-col justify-between ${
                    isOut || isArchived ? 'opacity-85' : ''
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-16 h-16 rounded-lg overflow-hidden shrink-0 bg-surface-container">
                      <ProductImage
                        product={product}
                        alt={product.name}
                        category={product.category}
                        grayscale={isOut || isArchived}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="text-[15px] font-semibold text-on-surface truncate">
                          {product.name}
                        </h2>
                        <span className={`text-[11px] font-semibold shrink-0 ${statusTextClass}`}>
                          {statusLabel}
                        </span>
                      </div>
                      <p className="text-[12px] text-on-surface-variant mt-0.5">
                        {product.category}
                      </p>
                      <div className="flex items-center justify-between gap-2 mt-1">
                        <p
                          className={`text-[17px] font-semibold tabular-nums ${
                            isOut || isArchived ? 'text-on-surface-variant' : 'text-primary'
                          }`}
                        >
                          {formatRupiah(product.price)}
                        </p>

                        {/* Compact Edit & Delete / Permanent Delete Action Icons */}
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            aria-label={`Edit ${product.name}`}
                            title="Edit produk"
                            onClick={() => setEditingProduct(product)}
                            className="w-9 h-9 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-primary hover:bg-primary-fixed/40 active:scale-95 transition-all"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            aria-label={
                              isArchived
                                ? `Hapus permanen ${product.name}`
                                : `Hapus ${product.name}`
                            }
                            title={isArchived ? 'Hapus permanen' : 'Hapus (arsipkan) produk'}
                            onClick={() =>
                              isArchived
                                ? setPermanentDeleteProduct(product)
                                : setDeletingProduct(product)
                            }
                            className="w-9 h-9 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-error hover:bg-error-container/60 active:scale-95 transition-all"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {isArchived ? (
                    <div className="flex items-center justify-between gap-3 mt-3 pt-3 border-t border-outline-variant/60">
                      <div className="text-[12px] text-on-surface-variant tabular-nums leading-snug">
                        <p>
                          Stok terakhir: <strong className="text-on-surface">{product.stock}</strong>
                        </p>
                        <p className="text-[11px] text-on-surface-variant/80">
                          Terhapus otomatis dalam {getRemainingArchiveDays(product.archivedAt)} hari
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await onRestoreProduct(product.id);
                            onShowToast(`"${product.name}" diaktifkan kembali`);
                          } catch (err) {
                            onShowToast(
                              err instanceof Error ? err.message : 'Gagal memulihkan produk'
                            );
                          }
                        }}
                        className="min-h-[38px] px-3.5 rounded-lg bg-primary-fixed text-primary text-[13px] font-semibold flex items-center gap-1.5 hover:bg-primary-fixed-dim/60 active:scale-95 transition-all whitespace-nowrap shrink-0"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>Aktifkan Kembali</span>
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-3 mt-3 pt-3 border-t border-outline-variant/60">
                      {/* Stock Stepper */}
                      <div className="flex items-center gap-2">
                        <span className="text-[12px] text-on-surface-variant">Stok:</span>
                        <div className="flex items-center bg-surface-container-low rounded-lg border border-outline-variant">
                          <button
                            type="button"
                            aria-label={`Kurangi stok ${product.name}`}
                            onClick={() => onAdjustStock(product.id, -1)}
                            className="btn-dec w-9 h-9 flex items-center justify-center text-on-surface hover:bg-surface-container rounded-l-lg active:scale-95 transition-all"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span
                            className={`stock-val w-9 text-center text-[13px] font-semibold tabular-nums ${
                              isOut
                                ? 'text-error'
                                : isLow
                                ? 'text-secondary'
                                : 'text-on-surface'
                            }`}
                          >
                            {product.stock}
                          </span>
                          <button
                            type="button"
                            aria-label={`Tambah stok ${product.name}`}
                            onClick={() => onAdjustStock(product.id, 1)}
                            className="btn-inc w-9 h-9 flex items-center justify-center text-on-surface hover:bg-surface-container rounded-r-lg active:scale-95 transition-all"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Availability Toggle */}
                      <label className="flex items-center gap-2 cursor-pointer select-none min-h-[36px]">
                        <span
                          className={`toggle-label text-[13px] font-semibold ${
                            product.available && product.stock > 0
                              ? 'text-primary'
                              : 'text-on-surface-variant'
                          }`}
                        >
                          {product.available && product.stock > 0 ? 'Tersedia' : 'Habis'}
                        </span>
                        <input
                          type="checkbox"
                          checked={product.available && product.stock > 0}
                          onChange={async () => {
                            const nextState = !(product.available && product.stock > 0);
                            try {
                              await onToggleAvailability(product.id);
                              onShowToast(
                                nextState ? 'Produk ditandai Tersedia' : 'Produk ditandai Habis'
                              );
                            } catch (err) {
                              onShowToast(
                                err instanceof Error
                                  ? err.message
                                  : 'Gagal memperbarui status produk'
                              );
                            }
                          }}
                          className="sr-only toggle-input"
                        />
                        <div
                          className={`toggle-track w-11 h-6 rounded-full relative transition-colors duration-200 ${
                            product.available && product.stock > 0
                              ? 'bg-primary-container'
                              : 'bg-outline-variant'
                          }`}
                        >
                          <div
                            className={`toggle-thumb w-5 h-5 rounded-full bg-surface-container-lowest shadow-xs absolute top-0.5 left-0.5 transition-transform duration-200 ${
                              product.available && product.stock > 0
                                ? 'translate-x-5'
                                : 'translate-x-0'
                            }`}
                          />
                        </div>
                      </label>
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        )}
      </main>

      {showAddModal && (
        <AddProductModal
          onClose={() => setShowAddModal(false)}
          onAddProduct={async (payload) => {
            await onAddProduct(payload);
            onShowToast(`Produk "${payload.name}" berhasil ditambahkan`);
          }}
        />
      )}

      {editingProduct && (
        <EditProductModal
          product={editingProduct}
          onClose={() => setEditingProduct(null)}
          onSaveProduct={async (id, payload) => {
            await onUpdateProduct(id, payload);
            onShowToast(`Perubahan "${payload.name}" disimpan`);
          }}
        />
      )}

      {deletingProduct && (
        <ConfirmDeleteModal
          product={deletingProduct}
          mode="archive"
          onCancel={() => setDeletingProduct(null)}
          onConfirm={async () => {
            const targetName = deletingProduct.name;
            try {
              await onArchiveProduct(deletingProduct.id);
              setDeletingProduct(null);
              onShowToast(`"${targetName}" dipindahkan ke Diarsipkan`);
            } catch (err) {
              onShowToast(err instanceof Error ? err.message : 'Gagal mengarsipkan produk');
            }
          }}
        />
      )}

      {permanentDeleteProduct && (
        <ConfirmDeleteModal
          product={permanentDeleteProduct}
          mode="permanent"
          onCancel={() => setPermanentDeleteProduct(null)}
          onConfirm={async () => {
            const targetName = permanentDeleteProduct.name;
            try {
              await onPermanentlyDeleteProduct(permanentDeleteProduct.id);
              setPermanentDeleteProduct(null);
              onShowToast(`"${targetName}" dihapus permanen`);
            } catch (err) {
              onShowToast(err instanceof Error ? err.message : 'Gagal menghapus produk');
            }
          }}
        />
      )}
    </AppShell>
  );
}
