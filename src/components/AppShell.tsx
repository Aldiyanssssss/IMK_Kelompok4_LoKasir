import { ReactNode, useState } from 'react';
import {
  Bell,
  Home,
  Store,
  BarChart3,
  Package,
  ShoppingBag,
  X,
  AlertTriangle,
  CheckCircle2,
  LogOut,
  QrCode,
} from 'lucide-react';
import { Product, ScreenId, StoreInfo } from '../types';
import { useQrisSettingsOpener } from '../context/QrisSettingsContext';

interface AppShellProps {
  activeScreen: Exclude<ScreenId, 'login' | 'pembayaran'>;
  onNavigate: (screen: ScreenId) => void;
  store: StoreInfo;
  onToggleStoreOpen?: () => void;
  onLogout?: () => void;
  lowStockProducts: Product[];
  headerMode?: 'store' | 'brand';
  children: ReactNode;
  bottomAddon?: ReactNode;
}

export function AppShell({
  activeScreen,
  onNavigate,
  store,
  onToggleStoreOpen,
  onLogout,
  lowStockProducts,
  headerMode = 'brand',
  children,
  bottomAddon,
}: AppShellProps) {
  const [showNotif, setShowNotif] = useState(false);
  const openQrisSettings = useQrisSettingsOpener();

  const navItems: Array<{
    id: Exclude<ScreenId, 'login' | 'pembayaran'>;
    href: string;
    label: string;
    icon: typeof Home;
  }> = [
    { id: 'beranda', href: '#beranda', label: 'Beranda', icon: Home },
    { id: 'kasir', href: '#kasir', label: 'Kasir', icon: ShoppingBag },
    { id: 'produk', href: '#produk', label: 'Produk', icon: Package },
    { id: 'laporan', href: '#laporan', label: 'Laporan', icon: BarChart3 },
  ];

  const hasAlerts = lowStockProducts.length > 0;

  return (
    <div className="min-h-screen bg-background text-on-background flex flex-col overflow-x-clip">
      {/* TopAppBar */}
      <header className="sticky top-0 z-40 w-full h-16 bg-surface-container-lowest border-b border-outline-variant/40 shadow-xs no-print">
        <div className="max-w-6xl mx-auto h-full px-3 sm:px-4 md:px-6 flex items-center justify-between gap-2 sm:gap-4 md:gap-8">
          {/* Left Brand / Store Zone */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1 md:flex-initial">
            <button
              type="button"
              onClick={() => onNavigate('beranda')}
              aria-label="Toko LokaKasir"
              className="w-10 h-10 shrink-0 rounded-xl bg-primary-fixed/70 text-primary flex items-center justify-center hover:bg-primary-fixed active:scale-95 transition-all"
            >
              <Store className="w-5 h-5" />
            </button>
            {headerMode === 'store' ? (
              <div className="flex flex-col min-w-0">
                <h1 className="text-[16px] sm:text-[18px] md:text-[20px] leading-tight font-bold tracking-tight text-on-surface truncate">
                  {store.name}
                </h1>
                {onToggleStoreOpen && (
                  <button
                    type="button"
                    onClick={onToggleStoreOpen}
                    className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-primary hover:underline w-fit mt-0.5 whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{store.isOpen ? 'Toko Buka' : 'Toko Tutup'}</span>
                  </button>
                )}
              </div>
            ) : (
              <span className="text-[18px] sm:text-[20px] leading-7 font-extrabold tracking-tight text-on-surface truncate">
                LokaKasir
              </span>
            )}
          </div>

          {/* Desktop Navigation Links */}
          <nav
            aria-label="Navigasi Utama Desktop"
            className="hidden md:flex items-center gap-2"
          >
            {navItems.map((item) => {
              const isActive = activeScreen === item.id;
              return (
                <a
                  key={item.id}
                  href={item.href}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(item.id);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`px-4 py-2 rounded-lg text-[14px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-primary-fixed text-primary'
                      : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                  }`}
                >
                  <span>{item.label}</span>
                </a>
              );
            })}
          </nav>

          {/* Right Action Zone */}
          <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
            {openQrisSettings && (
              <button
                type="button"
                aria-label="Pengaturan QRIS"
                title="Pengaturan QRIS Merchant"
                onClick={openQrisSettings}
                className="inline-flex items-center justify-center gap-1.5 w-10 h-10 sm:w-11 sm:h-11 md:w-auto md:px-3 md:py-2 rounded-full md:rounded-lg text-[13px] font-semibold text-on-surface-variant hover:bg-surface-container hover:text-primary active:scale-95 transition-all whitespace-nowrap shrink-0"
              >
                <QrCode className="w-5 h-5 md:w-4 md:h-4" />
                <span className="hidden lg:inline">QRIS</span>
              </button>
            )}
            <button
              type="button"
              aria-label="Notifikasi"
              onClick={() => setShowNotif(true)}
              className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container active:scale-95 transition-all"
            >
              <Bell className="w-5 h-5" />
              {hasAlerts && (
                <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-tertiary-container" />
              )}
            </button>
            {onLogout && (
              <button
                type="button"
                aria-label="Keluar Toko"
                onClick={onLogout}
                title="Kunci / Keluar Toko"
                className="inline-flex items-center justify-center gap-1.5 w-10 h-10 sm:w-11 sm:h-11 md:w-auto md:px-3 md:py-2 rounded-full md:rounded-lg text-[13px] font-semibold text-on-surface-variant hover:bg-surface-container hover:text-on-surface active:scale-95 transition-all whitespace-nowrap shrink-0"
              >
                <LogOut className="w-5 h-5 md:w-4 md:h-4" />
                <span className="hidden md:inline">Keluar</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 w-full">{children}</div>

      {/* Optional sticky addon (e.g. POS mobile checkout bar) */}
      {bottomAddon}

      {/* Persistent 4-Tab BottomNavBar (Mobile Only) */}
      <nav
        aria-label="Navigasi Utama"
        className="md:hidden fixed bottom-0 left-0 right-0 h-16 z-50 grid grid-cols-4 items-center px-2 bg-surface-container-lowest border-t border-outline-variant/40 shadow-[0_-4px_12px_rgba(15,23,42,0.04)] no-print"
      >
        {navItems.map((item) => {
          const isActive = activeScreen === item.id;
          const Icon = item.icon;
          return (
            <a
              key={item.id}
              href={item.href}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(item.id);
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center mx-auto px-4 py-1.5 rounded-full active:scale-95 transition-all duration-150 whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-primary-fixed text-primary'
                  : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
              }`}
            >
              <Icon className="w-[22px] h-[22px]" strokeWidth={isActive ? 2.4 : 1.9} />
              <span className="text-[11px] leading-4 font-semibold mt-0.5">{item.label}</span>
            </a>
          );
        })}
      </nav>

      {/* Notification Drawer Modal */}
      {showNotif && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowNotif(false)}
        >
          <div
            className="bg-surface-container-lowest w-full max-w-md rounded-t-2xl sm:rounded-2xl p-5 space-y-4 shadow-xl border border-outline-variant/60"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] font-semibold text-on-surface">Pemberitahuan Toko</h2>
              <button
                type="button"
                aria-label="Tutup pemberitahuan"
                onClick={() => setShowNotif(false)}
                className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {lowStockProducts.length === 0 ? (
              <div className="py-6 text-center space-y-2">
                <CheckCircle2 className="w-10 h-10 text-primary mx-auto" />
                <p className="text-[14px] font-medium text-on-surface">Semua stok menu aman</p>
                <p className="text-[12px] text-on-surface-variant">
                  Tidak ada menu yang menipis atau habis saat ini.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-72 overflow-y-auto">
                {lowStockProducts.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-secondary-fixed/50 border border-secondary-fixed-dim"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <AlertTriangle className="w-5 h-5 text-secondary shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[14px] font-semibold text-on-surface truncate">
                          {p.name}
                        </p>
                        <p className="text-[12px] text-on-secondary-fixed-variant">
                          {p.stock === 0 ? 'Stok habis (0)' : `Sisa stok ${p.stock} porsi`}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowNotif(false);
                        onNavigate('produk');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-surface-container-lowest text-primary text-[12px] font-semibold border border-outline-variant shrink-0 hover:bg-surface-container"
                    >
                      Atur Stok
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
