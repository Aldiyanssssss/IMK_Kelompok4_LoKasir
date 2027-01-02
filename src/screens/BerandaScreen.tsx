import { useState } from 'react';
import {
  AlertTriangle,
  ChevronRight,
  Copy,
  Check,
  ReceiptText,
  Share2,
  ShoppingBag,
  X,
} from 'lucide-react';
import { formatRupiah } from '../data/seed';
import { Product, ReportSummary, ScreenId, StoreInfo, Transaction } from '../types';
import { AppShell } from '../components/AppShell';

interface BerandaScreenProps {
  store: StoreInfo;
  products: Product[];
  transactions: Transaction[];
  todayReport: ReportSummary | null;
  onNavigate: (screen: ScreenId) => void;
  onToggleStoreOpen: () => void;
  onLogout: () => void;
  onShowToast: (msg: string) => void;
}

export function BerandaScreen({
  store,
  products,
  transactions,
  todayReport,
  onNavigate,
  onToggleStoreOpen,
  onLogout,
  onShowToast,
}: BerandaScreenProps) {
  const [showCatalogModal, setShowCatalogModal] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<Transaction | null>(null);
  const [copiedCatalog, setCopiedCatalog] = useState(false);

  const lowStockProducts = products.filter(
    (p) => !p.archived && p.available && p.stock > 0 && p.stock <= 5
  );
  const alertProducts = products.filter((p) => !p.archived && (!p.available || p.stock <= 5));

  const todayTotal = todayReport?.totalSales ?? 0;
  const todayTunai = todayReport?.tunaiTotal ?? 0;
  const todayQris = todayReport?.qrisTotal ?? 0;
  const todayCount = todayReport?.totalTransactions ?? 0;

  const catalogText = [
    `*Menu ${store.name}*`,
    store.isOpen ? 'Status: Sedang Buka' : 'Status: Tutup Sementara',
    '',
    ...products
      .filter((p) => !p.archived && p.available && p.stock > 0)
      .map((p) => `• ${p.name} — ${formatRupiah(p.price)}`),
    '',
    `Pesan cepat via WhatsApp: ${store.phone}`,
  ].join('\n');

  const handleCopyCatalog = async () => {
    try {
      await navigator.clipboard.writeText(catalogText);
      setCopiedCatalog(true);
      onShowToast('Katalog WhatsApp disalin ke papan klip');
      setTimeout(() => setCopiedCatalog(false), 1800);
    } catch {
      onShowToast('Katalog siap dibagikan ke WhatsApp');
    }
  };

  const handleShareWhatsApp = async () => {
    const waUrl = `https://wa.me/?text=${encodeURIComponent(catalogText)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    try {
      await navigator.clipboard.writeText(catalogText);
    } catch {
      // Clipboard optional in sandbox
    }
    onShowToast('Membuka WhatsApp untuk membagikan katalog');
    setShowCatalogModal(false);
  };

  return (
    <AppShell
      activeScreen="beranda"
      onNavigate={onNavigate}
      store={store}
      onToggleStoreOpen={onToggleStoreOpen}
      onLogout={onLogout}
      lowStockProducts={alertProducts}
      headerMode="store"
    >
      <main className="max-w-md md:max-w-6xl mx-auto px-4 md:px-6 pt-4 pb-24 md:pb-10 space-y-4 md:space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
          {/* Left / Primary Column */}
          <div className="lg:col-span-7 space-y-4">
            {/* Hero Emerald Summary Card */}
            <section
              aria-label="Ringkasan Omzet Hari Ini"
              className="bg-primary-container text-on-primary rounded-xl p-4 md:p-5 shadow-xs relative overflow-hidden"
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[13px] font-semibold text-on-primary-container">
                  Omzet Hari Ini
                </span>
                <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-on-primary tabular-nums">
                  <ReceiptText className="w-3.5 h-3.5" />
                  <span>{todayCount} Transaksi</span>
                </span>
              </div>
              <div className="text-[28px] md:text-[34px] leading-tight font-bold tabular-nums tracking-tight mb-4">
                {formatRupiah(todayTotal)}
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                <div className="bg-on-primary/10 rounded-lg px-2.5 sm:px-3 py-2 sm:py-2.5 flex items-center justify-between gap-1.5 min-w-0">
                  <span className="text-[11px] sm:text-[12px] text-on-primary-container shrink-0">
                    Tunai
                  </span>
                  <span className="text-[12px] sm:text-[13px] font-semibold text-on-primary tabular-nums truncate">
                    {formatRupiah(todayTunai)}
                  </span>
                </div>
                <div className="bg-on-primary/10 rounded-lg px-2.5 sm:px-3 py-2 sm:py-2.5 flex items-center justify-between gap-1.5 min-w-0">
                  <span className="text-[11px] sm:text-[12px] text-on-primary-container shrink-0">
                    QRIS
                  </span>
                  <span className="text-[12px] sm:text-[13px] font-semibold text-on-primary tabular-nums truncate">
                    {formatRupiah(todayQris)}
                  </span>
                </div>
              </div>
            </section>

            {/* Warm Amber Alert Banner */}
            {lowStockProducts.length > 0 && (
              <section aria-label="Peringatan Stok">
                <a
                  href="#cek-stok"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('produk');
                  }}
                  className="flex items-center justify-between w-full bg-secondary-fixed text-on-secondary-fixed rounded-xl px-4 py-3 border border-secondary-fixed-dim active:scale-[0.99] transition-all duration-150"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AlertTriangle className="w-5 h-5 text-secondary shrink-0" />
                    <span className="text-[13px] font-semibold truncate">
                      {lowStockProducts.length} Menu Stok Menipis — Cek Stok
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-secondary shrink-0" />
                </a>
              </section>
            )}

            {/* Two Crisp Quick-Action Tiles */}
            <section aria-label="Aksi Cepat" className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onNavigate('kasir')}
                className="flex flex-col items-start justify-between min-h-[100px] p-4 bg-surface-container-lowest rounded-xl border border-outline-variant/60 hover:bg-surface-container-low active:scale-95 transition-all duration-150 text-left"
              >
                <div className="w-10 h-10 rounded-lg bg-primary-fixed/60 text-primary flex items-center justify-center mb-2">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-[15px] font-semibold text-on-surface">Buka Kasir</div>
                  <div className="text-[12px] text-on-surface-variant">Catat pesanan baru</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setShowCatalogModal(true)}
                className="flex flex-col items-start justify-between min-h-[100px] p-4 bg-surface-container-lowest rounded-xl border border-outline-variant/60 hover:bg-surface-container-low active:scale-95 transition-all duration-150 text-left"
              >
                <div className="w-10 h-10 rounded-lg bg-surface-container text-primary flex items-center justify-center mb-2">
                  <Share2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-[15px] font-semibold text-on-surface">Katalog WA</div>
                  <div className="text-[12px] text-on-surface-variant">Bagikan menu toko</div>
                </div>
              </button>
            </section>
          </div>

          {/* Right Column: Transaksi Terakhir List */}
          <section
            aria-label="Transaksi Terakhir"
            className="lg:col-span-5 bg-surface-container-lowest rounded-xl border border-outline-variant/60 p-4"
          >
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-[18px] font-semibold text-on-surface">Transaksi Terakhir</h2>
              <a
                href="#riwayat"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('laporan');
                }}
                className="text-[13px] font-semibold text-primary hover:underline whitespace-nowrap"
              >
                Lihat Semua
              </a>
            </div>
            <div className="divide-y divide-outline-variant/40">
              {transactions.slice(0, 5).map((tx) => (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => setSelectedReceipt(tx)}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-surface-container-low/50 -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-0.5 text-[12px] text-on-surface-variant tabular-nums">
                      <span>{tx.timeLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-semibold ${
                          tx.method === 'qris' ? 'text-primary' : 'text-on-surface-variant'
                        }`}
                      >
                        {tx.method === 'qris' ? 'QRIS' : 'Tunai'}
                      </span>
                    </div>
                    <p className="text-[14px] text-on-surface truncate">{tx.summaryText}</p>
                  </div>
                  <div className="text-[15px] font-semibold text-on-surface tabular-nums shrink-0">
                    {formatRupiah(tx.total)}
                  </div>
                </button>
              ))}
            </div>
          </section>
        </div>
      </main>

      {/* Katalog WA Modal */}
      {showCatalogModal && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowCatalogModal(false)}
        >
          <div
            className="bg-surface-container-lowest w-full max-w-md rounded-t-2xl sm:rounded-2xl p-5 space-y-4 shadow-xl border border-outline-variant"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] font-semibold text-on-surface">Bagikan Katalog WhatsApp</h2>
              <button
                type="button"
                aria-label="Tutup katalog"
                onClick={() => setShowCatalogModal(false)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <pre className="bg-surface-container-low border border-outline-variant/70 rounded-xl p-3.5 text-[13px] text-on-surface whitespace-pre-wrap font-sans max-h-64 overflow-y-auto leading-relaxed">
              {catalogText}
            </pre>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleCopyCatalog}
                className="h-12 rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface text-[14px] font-semibold flex items-center justify-center gap-2 hover:bg-surface-container"
              >
                {copiedCatalog ? <Check className="w-4 h-4 text-primary" /> : <Copy className="w-4 h-4" />}
                <span>{copiedCatalog ? 'Tersalin' : 'Salin Teks'}</span>
              </button>
              <button
                type="button"
                onClick={handleShareWhatsApp}
                className="h-12 rounded-xl bg-primary-container text-on-primary text-[14px] font-semibold flex items-center justify-center gap-2 hover:bg-primary"
              >
                <Share2 className="w-4 h-4" />
                <span>Bagikan WA</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transaction Detail Modal */}
      {selectedReceipt && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedReceipt(null)}
        >
          <div
            className="bg-surface-container-lowest w-full max-w-md rounded-t-2xl sm:rounded-2xl p-5 space-y-4 shadow-xl border border-outline-variant"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-[18px] font-semibold text-on-surface">Detail Transaksi</h2>
                <p className="text-[12px] text-on-surface-variant tabular-nums">
                  {selectedReceipt.receiptNo} · {selectedReceipt.timeLabel}
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup detail"
                onClick={() => setSelectedReceipt(null)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-surface-container-low rounded-xl border border-outline-variant/60 p-3.5 space-y-2">
              {selectedReceipt.items.map((item, i) => (
                <div key={i} className="flex justify-between text-[13px]">
                  <span className="text-on-surface-variant">
                    {item.qty}x {item.name}
                  </span>
                  <span className="font-medium text-on-surface tabular-nums">
                    {formatRupiah(item.price * item.qty)}
                  </span>
                </div>
              ))}
              <div className="pt-2 border-t border-outline-variant/60 flex justify-between items-center">
                <span className="text-[14px] font-semibold text-on-surface">
                  Total ({selectedReceipt.method === 'qris' ? 'QRIS' : 'Tunai'})
                </span>
                <span className="text-[16px] font-bold text-primary tabular-nums">
                  {formatRupiah(selectedReceipt.total)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
