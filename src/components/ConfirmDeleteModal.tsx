import { Archive, Trash2, X } from 'lucide-react';
import { Product } from '../types';
import { ARCHIVE_RETENTION_DAYS } from '../store/usePosStore';

interface ConfirmDeleteModalProps {
  product: Product;
  mode?: 'archive' | 'permanent';
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDeleteModal({
  product,
  mode = 'archive',
  onCancel,
  onConfirm,
}: ConfirmDeleteModalProps) {
  const isPermanent = mode === 'permanent';

  return (
    <div
      className="fixed inset-0 z-50 bg-on-surface/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onCancel}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="modal-delete-product-title"
        aria-describedby="modal-delete-product-desc"
        className="bg-surface-container-lowest w-full max-w-sm rounded-2xl shadow-2xl border border-outline-variant p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="w-11 h-11 rounded-xl bg-error-container text-error flex items-center justify-center shrink-0">
            {isPermanent ? <Trash2 className="w-5 h-5" /> : <Archive className="w-5 h-5" />}
          </div>
          <button
            type="button"
            aria-label="Tutup konfirmasi"
            onClick={onCancel}
            className="w-9 h-9 -mr-1 -mt-1 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-1.5">
          <h2
            id="modal-delete-product-title"
            className="text-[18px] font-semibold text-on-surface"
          >
            {isPermanent ? 'Hapus permanen produk?' : 'Hapus produk ini?'}
          </h2>
          {isPermanent ? (
            <p
              id="modal-delete-product-desc"
              className="text-[13px] text-on-surface-variant leading-relaxed"
            >
              <strong className="text-on-surface">{product.name}</strong> akan dihapus permanen
              dari daftar arsip dan tidak dapat dikembalikan. Riwayat transaksi serta laporan
              penjualan lama tetap aman tersimpan.
            </p>
          ) : (
            <p
              id="modal-delete-product-desc"
              className="text-[13px] text-on-surface-variant leading-relaxed"
            >
              <strong className="text-on-surface">{product.name}</strong> akan dipindahkan ke{' '}
              <strong className="text-on-surface">Diarsipkan</strong> dan tidak lagi muncul di
              halaman Kasir. Produk arsip otomatis dihapus permanen setelah{' '}
              <span className="tabular-nums font-semibold text-on-surface">
                {ARCHIVE_RETENTION_DAYS} hari
              </span>
              , sementara riwayat transaksi dan laporan lama tetap aman.
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="h-11 rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface text-[14px] font-semibold hover:bg-surface-container active:scale-95 transition-all"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-11 rounded-xl bg-error text-on-error text-[14px] font-semibold hover:opacity-95 active:scale-95 transition-all shadow-xs"
          >
            {isPermanent ? 'Hapus Permanen' : 'Ya, Hapus'}
          </button>
        </div>
      </div>
    </div>
  );
}
