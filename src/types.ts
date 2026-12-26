export type ScreenId =
  | 'login'
  | 'beranda'
  | 'kasir'
  | 'pembayaran'
  | 'produk'
  | 'laporan';

export type ProductCategory = 'Makanan' | 'Minuman' | 'Paket' | 'Snack' | 'Lainnya';

export type PaymentMethod = 'tunai' | 'qris';

export type ReportPeriod = 'hari-ini' | '7-hari' | 'bulan-ini';

export interface Product {
  id: string;
  name: string;
  price: number;
  stock: number;
  category: ProductCategory;
  available: boolean;
  archived?: boolean;
  archivedAt?: number;
  image?: string;
  imageUrl?: string;
  imagePath?: string;
}

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  qty: number;
}

export interface TransactionItem {
  productId?: string | null;
  name: string;
  price: number;
  qty: number;
  category: ProductCategory;
}

export interface Transaction {
  id: string;
  receiptNo: string;
  timeLabel: string;
  timestamp: number;
  method: PaymentMethod;
  total: number;
  cashReceived?: number;
  change?: number;
  items: TransactionItem[];
  summaryText: string;
}

export interface StoreInfo {
  id?: string;
  name: string;
  phone: string;
  isOpen: boolean;
}

export interface TopMenuItem {
  name: string;
  sold: number;
  category: string;
  revenue: number;
}

export interface ReportSummary {
  period: ReportPeriod;
  subtitle: string;
  totalSales: number;
  totalTransactions: number;
  averagePerBuyer: number;
  tunaiTotal: number;
  qrisTotal: number;
  tunaiPct: number;
  qrisPct: number;
  trend: string;
  topMenus: TopMenuItem[];
}
