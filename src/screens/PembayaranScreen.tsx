import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  Check,
  CheckCircle2,
  Loader2,
  Maximize2,
  Printer,
  QrCode,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { formatRupiah } from '../data/seed';
import { PaymentMethod, Product, QrisConfig, StoreInfo, Transaction } from '../types';

function createClientRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

interface PembayaranScreenProps {
  store: StoreInfo;
  qrisConfig: QrisConfig | null;
  products: Product[];
  cart: Record<string, number>;
  onBackToPos: () => void;
  onOpenQrisSettings: () => void;
  onRefreshQrisConfig: () => Promise<QrisConfig>;
  onCompleteOrder: (
    method: PaymentMethod,
    options?: {
      cashReceived?: number;
      clientRequestId?: string;
      qrisConfirmed?: boolean;
    }
  ) => Promise<Transaction>;
  onFinishAndNewTransaction: (toastMessage: string) => void;
}

export function PembayaranScreen({
  store,
  qrisConfig,
  products,
  cart,
  onBackToPos,
  onOpenQrisSettings,
  onRefreshQrisConfig,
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

  // State khusus alur QRIS statis yang aman
  const [qrisVerified, setQrisVerified] = useState(false);
  const [showZoomQris, setShowZoomQris] = useState(false);
  const [showConfirmQrisModal, setShowConfirmQrisModal] = useState(false);
  const [qrisImgFailed, setQrisImgFailed] = useState(false);
  const [isLoadingQris, setIsLoadingQris] = useState(false);

  // Idempotency key unik per sesi pesanan untuk mencegah transaksi tercatat dua kali
  const clientRequestIdRef = useRef<string>(createClientRequestId());
  const cartSignature = useMemo(
    () =>
      orderItems
        .map((i) => `${i.product.id}:${i.qty}:${i.product.price}`)
        .join('|'),
    [orderItems]
  );
  useEffect(() => {
    clientRequestIdRef.current = createClientRequestId();
  }, [cartSignature]);

  useEffect(() => {
    setQrisImgFailed(false);
    setQrisVerified(false);
  }, [qrisConfig?.imageUrl]);

  useEffect(() => {
    if (method === 'qris') {
      setIsLoadingQris(true);
      onRefreshQrisConfig()
        .catch(() => {
          // Gunakan state terakhir bila server sementara sibuk
        })
        .finally(() => {
          setIsLoadingQris(false);
        });
    }
  }, [method, onRefreshQrisConfig]);

  const changeAmount = Math.max(0, cashReceived - totalBill);
  const isQrisReady = Boolean(qrisConfig?.configured && qrisConfig.imageUrl && !qrisImgFailed);
  const merchantDisplayName = qrisConfig?.merchantName || store.name;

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

  const executeOrderSubmission = async () => {
    if (totalItems === 0 || isSubmitting) return;
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      const tx = await onCompleteOrder(method, {
        cashReceived: method === 'tunai' ? cashReceived : undefined,
        clientRequestId: clientRequestIdRef.current,
        qrisConfirmed: method === 'qris' ? true : undefined,
      });
      setShowConfirmQrisModal(false);
      setShowZoomQris(false);
      setCompletedTx(tx);
    } catch (err) {
      setShowConfirmQrisModal(false);
      setSubmitError(
        err instanceof Error ? err.message : 'Gagal menyimpan transaksi ke server.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCompleteClick = async () => {
    if (totalItems === 0 || isSubmitting) return;
    setSubmitError(null);

    if (method === 'tunai') {
      if (cashReceived < totalBill) {
        setCashError(`Uang diterima kurang ${formatRupiah(totalBill - cashReceived)}`);
        return;
      }
      await executeOrderSubmission();
      return;
    }

    // Alur QRIS statis: tidak boleh langsung berhasil tanpa QRIS & konfirmasi manual kasir
    if (!isQrisReady) {
      setSubmitError(
        'QRIS merchant belum dikonfigurasi. Unggah gambar QRIS terlebih dahulu atau pilih metode Tunai.'
      );
      return;
    }
    if (!qrisVerified) {
      setSubmitError(
        'Centang konfirmasi verifikasi pembayaran QRIS setelah dana masuk terlebih dahulu.'
      );
      return;
    }
    setShowConfirmQrisModal(true);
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

  const isCtaDisabled =
    totalItems === 0 ||
    isSubmitting ||
    (method === 'qris' && (!isQrisReady || !qrisVerified || isLoadingQris));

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
      <main className="flex-1 w-full max-w-md md:max-w-3xl mx-auto px-4 md:px-6 pt-5 pb-32 no-print">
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

          {/* Payment Method + Detail Section */}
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
                    setSubmitError(null);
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
                    setSubmitError(null);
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
                  <span className="text-[12px] text-on-surface-variant mt-0.5">
                    Scan QRIS resmi
                  </span>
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
            ) : isLoadingQris ? (
              <section
                id="qris-section"
                className="bg-surface-container-lowest border border-outline-variant rounded-xl p-8 text-center space-y-2"
              >
                <Loader2 className="w-7 h-7 text-primary animate-spin mx-auto" />
                <p className="text-[13px] font-medium text-on-surface-variant">
                  Memuat QRIS merchant...
                </p>
              </section>
            ) : !isQrisReady ? (
              <section
                id="qris-section"
                className="bg-surface-container-lowest border border-secondary-fixed-dim rounded-xl p-5 space-y-4"
              >
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-xl bg-secondary-fixed text-secondary flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-[16px] font-bold text-on-surface">
                      {qrisImgFailed
                        ? 'Gambar QRIS Gagal Dimuat'
                        : 'QRIS Belum Dikonfigurasi'}
                    </h3>
                    <p className="text-[13px] text-on-surface-variant leading-relaxed">
                      {qrisImgFailed
                        ? 'File gambar QRIS merchant tidak dapat diakses dari server. Unggah ulang gambar QRIS resmi Anda melalui pengaturan.'
                        : 'Untuk keamanan dan keabsahan transaksi, LokaKasir tidak menampilkan kode QR palsu. Silakan unggah gambar QRIS resmi milik toko terlebih dahulu.'}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={onOpenQrisSettings}
                    className="h-11 px-4 rounded-xl bg-primary-container text-on-primary text-[14px] font-semibold flex items-center justify-center gap-2 hover:bg-primary active:scale-95 transition-all"
                  >
                    <Settings className="w-4 h-4" />
                    <span>Unggah QRIS Sekarang</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMethod('tunai');
                      setSubmitError(null);
                    }}
                    className="h-11 px-4 rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface text-[14px] font-semibold hover:bg-surface-container-low active:scale-95 transition-all"
                  >
                    Gunakan Tunai
                  </button>
                </div>
              </section>
            ) : (
              <section
                id="qris-section"
                className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 sm:p-5 space-y-4"
              >
                {/* Header info toko & mode */}
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-outline-variant/60">
                  <div className="min-w-0">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary-fixed/60 text-primary text-[11px] font-semibold mb-1.5">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>QRIS Statis • Verifikasi Manual</span>
                    </div>
                    <h3 className="text-[16px] font-bold text-on-surface truncate">
                      {merchantDisplayName}
                    </h3>
                    {qrisConfig?.nmid && (
                      <p className="text-[11px] text-on-surface-variant tabular-nums">
                        NMID: {qrisConfig.nmid}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={onOpenQrisSettings}
                    title="Ubah pengaturan QRIS"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-outline-variant text-[12px] font-semibold text-on-surface-variant hover:text-primary hover:border-primary/40 active:scale-95 transition-all shrink-0"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    <span>Atur</span>
                  </button>
                </div>

                {/* Total tagihan menonjol */}
                <div className="bg-primary-fixed/25 border border-primary-fixed-dim/80 rounded-xl px-4 py-3 text-center">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
                    Total yang Harus Dibayar
                  </p>
                  <p className="text-[26px] leading-tight font-bold text-on-surface tabular-nums mt-0.5">
                    {formatRupiah(totalBill)}
                  </p>
                </div>

                {/* Gambar QRIS Merchant Asli */}
                <div className="space-y-2.5 text-center">
                  <div className="bg-white rounded-xl border border-outline-variant p-3 inline-flex items-center justify-center max-w-full shadow-xs">
                    <img
                      src={qrisConfig?.imageUrl ?? ''}
                      alt={`QRIS ${merchantDisplayName}`}
                      onError={() => setQrisImgFailed(true)}
                      className="w-56 sm:w-64 max-h-72 object-contain mx-auto select-none"
                    />
                  </div>
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowZoomQris(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-outline-variant bg-surface-container-low text-on-surface text-[13px] font-semibold hover:bg-surface-container active:scale-95 transition-all"
                    >
                      <Maximize2 className="w-4 h-4 text-primary" />
                      <span>Perbesar QRIS</span>
                    </button>
                  </div>
                </div>

                {/* Instruksi pelanggan & kasir */}
                <div className="bg-surface-container-low/80 border border-outline-variant/60 rounded-xl p-3.5 space-y-1.5 text-[12px] text-on-surface-variant">
                  <p className="font-semibold text-on-surface">Petunjuk Pembayaran:</p>
                  <ol className="list-decimal list-inside space-y-1 leading-relaxed">
                    <li>
                      Minta pelanggan memindai QRIS di atas melalui aplikasi e-wallet atau
                      mobile banking.
                    </li>
                    <li>
                      Pastikan pelanggan menyelesaikan pembayaran sebesar{' '}
                      <strong className="text-on-surface tabular-nums">
                        {formatRupiah(totalBill)}
                      </strong>
                      .
                    </li>
                    <li>
                      Periksa notifikasi dana masuk di aplikasi merchant atau bukti pembayaran
                      yang valid sebelum melakukan konfirmasi.
                    </li>
                  </ol>
                </div>

                {/* Kotak centang konfirmasi manual kasir */}
                <label className="flex items-start gap-3 p-3.5 rounded-xl border border-primary/30 bg-primary-fixed/15 cursor-pointer select-none">
                  <input
                    id="qris-confirm-checkbox"
                    type="checkbox"
                    checked={qrisVerified}
                    onChange={(e) => {
                      setQrisVerified(e.target.checked);
                      setSubmitError(null);
                    }}
                    className="mt-0.5 w-5 h-5 rounded accent-primary-container shrink-0 cursor-pointer"
                  />
                  <span className="text-[13px] text-on-surface leading-snug">
                    Saya sudah memeriksa dan memverifikasi bahwa pembayaran QRIS sebesar{' '}
                    <strong className="tabular-nums text-primary">
                      {formatRupiah(totalBill)}
                    </strong>{' '}
                    telah berhasil masuk.
                  </span>
                </label>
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
            disabled={isCtaDisabled}
            onClick={handleCompleteClick}
            className="w-full min-h-[48px] h-12 rounded-xl bg-primary-container text-on-primary text-[15px] font-semibold flex items-center justify-center gap-2 hover:bg-primary active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-150 shadow-xs"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Menyimpan Transaksi...</span>
              </>
            ) : method === 'qris' ? (
              <>
                <span>Konfirmasi Pembayaran QRIS</span>
                <Check className="w-5 h-5" />
              </>
            ) : (
              <>
                <span>Selesaikan Transaksi</span>
                <Check className="w-5 h-5" />
              </>
            )}
          </button>
        </div>
      </div>

      {/* Modal Perbesar QRIS */}
      {showZoomQris && isQrisReady && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/80 backdrop-blur-sm flex items-center justify-center p-4 no-print"
          onClick={() => setShowZoomQris(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="QRIS Diperbesar"
            className="bg-surface-container-lowest w-full max-w-md rounded-2xl p-5 shadow-2xl space-y-4 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 text-left">
              <div className="min-w-0">
                <h3 className="text-[18px] font-bold text-on-surface truncate">
                  {merchantDisplayName}
                </h3>
                <p className="text-[12px] text-on-surface-variant">
                  Arahkan kamera pelanggan ke kode QRIS
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup tampilan besar QRIS"
                onClick={() => setShowZoomQris(false)}
                className="w-10 h-10 -mr-1 -mt-1 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-primary-fixed/30 border border-primary-fixed-dim rounded-xl py-2.5 px-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
                Total Tagihan
              </p>
              <p className="text-[28px] font-bold text-on-surface tabular-nums">
                {formatRupiah(totalBill)}
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-outline-variant p-4 flex items-center justify-center">
              <img
                src={qrisConfig?.imageUrl ?? ''}
                alt={`QRIS ${merchantDisplayName} diperbesar`}
                className="w-full max-w-[320px] max-h-[55vh] object-contain mx-auto"
              />
            </div>

            {qrisConfig?.nmid && (
              <p className="text-[12px] text-on-surface-variant tabular-nums">
                NMID: {qrisConfig.nmid}
              </p>
            )}

            <button
              type="button"
              onClick={() => setShowZoomQris(false)}
              className="w-full h-11 rounded-xl bg-primary-container text-on-primary text-[14px] font-semibold hover:bg-primary active:scale-95 transition-all"
            >
              Selesai Memindai
            </button>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Akhir Pembayaran QRIS */}
      {showConfirmQrisModal && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/60 backdrop-blur-[2px] flex items-center justify-center p-4 no-print"
          onClick={() => !isSubmitting && setShowConfirmQrisModal(false)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-qris-title"
            className="bg-surface-container-lowest w-full max-w-sm rounded-2xl shadow-2xl border border-outline-variant p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-11 h-11 rounded-xl bg-primary-fixed/60 text-primary flex items-center justify-center">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h3 id="confirm-qris-title" className="text-[18px] font-bold text-on-surface">
                Konfirmasi Pembayaran QRIS?
              </h3>
              <p className="text-[13px] text-on-surface-variant leading-relaxed">
                Pastikan pembayaran sebesar{' '}
                <strong className="text-on-surface tabular-nums">
                  {formatRupiah(totalBill)}
                </strong>{' '}
                sudah benar-benar masuk ke rekening merchant{' '}
                <strong className="text-on-surface">{merchantDisplayName}</strong>. Setelah
                dikonfirmasi, transaksi akan dicatat dan stok produk dikurangi otomatis.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setShowConfirmQrisModal(false)}
                className="h-11 rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface text-[14px] font-semibold hover:bg-surface-container"
              >
                Periksa Lagi
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={executeOrderSubmission}
                className="h-11 rounded-xl bg-primary-container text-on-primary text-[14px] font-semibold flex items-center justify-center gap-1.5 hover:bg-primary disabled:opacity-60"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{isSubmitting ? 'Menyimpan...' : 'Ya, Sudah Masuk'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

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
              {completedTx.method === 'qris' ? (
                <div className="flex justify-between items-center text-[14px] pt-2 border-t border-outline-variant/60">
                  <span className="text-on-surface-variant">Status Verifikasi</span>
                  <span className="font-semibold text-primary">Terverifikasi Manual</span>
                </div>
              ) : (
                <div className="flex justify-between items-center text-[14px] pt-2 border-t border-outline-variant/60">
                  <span className="text-on-surface-variant">Kembalian</span>
                  <span
                    id="receipt-change"
                    className="text-[18px] font-bold text-primary tabular-nums"
                  >
                    {formatRupiah(completedTx.change ?? 0)}
                  </span>
                </div>
              )}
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
