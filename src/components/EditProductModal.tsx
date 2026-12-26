import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { AlertCircle, ChevronDown, ImagePlus, RotateCcw, X } from 'lucide-react';
import { Product, ProductCategory } from '../types';
import { resolveProductImage } from '../data/seed';
import { compressImageFile } from '../utils/imageUpload';
import { ProductImage } from './ProductImage';

interface EditProductModalProps {
  product: Product;
  onClose: () => void;
  onSaveProduct: (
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
}

export function EditProductModal({
  product,
  onClose,
  onSaveProduct,
}: EditProductModalProps) {
  const existingImage = resolveProductImage(product);

  const [name, setName] = useState(product.name);
  const [priceStr, setPriceStr] = useState(String(product.price));
  const [stockStr, setStockStr] = useState(String(product.stock));
  const [category, setCategory] = useState<ProductCategory>(product.category);
  const [available, setAvailable] = useState(product.available && product.stock > 0);
  const [newImagePreviewUrl, setNewImagePreviewUrl] = useState<string | undefined>(undefined);
  const [newImageFile, setNewImageFile] = useState<File | undefined>(undefined);
  const [imageFileName, setImageFileName] = useState<string>('');
  const [imageError, setImageError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedOnce, setSubmittedOnce] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (newImagePreviewUrl && newImagePreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(newImagePreviewUrl);
      }
    };
  }, [newImagePreviewUrl]);

  const parsedPrice = parseInt(priceStr || '0', 10) || 0;
  const parsedStock = Math.max(0, parseInt(stockStr || '0', 10) || 0);

  const isPriceInvalid = parsedPrice < 500;
  const isNameInvalid = submittedOnce && name.trim().length === 0;

  const previewImage = newImagePreviewUrl ?? existingImage;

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
      setNewImagePreviewUrl(preview);
      setNewImageFile(compressed);
      setImageFileName(file.name);
    } catch {
      setImageError('Gagal memproses gambar. Coba gambar lain.');
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleRevertImage = () => {
    setNewImagePreviewUrl(undefined);
    setNewImageFile(undefined);
    setImageFileName('');
    setImageError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleStockChange = (val: string) => {
    setStockStr(val);
    const num = Math.max(0, parseInt(val || '0', 10) || 0);
    if (num === 0) {
      setAvailable(false);
    }
  };

  const handleAvailabilityToggle = () => {
    const next = !available;
    setAvailable(next);
    if (next && parsedStock === 0) {
      setStockStr('1');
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
      await onSaveProduct(product.id, {
        name: name.trim(),
        price: parsedPrice,
        stock: parsedStock,
        category,
        available: parsedStock > 0 ? available : false,
        image: newImageFile ? undefined : existingImage,
        imageFile: newImageFile,
      });
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal menyimpan perubahan.');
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
        aria-labelledby="modal-edit-product-title"
        className="bg-surface-container-lowest w-full max-w-[430px] max-h-[90dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl shadow-2xl border-t sm:border border-outline-variant px-4 pt-3 pb-6 space-y-5 animate-in slide-in-from-bottom-4 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag Handle */}
        <div className="w-10 h-1 bg-outline-variant/60 rounded-full mx-auto sm:hidden" />

        {/* Modal Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 id="modal-edit-product-title" className="text-[20px] font-semibold text-on-surface">
              Edit Produk
            </h2>
            <p className="text-[12px] text-on-surface-variant mt-0.5">
              Perubahan tersimpan permanen tanpa mengubah transaksi lama
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup"
            onClick={onClose}
            className="w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container active:scale-95 transition-all duration-150 shrink-0"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Gambar Produk + Preview */}
          <div className="space-y-1.5">
            <label
              htmlFor="edit-foto-produk"
              className="block text-[13px] font-semibold text-on-surface"
            >
              Foto Produk
            </label>
            <input
              ref={fileInputRef}
              id="edit-foto-produk"
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="sr-only"
            />

            <div className="flex items-center gap-3 p-2.5 rounded-xl bg-surface-container-low border border-outline-variant">
              <div className="w-20 h-16 rounded-lg overflow-hidden bg-surface-container shrink-0 border border-outline-variant/60">
                <ProductImage
                  src={previewImage}
                  alt={name.trim() || product.name}
                  category={category}
                />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-semibold text-on-surface truncate">
                  {isProcessingImage
                    ? 'Memproses gambar...'
                    : newImagePreviewUrl
                    ? imageFileName || 'Foto baru dipilih'
                    : existingImage
                    ? 'Foto saat ini dipertahankan'
                    : 'Belum ada foto produk'}
                </p>
                <div className="flex items-center flex-wrap gap-3 mt-1.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 text-[12px] font-semibold text-primary hover:underline"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>{previewImage ? 'Ganti Foto' : 'Unggah Foto'}</span>
                  </button>
                  {newImagePreviewUrl && (
                    <button
                      type="button"
                      onClick={handleRevertImage}
                      className="inline-flex items-center gap-1 text-[12px] font-semibold text-on-surface-variant hover:text-on-surface hover:underline"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Pakai Foto Lama</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {imageError && <p className="text-[12px] text-error">{imageError}</p>}
          </div>

          {/* Nama Produk */}
          <div className="space-y-1.5">
            <label
              htmlFor="edit-nama-produk"
              className="block text-[13px] font-semibold text-on-surface"
            >
              Nama Produk
            </label>
            <input
              id="edit-nama-produk"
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

          {/* Harga (Rp) */}
          <div className="space-y-1.5">
            <label
              htmlFor="edit-harga-produk"
              className="block text-[13px] font-semibold text-on-surface"
            >
              Harga (Rp)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] font-semibold text-on-surface-variant">
                Rp
              </span>
              <input
                id="edit-harga-produk"
                type="number"
                min={0}
                value={priceStr}
                onChange={(e) => setPriceStr(e.target.value)}
                aria-invalid={isPriceInvalid}
                aria-describedby={isPriceInvalid ? 'edit-harga-error' : undefined}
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
              <p id="edit-harga-error" className="flex items-center gap-1.5 text-[12px] text-error">
                <span>Harga minimal Rp 500 — periksa kembali angka</span>
              </p>
            )}
          </div>

          {/* Stok & Kategori */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="edit-stok-produk"
                className="block text-[13px] font-semibold text-on-surface"
              >
                Jumlah Stok
              </label>
              <input
                id="edit-stok-produk"
                type="number"
                min={0}
                value={stockStr}
                onChange={(e) => handleStockChange(e.target.value)}
                className="w-full h-12 px-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant text-[14px] text-on-surface tabular-nums focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-fixed transition-all"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="edit-kategori-produk"
                className="block text-[13px] font-semibold text-on-surface"
              >
                Kategori
              </label>
              <div className="relative">
                <select
                  id="edit-kategori-produk"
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

          {/* Status Ketersediaan */}
          <div className="flex items-center justify-between p-3.5 rounded-xl bg-surface-container-low border border-outline-variant/80">
            <div>
              <p className="text-[13px] font-semibold text-on-surface">Status Ketersediaan</p>
              <p className="text-[12px] text-on-surface-variant">
                {available && parsedStock > 0
                  ? 'Aktif dijual di halaman Kasir'
                  : 'Ditandai habis sementara'}
              </p>
            </div>
            <label className="flex items-center gap-2 cursor-pointer select-none min-h-[36px]">
              <span
                className={`text-[13px] font-semibold ${
                  available && parsedStock > 0 ? 'text-primary' : 'text-on-surface-variant'
                }`}
              >
                {available && parsedStock > 0 ? 'Tersedia' : 'Habis'}
              </span>
              <input
                type="checkbox"
                checked={available && parsedStock > 0}
                onChange={handleAvailabilityToggle}
                className="sr-only"
              />
              <div
                className={`w-11 h-6 rounded-full relative transition-colors duration-200 ${
                  available && parsedStock > 0 ? 'bg-primary-container' : 'bg-outline-variant'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-surface-container-lowest shadow-xs absolute top-0.5 left-0.5 transition-transform duration-200 ${
                    available && parsedStock > 0 ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </div>
            </label>
          </div>

          {submitError && (
            <p className="text-[12px] font-medium text-error">{submitError}</p>
          )}

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-12 rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface text-[15px] font-semibold hover:bg-surface-container active:scale-95 transition-all duration-150"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isProcessingImage || isSubmitting}
              className="h-12 rounded-xl bg-primary-container text-on-primary text-[15px] font-semibold shadow-xs hover:bg-primary active:scale-95 disabled:opacity-60 transition-all duration-150"
            >
              {isSubmitting ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
