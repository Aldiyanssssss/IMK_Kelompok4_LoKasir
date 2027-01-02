import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, RefreshCw } from 'lucide-react';
import { getActiveStoreId } from './api/client';
import { usePosStore } from './store/usePosStore';
import { ScreenId } from './types';
import { LoginScreen } from './screens/LoginScreen';
import { BerandaScreen } from './screens/BerandaScreen';
import { KasirScreen } from './screens/KasirScreen';
import { PembayaranScreen } from './screens/PembayaranScreen';
import { ProdukScreen } from './screens/ProdukScreen';
import { LaporanScreen } from './screens/LaporanScreen';
import { QrisSettingsModal } from './components/QrisSettingsModal';
import { QrisSettingsContext } from './context/QrisSettingsContext';

const AUTH_SESSION_KEY = 'lokakasir_authenticated_v1';

function getInitialAuth(): boolean {
  try {
    return (
      sessionStorage.getItem(AUTH_SESSION_KEY) === '1' && Boolean(getActiveStoreId())
    );
  } catch {
    return false;
  }
}

export default function App() {
  const {
    store,
    qrisConfig,
    products,
    transactions,
    todayReport,
    cart,
    isLoading,
    apiError,
    autoPurgedCount,
    refreshData,
    refreshQrisConfig,
    saveQrisConfig,
    deleteQrisConfig,
    login,
    logoutSession,
    toggleStoreOpen,
    updateCartQty,
    clearCart,
    adjustProductStock,
    toggleProductAvailability,
    addProduct,
    updateProduct,
    archiveProduct,
    restoreProduct,
    permanentlyDeleteProduct,
    completeOrder,
  } = usePosStore();

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(getInitialAuth);
  const [currentScreen, setCurrentScreen] = useState<ScreenId>(() =>
    getInitialAuth() ? 'beranda' : 'login'
  );
  const [showQrisSettings, setShowQrisSettings] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 2600);
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      refreshData();
    }
  }, [isAuthenticated, refreshData]);

  useEffect(() => {
    if (autoPurgedCount > 0) {
      showToast(`${autoPurgedCount} produk arsip (>90 hari) dibersihkan otomatis`);
    }
  }, [autoPurgedCount, showToast]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const navigate = useCallback((screen: ScreenId) => {
    setCurrentScreen(screen);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const handleLogin = async (phone: string, pin: string) => {
    await login(phone, pin);
    try {
      sessionStorage.setItem(AUTH_SESSION_KEY, '1');
    } catch {
      // Ignore sessionStorage restrictions
    }
    setIsAuthenticated(true);
    navigate('beranda');
  };

  const handleLogout = () => {
    try {
      sessionStorage.removeItem(AUTH_SESSION_KEY);
    } catch {
      // Ignore sessionStorage restrictions
    }
    logoutSession();
    setIsAuthenticated(false);
    navigate('login');
  };

  const openQrisSettings = useCallback(() => {
    setShowQrisSettings(true);
    refreshQrisConfig().catch(() => {
      // Tetap buka modal dengan state yang ada
    });
  }, [refreshQrisConfig]);

  return (
    <QrisSettingsContext.Provider value={openQrisSettings}>
      <div className="min-h-screen bg-background text-on-background">
      {currentScreen !== 'login' && apiError && (
        <div className="bg-error-container text-on-error-container px-4 py-2.5 text-[13px] flex items-center justify-between gap-3 border-b border-error/20 no-print">
          <span>{apiError}</span>
          <button
            type="button"
            onClick={() => refreshData()}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 font-semibold underline shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Coba Lagi</span>
          </button>
        </div>
      )}

      {currentScreen === 'login' && <LoginScreen onLogin={handleLogin} />}

      {currentScreen === 'beranda' && (
        <BerandaScreen
          store={store}
          products={products}
          transactions={transactions}
          todayReport={todayReport}
          onNavigate={navigate}
          onToggleStoreOpen={async () => {
            try {
              await toggleStoreOpen();
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Gagal mengubah status toko');
            }
          }}
          onLogout={handleLogout}
          onShowToast={showToast}
        />
      )}

      {currentScreen === 'kasir' && (
        <KasirScreen
          store={store}
          products={products}
          cart={cart}
          onUpdateCartQty={updateCartQty}
          onClearCart={clearCart}
          onNavigate={navigate}
          onLogout={handleLogout}
          onShowToast={showToast}
        />
      )}

      {currentScreen === 'pembayaran' && (
        <PembayaranScreen
          store={store}
          qrisConfig={qrisConfig}
          products={products}
          cart={cart}
          onBackToPos={() => navigate('kasir')}
          onOpenQrisSettings={openQrisSettings}
          onRefreshQrisConfig={refreshQrisConfig}
          onCompleteOrder={completeOrder}
          onFinishAndNewTransaction={(msg) => {
            clearCart();
            navigate('kasir');
            showToast(msg);
          }}
        />
      )}

      {currentScreen === 'produk' && (
        <ProdukScreen
          store={store}
          products={products}
          onAdjustStock={async (id, delta) => {
            try {
              await adjustProductStock(id, delta);
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Gagal mengubah stok');
            }
          }}
          onToggleAvailability={toggleProductAvailability}
          onAddProduct={addProduct}
          onUpdateProduct={updateProduct}
          onArchiveProduct={archiveProduct}
          onRestoreProduct={restoreProduct}
          onPermanentlyDeleteProduct={permanentlyDeleteProduct}
          onNavigate={navigate}
          onLogout={handleLogout}
          onShowToast={showToast}
        />
      )}

      {currentScreen === 'laporan' && (
        <LaporanScreen
          store={store}
          products={products}
          transactionCount={transactions.length}
          onNavigate={navigate}
          onLogout={handleLogout}
          onShowToast={showToast}
        />
      )}

      {showQrisSettings && (
        <QrisSettingsModal
          store={store}
          qrisConfig={qrisConfig}
          onClose={() => setShowQrisSettings(false)}
          onSaveQris={saveQrisConfig}
          onDeleteQris={deleteQrisConfig}
          onShowToast={showToast}
        />
      )}

      {/* Global Floating Receipt / Feedback Toast */}
      {toastMsg && (
        <div
          id="toast"
          role="status"
          aria-live="polite"
          className="fixed top-4 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-[420px] z-[60] pointer-events-none no-print"
        >
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl px-3.5 py-3 shadow-lg flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-primary-fixed flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5 text-primary" />
            </div>
            <p className="text-[13px] font-semibold text-on-surface leading-snug">
              {toastMsg}
            </p>
          </div>
        </div>
      )}
    </div>
    </QrisSettingsContext.Provider>
  );
}
