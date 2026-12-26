import { Product, StoreInfo, Transaction } from '../types';

export const INITIAL_STORE: StoreInfo = {
  name: 'Kedai Ibu Ratna',
  phone: '0812-3456-7890',
  isOpen: true,
};

export const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'prod-ayam-geprek',
    name: 'Ayam Geprek',
    price: 18000,
    stock: 12,
    category: 'Makanan',
    available: true,
    image: '/src/assets/images/ayam_geprek_1797313082692.jpg',
  },
  {
    id: 'prod-nasi-goreng',
    name: 'Nasi Goreng Spesial',
    price: 15000,
    stock: 18,
    category: 'Makanan',
    available: true,
    image: '/src/assets/images/nasi_goreng_1797313082235.jpg',
  },
  {
    id: 'prod-es-teh',
    name: 'Es Teh Manis',
    price: 5000,
    stock: 34,
    category: 'Minuman',
    available: true,
    image: '/src/assets/images/es_teh_manis_1797313082877.jpg',
  },
  {
    id: 'prod-bakso-kuah',
    name: 'Bakso Kuah',
    price: 15000,
    stock: 9,
    category: 'Makanan',
    available: true,
    image: '/src/assets/images/bakso_kuah_1797313083246.jpg',
  },
  {
    id: 'prod-paket-geprek',
    name: 'Paket Hemat Geprek',
    price: 21000,
    stock: 15,
    category: 'Paket',
    available: true,
    image: '/src/assets/images/paket_hemat_geprek_1797314947446.jpg',
  },
  {
    id: 'prod-es-jeruk',
    name: 'Es Jeruk Segar',
    price: 7000,
    stock: 22,
    category: 'Minuman',
    available: true,
    image: '/src/assets/images/es_jeruk_segar_1797313084136.jpg',
  },
  {
    id: 'prod-kopi-susu',
    name: 'Es Kopi Susu Gula Aren',
    price: 18000,
    stock: 24,
    category: 'Minuman',
    available: true,
    image: '/src/assets/images/kopi_susu_aren_1797313084213.jpg',
  },
  {
    id: 'prod-geprek-matah',
    name: 'Ayam Geprek Sambal Matah',
    price: 22000,
    stock: 4,
    category: 'Makanan',
    available: true,
    image: '/src/assets/images/geprek_sambal_matah_1797314947203.jpg',
  },
  {
    id: 'prod-bakso-urat',
    name: 'Bakso Urat Komplit',
    price: 20000,
    stock: 3,
    category: 'Makanan',
    available: true,
    image: '/src/assets/images/bakso_urat_komplit_1797314947410.jpg',
  },
  {
    id: 'prod-mie-ayam',
    name: 'Mie Ayam Jamur',
    price: 17000,
    stock: 0,
    category: 'Makanan',
    available: false,
    image: '/src/assets/images/mie_ayam_jamur_1797314947500.jpg',
  },
  {
    id: 'prod-es-teh-jumbo',
    name: 'Es Teh Manis Jumbo',
    price: 6000,
    stock: 45,
    category: 'Minuman',
    available: true,
    image: '/src/assets/images/es_teh_jumbo_1797314946691.jpg',
  },
];

export function resolveProductImage(
  product: Pick<Product, 'image' | 'imageUrl' | 'imagePath'>
): string | undefined {
  const raw = (product.image || product.imageUrl || product.imagePath || '').trim();
  if (!raw) return undefined;
  if (
    raw.startsWith('data:') ||
    raw.startsWith('blob:') ||
    raw.startsWith('http://') ||
    raw.startsWith('https://') ||
    raw.startsWith('/')
  ) {
    return raw;
  }
  return `/${raw}`;
}

// Initial cart matches Screen 3 & Screen 4: 3 Item • Rp 48.000
export const INITIAL_CART: Record<string, number> = {
  'prod-ayam-geprek': 1,
  'prod-nasi-goreng': 1,
  'prod-bakso-kuah': 1,
};

export const INITIAL_TRANSACTIONS: Transaction[] = [
  {
    id: 'tx-103',
    receiptNo: 'LK-20250515-032',
    timeLabel: '14:25 WIB',
    timestamp: Date.now() - 15 * 60 * 1000,
    method: 'qris',
    total: 45000,
    summaryText: 'Nasi Goreng Spesial, Es Teh Manis',
    items: [
      { productId: 'prod-nasi-goreng', name: 'Nasi Goreng Spesial', price: 15000, qty: 2, category: 'Makanan' },
      { productId: 'prod-es-teh', name: 'Es Teh Manis', price: 5000, qty: 3, category: 'Minuman' },
    ],
  },
  {
    id: 'tx-102',
    receiptNo: 'LK-20250515-031',
    timeLabel: '14:10 WIB',
    timestamp: Date.now() - 30 * 60 * 1000,
    method: 'tunai',
    total: 68000,
    cashReceived: 100000,
    change: 32000,
    summaryText: 'Ayam Bakar Madu (2), Jeruk Hangat',
    items: [
      { productId: 'prod-ayam-geprek', name: 'Ayam Bakar Madu', price: 27000, qty: 2, category: 'Makanan' },
      { productId: 'prod-es-jeruk', name: 'Jeruk Hangat', price: 14000, qty: 1, category: 'Minuman' },
    ],
  },
  {
    id: 'tx-101',
    receiptNo: 'LK-20250515-030',
    timeLabel: '13:48 WIB',
    timestamp: Date.now() - 52 * 60 * 1000,
    method: 'qris',
    total: 32000,
    summaryText: 'Kopi Susu Gula Aren, Pisang Goreng',
    items: [
      { productId: 'prod-kopi-susu', name: 'Es Kopi Susu Gula Aren', price: 18000, qty: 1, category: 'Minuman' },
      { productId: 'prod-pisang', name: 'Pisang Goreng', price: 14000, qty: 1, category: 'Snack' },
    ],
  },
];

// Baseline daily summary matching Screen 2 (32 transaksi, Rp 1.450.000: Tunai Rp 850.000, QRIS Rp 600.000)
// Plus historical baselines for 7-hari and bulan-ini in Screen 6
export const HISTORICAL_REPORT_BASELINES = {
  'hari-ini': {
    subtitle: 'Hari Ini • Shift Pagi–Malam',
    baseSales: 1450000,
    baseTransactions: 32,
    baseTunai: 850000,
    baseQris: 600000,
    trend: '+12,4%',
  },
  '7-hari': {
    subtitle: '7 Hari Terakhir • Rekap Mingguan',
    baseSales: 12460000,
    baseTransactions: 284,
    baseTunai: 6479200,
    baseQris: 5980800,
    trend: '+8,7%',
  },
  'bulan-ini': {
    subtitle: 'Bulan Ini • Rekap Bulanan',
    baseSales: 28940000,
    baseTransactions: 645,
    baseTunai: 14180600,
    baseQris: 14759400,
    trend: '+15,2%',
  },
} as const;

export function formatRupiah(amount: number): string {
  return 'Rp ' + Math.round(amount).toLocaleString('id-ID');
}

export function getTimeLabelWIB(date: Date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm} WIB`;
}

export function generateReceiptNumber(seq: number): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `LK-${yyyy}${mm}${dd}-${String(seq).padStart(3, '0')}`;
}
