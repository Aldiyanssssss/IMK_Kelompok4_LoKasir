import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { usePosStore } from './store/usePosStore';
import { ScreenId } from './types';
import { LoginScreen } from './screens/LoginScreen';
import { BerandaScreen } from './screens/BerandaScreen';
import { KasirScreen } from './screens/KasirScreen';
import { PembayaranScreen } from './screens/PembayaranScreen';
import { ProdukScreen } from './screens/ProdukScreen';
import { LaporanScreen } from './screens/LaporanScreen';

export default function App() {
  const {
    store,
    products,
    transactions,
    sessionAddedTransactions,
    cart,
    setStorePhone,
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
    autoPurgedCount,
    completeOrder,
  } = usePosStore();

  const [currentScreen, setCurrentScreen] = useState<ScreenId>('login');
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

  const handleLogin = (phone: string) => {
    setStorePhone(phone);
    navigate('beranda');
  };

  const handleLogout = () => {
    navigate('login');
  };

  return (
    <div className="min-h-screen bg-background text-on-background">
      {currentScreen === 'login' && (
        <LoginScreen initialPhone={store.phone} onLogin={handleLogin} />
      )}

      {currentScreen === 'beranda' && (
        <BerandaScreen
          store={store}
          products={products}
          transactions={transactions}
          sessionAddedTransactions={sessionAddedTransactions}
          onNavigate={navigate}
          onToggleStoreOpen={toggleStoreOpen}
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
          products={products}
          cart={cart}
          onBackToPos={() => navigate('kasir')}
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
          onAdjustStock={adjustProductStock}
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
          sessionAddedTransactions={sessionAddedTransactions}
          onNavigate={navigate}
          onLogout={handleLogout}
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
  );
}
