import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { AlertCircle, ChevronDown, ImagePlus, Trash2, X } from 'lucide-react';
import { ProductCategory } from '../types';
import { compressImageFile } from '../utils/imageUpload';

interface AddProductModalProps {
  onClose: () => void;
  onAddProduct: (payload: {
    name: string;
    price: number;
    stock: number;
    category: ProductCategory;
    imageFile?: File;
  }) => Promise<unknown> | void;
}

export function AddProductModal({ onClose, onAddProduct }: AddProductModalProps) {
  const [name, setName] = useState('');
  const [priceStr, setPriceStr] = useState('15000');
  const [stockStr, setStockStr] = useState('20');
  const [category, setCategory] = useState<ProductCategory>('Minuman');
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | undefined>(undefined);
  const [imageFile, setImageFile] = useState<File | undefined>(undefined);
  const [imageFileName, setImageFileName] = useState<string>('');
  const [imageError, setImageError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedOnce, setSubmittedOnce] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (imagePreviewUrl && imagePreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(imagePreviewUrl);
      }
    };
  }, [imagePreviewUrl]);

  const parsedPrice = parseInt(priceStr || '0', 10) || 0;
  const parsedStock = Math.max(0, parseInt(stockStr || '0', 10) || 0);

  const isPriceInvalid = parsedPrice < 500;
  const isNameInvalid = submittedOnce && name.trim().length === 0;

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageError(null);

    if (!file.type.startsWith('image/')) {
      setImageError('Pilih file gambar yang valid (JPG, PNG, atau WebP).');
      return;
    }

    setIsProcessingImage(true);
    try {
      const compressed = await compressImageFile(file);
      const preview = URL.createObjectURL(compressed);
      setImagePreviewUrl(preview);
      setImageFile(compressed);
      setImageFileName(file.name);
    } catch {
      setImageError('Gagal memproses gambar. Coba gambar lain.');
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleRemoveImage = () => {
    setImagePreviewUrl(undefined);
    setImageFile(undefined);
    setImageFileName('');
    setImageError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmittedOnce(true);
    setSubmitError(null);
    if (name.trim().length === 0 || isPriceInvalid || isProcessingImage || isSubmitting) {
      return;
    }
    setIsSubmitting(true);
    try {
      await onAddProduct({
        name: name.trim(),
        price: parsedPrice,
        stock: parsedStock,
        category,
        imageFile,
      });
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal menyimpan produk.');
    } finally {
      setIsSubmitting(false);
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
        aria-labelledby="modal-add-product-title"
        className="bg-surface-container-lowest w-full max-w-[430px] max-h-[90dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl shadow-2xl border-t sm:border border-outline-variant px-4 pt-3 pb-6 space-y-5 animate-in slide-in-from-bottom-4 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag Handle */}
        <div className="w-10 h-1 bg-outline-variant/60 rounded-full mx-auto sm:hidden" />

        {/* Modal Header */}
        <div className="flex items-center justify-between">
          <h2 id="modal-add-product-title" className="text-[20px] font-semibold text-on-surface">
            Tambah Produk Baru
          </h2>
          <button
            type="button"
            aria-label="Tutup"
            onClick={onClose}
            className="w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container active:scale-95 transition-all duration-150"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Form Fields */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Field 0: Foto Produk Upload + Preview */}
          <div className="space-y-1.5">
            <label
              htmlFor="foto-produk"
              className="block text-[13px] font-semibold text-on-surface"
            >
              Foto Produk
            </label>
            <input
              ref={fileInputRef}
              id="foto-produk"
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="sr-only"
            />

            {imagePreviewUrl ? (
              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-surface-container-low border border-outline-variant">
                <div className="w-20 h-16 rounded-lg overflow-hidden bg-surface-container shrink-0 border border-outline-variant/60">
                  <img
                    src={imagePreviewUrl}
                    alt={name.trim() || 'Preview produk baru'}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-semibold text-on-surface truncate">
                    {imageFileName || 'Foto produk siap disimpan'}
                  </p>
                  <div className="flex items-center gap-3 mt-1.5">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-[12px] font-semibold text-primary hover:underline"
                    >
                      Ganti Foto
                    </button>
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      className="inline-flex items-center gap-1 text-[12px] font-semibold text-error hover:underline"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-3.5 px-3.5 rounded-xl border border-dashed border-outline-variant bg-surface-container-low/60 hover:bg-surface-container-low flex items-center gap-3 text-left transition-colors"
              >
                <div className="w-11 h-11 rounded-lg bg-primary-fixed/60 text-primary flex items-center justify-center shrink-0">
                  <ImagePlus className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-on-surface">
                    {isProcessingImage ? 'Memproses gambar...' : 'Unggah Foto Produk'}
                  </p>
                  <p className="text-[12px] text-on-surface-variant">
                    Format JPG, PNG, atau WebP
                  </p>
                </div>
              </button>
            )}

            {imageError && <p className="text-[12px] text-error">{imageError}</p>}
          </div>

          {/* Field 1: Nama Produk */}
          <div className="space-y-1.5">
            <label
              htmlFor="nama-produk"
              className="block text-[13px] font-semibold text-on-surface"
            >
              Nama Produk
            </label>
            <input
              id="nama-produk"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Es Cendol Dawet"
              className={`w-full h-12 px-3.5 rounded-xl bg-surface-container-lowest border text-[14px] text-on-surface placeholder:text-outline focus:outline-none transition-all ${
                isNameInvalid
                  ? 'border-error focus:border-error focus:ring-2 focus:ring-error-container'
                  : 'border-outline-variant focus:border-primary-container focus:ring-2 focus:ring-primary-fixed'
              }`}
            />
            {isNameInvalid && (
              <p className="text-[12px] text-error">Nama produk wajib diisi</p>
            )}
          </div>

          {/* Field 2: Harga (Rp) */}
          <div className="space-y-1.5">
            <label
              htmlFor="harga-produk"
              className="block text-[13px] font-semibold text-on-surface"
            >
              Harga (Rp)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] font-semibold text-on-surface-variant">
                Rp
              </span>
              <input
                id="harga-produk"
                type="number"
                min={0}
                value={priceStr}
                onChange={(e) => setPriceStr(e.target.value)}
                aria-invalid={isPriceInvalid}
                aria-describedby={isPriceInvalid ? 'harga-error' : undefined}
                className={`w-full h-12 pl-10 pr-10 rounded-xl border text-[14px] text-on-surface tabular-nums focus:outline-none transition-all ${
                  isPriceInvalid
                    ? 'bg-error-container/25 border-error focus:border-error focus:ring-2 focus:ring-error-container'
                    : 'bg-surface-container-lowest border-outline-variant focus:border-primary-container focus:ring-2 focus:ring-primary-fixed'
                }`}
              />
              {isPriceInvalid && (
                <AlertCircle className="w-5 h-5 text-error absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              )}
            </div>
            {isPriceInvalid && (
              <p id="harga-error" className="flex items-center gap-1.5 text-[12px] text-error">
                <span>Harga minimal Rp 500 — periksa kembali angka</span>
              </p>
            )}
          </div>

          {/* Field 3 & 4: Stok Awal & Kategori */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="stok-awal"
                className="block text-[13px] font-semibold text-on-surface"
              >
                Stok Awal
              </label>
              <input
                id="stok-awal"
                type="number"
                min={0}
                value={stockStr}
                onChange={(e) => setStockStr(e.target.value)}
                className="w-full h-12 px-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant text-[14px] text-on-surface tabular-nums focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-fixed transition-all"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="kategori-produk"
                className="block text-[13px] font-semibold text-on-surface"
              >
                Kategori
              </label>
              <div className="relative">
                <select
                  id="kategori-produk"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ProductCategory)}
                  className="w-full h-12 pl-3.5 pr-9 rounded-xl bg-surface-container-lowest border border-outline-variant text-[14px] text-on-surface appearance-none focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-fixed transition-all"
                >
                  <option value="Minuman">Minuman</option>
                  <option value="Makanan">Makanan</option>
                  <option value="Paket">Paket</option>
                  <option value="Snack">Snack</option>
                  <option value="Lainnya">Lainnya</option>
                </select>
                <ChevronDown className="w-5 h-5 text-on-surface-variant absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>

          {submitError && (
            <p className="text-[12px] font-medium text-error">{submitError}</p>
          )}

          {/* Primary CTA */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={isProcessingImage || isSubmitting}
              className="w-full h-12 rounded-xl bg-primary-container text-on-primary text-[15px] font-semibold flex items-center justify-center gap-2 shadow-xs hover:bg-primary active:scale-95 disabled:opacity-60 transition-all duration-150"
            >
              <span>{isSubmitting ? 'Menyimpan...' : 'Simpan Produk'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
