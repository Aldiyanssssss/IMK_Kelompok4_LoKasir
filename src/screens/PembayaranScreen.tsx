import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  Check,
  CheckCircle2,
  Printer,
  QrCode,
} from 'lucide-react';
import { formatRupiah } from '../data/seed';
import { PaymentMethod, Product, StoreInfo, Transaction } from '../types';

interface PembayaranScreenProps {
  store: StoreInfo;
  products: Product[];
  cart: Record<string, number>;
  onBackToPos: () => void;
  onCompleteOrder: (method: PaymentMethod, cashReceived?: number) => Promise<Transaction>;
  onFinishAndNewTransaction: (toastMessage: string) => void;
}

export function PembayaranScreen({
  store,
  products,
  cart,
  onBackToPos,
  onCompleteOrder,
  onFinishAndNewTransaction,
}: PembayaranScreenProps) {
  const orderItems = useMemo(() => {
    const list: Array<{ product: Product; qty: number }> = [];
    for (const p of products) {
      const qty = cart[p.id] || 0;
      if (qty > 0) {
        list.push({ product: p, qty });
      }
    }
    return list;
  }, [products, cart]);

  const totalItems = orderItems.reduce((sum, i) => sum + i.qty, 0);
  const totalBill = orderItems.reduce((sum, i) => sum + i.qty * i.product.price, 0);

  const defaultCash = Math.max(totalBill, totalBill <= 50000 ? 50000 : 100000);
  const [method, setMethod] = useState<PaymentMethod>('tunai');
  const [cashReceived, setCashReceived] = useState<number>(defaultCash);
  const [completedTx, setCompletedTx] = useState<Transaction | null>(null);
  const [cashError, setCashError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const changeAmount = Math.max(0, cashReceived - totalBill);

  const quickDenominations = useMemo(() => {
    const chips: Array<{ label: string; amount: number }> = [
      { label: 'Uang Pas', amount: totalBill },
    ];
    if (totalBill < 50000) {
      chips.push({ label: 'Rp 50.000', amount: 50000 });
    }
    if (totalBill < 100000) {
      chips.push({ label: 'Rp 100.000', amount: 100000 });
    } else {
      const rounded = Math.ceil(totalBill / 50000) * 50000;
      if (rounded > totalBill) {
        chips.push({ label: formatRupiah(rounded), amount: rounded });
      }
    }
    return chips;
  }, [totalBill]);

  const handleManualInput = (rawVal: string) => {
    setCashError(null);
    const digits = rawVal.replace(/\D/g, '');
    const parsed = parseInt(digits || '0', 10);
    setCashReceived(parsed);
  };

  const handleComplete = async () => {
    if (totalItems === 0 || isSubmitting) return;
    setSubmitError(null);
    if (method === 'tunai' && cashReceived < totalBill) {
      setCashError(`Uang diterima kurang ${formatRupiah(totalBill - cashReceived)}`);
      return;
    }
    setIsSubmitting(true);
    try {
      const tx = await onCompleteOrder(method, method === 'tunai' ? cashReceived : undefined);
      setCompletedTx(tx);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Gagal menyimpan transaksi ke server.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePrintReceipt = () => {
    if (!completedTx) return;
    try {
      window.print();
    } catch {
      // Ignore print failures inside sandboxed iframes
    }
  };

  const handleNewTransaction = () => {
    if (!completedTx) return;
    onFinishAndNewTransaction(
      `Transaksi ${formatRupiah(completedTx.total)} tersimpan`
    );
  };

  return (
    <div className="min-h-screen bg-background text-on-background flex flex-col">
      {/* Top Escape Header */}
      <header className="sticky top-0 z-40 bg-surface-container-lowest border-b border-outline-variant/40 shadow-xs h-16 px-4 md:px-6 no-print">
        <div className="max-w-3xl mx-auto h-full flex items-center justify-between">
          <button
            type="button"
            onClick={onBackToPos}
            className="inline-flex items-center gap-1.5 text-on-surface hover:text-primary active:scale-95 transition-all duration-150 min-h-[48px] pr-2"
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="text-[15px] font-semibold">Ubah Pesanan</span>
          </button>
          <span className="text-[13px] font-semibold text-on-surface-variant">Pembayaran</span>
        </div>
      </header>

      {/* Main Checkout Canvas */}
      <main className="flex-1 w-full max-w-md md:max-w-3xl mx-auto px-4 md:px-6 pt-5 pb-28 no-print">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
          {/* Order Summary Card */}
          <section className="md:col-span-5 bg-surface-container-lowest rounded-xl border border-outline-variant p-4 shadow-xs">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[13px] font-semibold text-on-surface-variant">
                Total Tagihan
              </span>
              <span className="text-[12px] font-semibold text-on-surface-variant tabular-nums">
                {totalItems} Item
              </span>
            </div>
            <div className="text-[28px] leading-tight font-bold text-on-surface tabular-nums">
              {formatRupiah(totalBill)}
            </div>

            {/* Compact Order Preview */}
            <div className="mt-3 pt-3 border-t border-outline-variant/60 space-y-2">
              {orderItems.map(({ product, qty }) => (
                <div
                  key={product.id}
                  className="flex justify-between items-center text-[13px] text-on-surface-variant gap-2"
                >
                  <span className="truncate">
                    {qty}x {product.name}
                  </span>
                  <span className="tabular-nums text-on-surface font-medium shrink-0">
                    {formatRupiah(product.price * qty)}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Payment Method + Denomination Section */}
          <div className="md:col-span-7 space-y-5">
            <section className="space-y-3">
              <h2 className="text-[18px] font-semibold text-on-surface">Metode Pembayaran</h2>
              <div className="grid grid-cols-2 gap-3">
                {/* Tunai Card */}
                <button
                  id="btn-tunai"
                  type="button"
                  onClick={() => {
                    setMethod('tunai');
                    setCashError(null);
                  }}
                  className={`relative flex flex-col items-start p-4 rounded-xl text-left transition-all duration-150 active:scale-95 min-h-[104px] ${
                    method === 'tunai'
                      ? 'border-2 border-primary-container bg-primary-fixed/30'
                      : 'border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low'
                  }`}
                >
                  <div className="w-full flex items-center justify-between mb-2">
                    <Banknote
                      className={`w-6 h-6 ${
                        method === 'tunai' ? 'text-primary-container' : 'text-on-surface-variant'
                      }`}
                    />
                    {method === 'tunai' && (
                      <CheckCircle2 className="w-5 h-5 text-primary-container" />
                    )}
                  </div>
                  <span className="text-[15px] font-semibold text-on-surface">Tunai</span>
                  <span className="text-[12px] text-on-surface-variant mt-0.5">
                    Bayar langsung
                  </span>
                </button>

                {/* QRIS Card */}
                <button
                  id="btn-qris"
                  type="button"
                  onClick={() => {
                    setMethod('qris');
                    setCashError(null);
                  }}
                  className={`relative flex flex-col items-start p-4 rounded-xl text-left transition-all duration-150 active:scale-95 min-h-[104px] ${
                    method === 'qris'
                      ? 'border-2 border-primary-container bg-primary-fixed/30'
                      : 'border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low'
                  }`}
                >
                  <div className="w-full flex items-center justify-between mb-2">
                    <QrCode
                      className={`w-6 h-6 ${
                        method === 'qris' ? 'text-primary-container' : 'text-on-surface-variant'
                      }`}
                    />
                    {method === 'qris' && (
                      <CheckCircle2 className="w-5 h-5 text-primary-container" />
                    )}
                  </div>
                  <span className="text-[15px] font-semibold text-on-surface">QRIS</span>
                  <span className="text-[12px] text-on-surface-variant mt-0.5">Scan kode QR</span>
                </button>
              </div>
            </section>

            {method === 'tunai' ? (
              <section id="cash-section" className="space-y-4">
                <div className="space-y-2">
                  <label
                    htmlFor="cash-input"
                    className="block text-[13px] font-semibold text-on-surface-variant"
                  >
                    Uang Diterima
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[15px] font-semibold text-on-surface-variant">
                      Rp
                    </span>
                    <input
                      id="cash-input"
                      type="text"
                      inputMode="numeric"
                      value={cashReceived ? cashReceived.toLocaleString('id-ID') : ''}
                      onChange={(e) => handleManualInput(e.target.value)}
                      className="w-full min-h-[48px] pl-11 pr-4 rounded-xl bg-surface-container-lowest border border-outline-variant focus:border-primary-container focus:ring-2 focus:ring-primary-fixed text-[20px] font-semibold text-on-surface tabular-nums transition-colors"
                    />
                  </div>
                  {cashError && <p className="text-[12px] font-medium text-error">{cashError}</p>}
                </div>

                {/* Quick Cash Denomination Chips */}
                <div className="flex flex-wrap gap-2">
                  {quickDenominations.map((chip) => {
                    const isSelected = cashReceived === chip.amount;
                    return (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => {
                          setCashError(null);
                          setCashReceived(chip.amount);
                        }}
                        className={`px-3.5 py-2.5 rounded-xl border text-[13px] font-semibold transition-all active:scale-95 tabular-nums ${
                          isSelected
                            ? 'border-primary-container bg-primary-fixed/40 text-primary'
                            : 'border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low'
                        }`}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                </div>

                {/* Calculated Change Box */}
                <div className="bg-surface-container-low border border-outline-variant rounded-xl p-4 flex items-center justify-between">
                  <span className="text-[15px] font-semibold text-on-surface-variant">
                    Kembalian
                  </span>
                  <span
                    id="change-amount"
                    className="text-[22px] font-bold text-primary tabular-nums"
                  >
                    {formatRupiah(changeAmount)}
                  </span>
                </div>
              </section>
            ) : (
              <section
                id="qris-section"
                className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 text-center space-y-3"
              >
                <div className="w-40 h-40 mx-auto bg-surface-container-lowest rounded-xl border border-outline-variant p-3 flex items-center justify-center">
                  {/* Crisp Deterministic QRIS Vector Pattern */}
                  <svg
                    viewBox="0 0 100 100"
                    className="w-full h-full text-on-surface"
                    role="img"
                    aria-label="Kode QRIS LokaKasir"
                  >
                    <rect x="6" y="6" width="26" height="26" rx="3" fill="none" stroke="currentColor" strokeWidth="5" />
                    <rect x="14" y="14" width="10" height="10" fill="currentColor" />
                    <rect x="68" y="6" width="26" height="26" rx="3" fill="none" stroke="currentColor" strokeWidth="5" />
                    <rect x="76" y="14" width="10" height="10" fill="currentColor" />
                    <rect x="6" y="68" width="26" height="26" rx="3" fill="none" stroke="currentColor" strokeWidth="5" />
                    <rect x="14" y="76" width="10" height="10" fill="currentColor" />
                    <rect x="42" y="10" width="8" height="8" fill="currentColor" />
                    <rect x="54" y="14" width="6" height="12" fill="currentColor" />
                    <rect x="40" y="26" width="12" height="6" fill="currentColor" />
                    <rect x="10" y="42" width="14" height="6" fill="currentColor" />
                    <rect x="30" y="40" width="8" height="14" fill="currentColor" />
                    <rect x="44" y="44" width="12" height="12" rx="2" fill="#0f766e" />
                    <rect x="62" y="40" width="10" height="8" fill="currentColor" />
                    <rect x="78" y="42" width="14" height="10" fill="currentColor" />
                    <rect x="42" y="62" width="12" height="8" fill="currentColor" />
                    <rect x="60" y="58" width="8" height="14" fill="currentColor" />
                    <rect x="74" y="62" width="16" height="8" fill="currentColor" />
                    <rect x="42" y="78" width="8" height="14" fill="currentColor" />
                    <rect x="56" y="80" width="14" height="12" fill="currentColor" />
                    <rect x="76" y="78" width="16" height="14" fill="currentColor" />
                  </svg>
                </div>
                <div>
                  <p className="text-[15px] font-semibold text-on-surface">
                    Scan QRIS {store.name}
                  </p>
                  <p className="text-[12px] text-on-surface-variant mt-0.5">
                    Minta pelanggan memindai kode di atas sebesar{' '}
                    <span className="font-semibold text-on-surface tabular-nums">
                      {formatRupiah(totalBill)}
                    </span>
                  </p>
                </div>
              </section>
            )}
          </div>
        </div>
      </main>

      {/* Sticky Bottom CTA */}
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-surface-container-lowest border-t border-outline-variant px-4 py-3 shadow-xs no-print">
        <div className="max-w-md md:max-w-3xl mx-auto space-y-2">
          {submitError && (
            <p className="text-[12px] font-medium text-error text-center">{submitError}</p>
          )}
          <button
            type="button"
            disabled={totalItems === 0 || isSubmitting}
            onClick={handleComplete}
            className="w-full min-h-[48px] h-12 rounded-xl bg-primary-container text-on-primary text-[15px] font-semibold flex items-center justify-center gap-2 hover:bg-primary active:scale-[0.98] disabled:opacity-40 transition-all duration-150 shadow-xs"
          >
            <span>{isSubmitting ? 'Menyimpan Transaksi...' : 'Selesaikan Transaksi'}</span>
            <Check className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Struk Sukses (Success Receipt Modal) */}
      {completedTx && (
        <div
          id="success-modal"
          className="fixed inset-0 z-50 bg-on-surface/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4 print:static print:bg-transparent print:backdrop-blur-none print:block print:p-0"
        >
          <div className="bg-surface-container-lowest w-full max-w-md rounded-t-2xl sm:rounded-2xl p-6 space-y-5 shadow-xl border border-outline-variant/60 print:max-w-none print:rounded-none print:shadow-none print:border-0">
            <div className="text-center space-y-2">
              <div className="w-16 h-16 mx-auto rounded-full bg-primary-fixed/50 flex items-center justify-center">
                <CheckCircle2 className="w-9 h-9 text-primary-container" />
              </div>
              <p className="hidden print:block text-[13px] font-semibold text-on-surface-variant">
                {store.name}
              </p>
              <h3 className="text-[22px] font-bold text-on-surface">Transaksi Berhasil!</h3>
              <p className="text-[12px] text-on-surface-variant tabular-nums">
                Struk #{completedTx.receiptNo} · Hari ini, {completedTx.timeLabel}
              </p>
            </div>

            <div className="bg-surface-container-low rounded-xl border border-outline-variant p-4 space-y-2.5">
              <div className="flex justify-between items-center text-[14px]">
                <span className="text-on-surface-variant">Total Tagihan</span>
                <span className="font-semibold text-on-surface tabular-nums">
                  {formatRupiah(completedTx.total)}
                </span>
              </div>
              <div className="flex justify-between items-center text-[14px]">
                <span className="text-on-surface-variant">Metode</span>
                <span id="receipt-method" className="font-semibold text-on-surface">
                  {completedTx.method === 'tunai' ? 'Tunai' : 'QRIS'}
                </span>
              </div>
              <div className="flex justify-between items-center text-[14px] pt-2 border-t border-outline-variant/60">
                <span className="text-on-surface-variant">Kembalian</span>
                <span
                  id="receipt-change"
                  className="text-[18px] font-bold text-primary tabular-nums"
                >
                  {formatRupiah(completedTx.change ?? 0)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 no-print">
              <button
                type="button"
                onClick={handlePrintReceipt}
                className="min-h-[48px] rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface text-[15px] font-semibold flex items-center justify-center gap-1.5 hover:bg-surface-container-low active:scale-95 transition-all"
              >
                <Printer className="w-5 h-5" />
                <span>Cetak Struk</span>
              </button>
              <button
                type="button"
                onClick={handleNewTransaction}
                className="min-h-[48px] rounded-xl bg-primary-container text-on-primary text-[15px] font-semibold flex items-center justify-center hover:bg-primary active:scale-95 transition-all"
              >
                Transaksi Baru
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
