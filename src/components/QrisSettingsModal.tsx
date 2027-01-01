import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ImagePlus,
  Loader2,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { QrisConfig, StoreInfo } from '../types';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const ALLOWED_EXT_RE = /\.(jpe?g|png|webp)$/i;
const MAX_QRIS_BYTES = 5 * 1024 * 1024;

interface QrisSettingsModalProps {
  store: StoreInfo;
  qrisConfig: QrisConfig | null;
  onClose: () => void;
  onSaveQris: (payload: {
    file?: File;
    merchantName?: string;
    nmid?: string;
  }) => Promise<QrisConfig>;
  onDeleteQris: () => Promise<QrisConfig>;
  onShowToast: (msg: string) => void;
}

export function QrisSettingsModal({
  store,
  qrisConfig,
  onClose,
  onSaveQris,
  onDeleteQris,
  onShowToast,
}: QrisSettingsModalProps) {
  const [merchantName, setMerchantName] = useState(
    qrisConfig?.merchantName || store.name || ''
  );
  const [nmid, setNmid] = useState(qrisConfig?.nmid || '');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setMerchantName(qrisConfig?.merchantName || store.name || '');
    setNmid(qrisConfig?.nmid || '');
  }, [qrisConfig, store.name]);

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const savedImageUrl = qrisConfig?.configured ? qrisConfig.imageUrl : null;
  const activePreviewUrl = previewUrl || savedImageUrl;

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileError(null);
    setSubmitError(null);

    if (!ALLOWED_TYPES.has(file.type.toLowerCase()) && !ALLOWED_EXT_RE.test(file.name)) {
      setFileError('Format gambar QRIS harus JPG, JPEG, PNG, atau WebP.');
      e.target.value = '';
      return;
    }

    if (file.size === 0) {
      setFileError('File gambar kosong. Pilih file QRIS yang valid.');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_QRIS_BYTES) {
      setFileError('Ukuran gambar QRIS maksimal 5 MB.');
      e.target.value = '';
      return;
    }

    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }

    const nextPreview = URL.createObjectURL(file);
    setSelectedFile(file);
    setPreviewUrl(nextPreview);
  };

  const handleCancelNewFile = () => {
    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl(null);
    setFileError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!selectedFile && !savedImageUrl) {
      setFileError('Silakan unggah gambar QRIS resmi milik merchant terlebih dahulu.');
      return;
    }

    setIsSaving(true);
    try {
      await onSaveQris({
        file: selectedFile ?? undefined,
        merchantName: merchantName.trim() || store.name,
        nmid: nmid.trim(),
      });
      onShowToast(
        selectedFile
          ? 'Gambar QRIS merchant berhasil disimpan'
          : 'Informasi QRIS merchant berhasil diperbarui'
      );
      handleCancelNewFile();
      onClose();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Gagal menyimpan pengaturan QRIS.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    setIsDeleting(true);
    setSubmitError(null);
    try {
      await onDeleteQris();
      handleCancelNewFile();
      setShowConfirmDelete(false);
      onShowToast('Gambar QRIS merchant berhasil dihapus');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal menghapus gambar QRIS.');
      setShowConfirmDelete(false);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-on-surface/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="qris-settings-title"
        className="bg-surface-container-lowest w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl shadow-2xl border border-outline-variant p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-fixed/70 text-primary flex items-center justify-center shrink-0">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h2 id="qris-settings-title" className="text-[18px] font-bold text-on-surface">
                Pengaturan QRIS Merchant
              </h2>
              <p className="text-[12px] text-on-surface-variant">
                Gunakan kode QRIS resmi toko agar dapat dipindai pelanggan
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup pengaturan QRIS"
            onClick={onClose}
            className="w-9 h-9 -mr-1 -mt-1 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status Indicator */}
        <div
          className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-[12px] font-semibold ${
            savedImageUrl
              ? 'bg-primary-fixed/30 border-primary-fixed-dim text-primary'
              : 'bg-secondary-fixed/50 border-secondary-fixed-dim text-on-secondary-fixed-variant'
          }`}
        >
          {savedImageUrl ? (
            <>
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>QRIS Aktif • Mode QRIS Statis (konfirmasi manual kasir)</span>
            </>
          ) : (
            <>
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>QRIS belum dikonfigurasi — unggah gambar QRIS resmi Anda</span>
            </>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Upload & Preview Area */}
          <div className="space-y-2">
            <label
              htmlFor="qris-file-input"
              className="block text-[13px] font-semibold text-on-surface"
            >
              Gambar QRIS Merchant
            </label>
            <input
              ref={fileInputRef}
              id="qris-file-input"
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="sr-only"
            />

            {activePreviewUrl ? (
              <div className="bg-surface-container-low border border-outline-variant rounded-xl p-3.5 space-y-3">
                <div className="bg-white rounded-xl border border-outline-variant/60 p-3 flex items-center justify-center">
                  <img
                    src={activePreviewUrl}
                    alt="Preview QRIS Merchant"
                    className="max-h-60 w-auto object-contain rounded"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="text-on-surface-variant truncate">
                    {selectedFile
                      ? `Siap disimpan: ${selectedFile.name}`
                      : qrisConfig?.imageName || 'QRIS tersimpan di server'}
                  </span>
                  {selectedFile && (
                    <span className="text-primary font-semibold shrink-0">Preview Baru</span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 min-h-[40px] px-3 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-surface-container active:scale-95 transition-all"
                  >
                    <ImagePlus className="w-4 h-4 text-primary" />
                    <span>Ganti Gambar</span>
                  </button>
                  {selectedFile && savedImageUrl && (
                    <button
                      type="button"
                      onClick={handleCancelNewFile}
                      className="min-h-[40px] px-3 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface-variant text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-surface-container active:scale-95 transition-all"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Batal Ganti</span>
                    </button>
                  )}
                  {savedImageUrl && !selectedFile && (
                    <button
                      type="button"
                      onClick={() => setShowConfirmDelete(true)}
                      className="min-h-[40px] px-3 rounded-lg border border-error/30 bg-error-container/40 text-error text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-error-container/70 active:scale-95 transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Hapus QRIS</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-7 px-4 rounded-xl border-2 border-dashed border-outline-variant bg-surface-container-low/60 hover:bg-surface-container-low flex flex-col items-center justify-center gap-2 text-center transition-colors"
              >
                <div className="w-12 h-12 rounded-xl bg-primary-fixed/60 text-primary flex items-center justify-center">
                  <ImagePlus className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-[14px] font-semibold text-on-surface">
                    Unggah Gambar QRIS Resmi
                  </p>
                  <p className="text-[12px] text-on-surface-variant mt-0.5">
                    Format JPG, JPEG, PNG, atau WebP • Maksimal 5 MB
                  </p>
                </div>
              </button>
            )}

            {fileError && <p className="text-[12px] font-medium text-error">{fileError}</p>}
            <p className="text-[11px] text-on-surface-variant leading-relaxed">
              Tip: Unggah gambar asli yang tajam (tanpa terpotong atau buram) agar mudah dipindai
              oleh kamera aplikasi pembayaran pelanggan.
            </p>
          </div>

          {/* Merchant Name */}
          <div className="space-y-1.5">
            <label
              htmlFor="qris-merchant-name"
              className="block text-[13px] font-semibold text-on-surface"
            >
              Nama Merchant (Opsional)
            </label>
            <input
              id="qris-merchant-name"
              type="text"
              value={merchantName}
              onChange={(e) => setMerchantName(e.target.value)}
              placeholder={store.name}
              maxLength={150}
              className="w-full h-11 px-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant text-[14px] text-on-surface placeholder:text-outline focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-fixed transition-all"
            />
          </div>

          {/* NMID */}
          <div className="space-y-1.5">
            <label
              htmlFor="qris-nmid"
              className="block text-[13px] font-semibold text-on-surface"
            >
              NMID Merchant (Opsional)
            </label>
            <input
              id="qris-nmid"
              type="text"
              value={nmid}
              onChange={(e) => setNmid(e.target.value)}
              placeholder="Contoh: ID1020304050607"
              maxLength={64}
              className="w-full h-11 px-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant text-[14px] text-on-surface placeholder:text-outline focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-fixed transition-all"
            />
          </div>

          {/* Future dynamic QRIS readiness info */}
          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-surface-container-low/80 border border-outline-variant/50 text-[11px] text-on-surface-variant leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-primary shrink-0 mt-0.5" />
            <p>
              Saat ini menggunakan <strong className="text-on-surface">QRIS Statis</strong> —
              kasir melakukan konfirmasi manual setelah memverifikasi dana masuk di aplikasi
              merchant. Struktur database sudah disiapkan untuk integrasi QRIS dinamis melalui
              payment gateway resmi di kemudian hari.
            </p>
          </div>

          {submitError && (
            <p className="text-[12px] font-medium text-error">{submitError}</p>
          )}

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-12 rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface text-[14px] font-semibold hover:bg-surface-container active:scale-95 transition-all"
            >
              Tutup
            </button>
            <button
              type="submit"
              disabled={isSaving || isDeleting || (!selectedFile && !savedImageUrl)}
              className="h-12 rounded-xl bg-primary-container text-on-primary text-[14px] font-semibold flex items-center justify-center gap-2 hover:bg-primary active:scale-95 disabled:opacity-50 transition-all shadow-xs"
            >
              {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{isSaving ? 'Menyimpan...' : 'Simpan QRIS'}</span>
            </button>
          </div>
        </form>

        {/* Confirm Delete Sub-Modal */}
        {showConfirmDelete && (
          <div
            className="fixed inset-0 z-[60] bg-on-surface/60 backdrop-blur-[2px] flex items-center justify-center p-4"
            onClick={() => setShowConfirmDelete(false)}
          >
            <div
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="confirm-delete-qris-title"
              className="bg-surface-container-lowest w-full max-w-sm rounded-2xl shadow-2xl border border-outline-variant p-5 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-11 h-11 rounded-xl bg-error-container text-error flex items-center justify-center">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h3
                  id="confirm-delete-qris-title"
                  className="text-[17px] font-semibold text-on-surface"
                >
                  Hapus gambar QRIS?
                </h3>
                <p className="text-[13px] text-on-surface-variant leading-relaxed">
                  Gambar QRIS akan dihapus dari server dan pembayaran QRIS di halaman Kasir
                  tidak dapat digunakan sampai Anda mengunggah gambar QRIS baru. Transaksi QRIS
                  lama tetap aman di riwayat.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setShowConfirmDelete(false)}
                  className="h-11 rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface text-[14px] font-semibold hover:bg-surface-container"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleConfirmDelete}
                  className="h-11 rounded-xl bg-error text-on-error text-[14px] font-semibold flex items-center justify-center gap-1.5 hover:opacity-95 disabled:opacity-60"
                >
                  {isDeleting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{isDeleting ? 'Menghapus...' : 'Ya, Hapus'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
