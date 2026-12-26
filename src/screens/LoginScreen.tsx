import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Delete, HelpCircle, Smartphone, Store, X } from 'lucide-react';

const DEFAULT_PIN = '123456';

interface LoginScreenProps {
  initialPhone: string;
  onLogin: (phone: string, pin: string) => Promise<void>;
}

export function LoginScreen({ initialPhone, onLogin }: LoginScreenProps) {
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const maxLen = 6;

  const appendDigit = (digit: string) => {
    setErrorMsg(null);
    setPin((prev) => (prev.length < maxLen ? [...prev, digit] : prev));
  };

  const handleBackspace = () => {
    setErrorMsg(null);
    setPin((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setErrorMsg(null);
    setPin([]);
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    const trimmedPhone = phone.trim();
    const phoneDigits = trimmedPhone.replace(/\D/g, '');
    if (!trimmedPhone) {
      setErrorMsg('Masukkan nomor HP toko');
      return;
    }
    if (phoneDigits.length < 6) {
      setErrorMsg('Nomor HP toko minimal 6 digit');
      return;
    }
    if (pin.length !== maxLen) {
      setErrorMsg('Masukkan 6 digit PIN toko');
      return;
    }
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      await onLogin(trimmedPhone, pin.join(''));
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal memverifikasi PIN toko. Pastikan server backend berjalan.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitRef = useRef(handleSubmit);
  submitRef.current = handleSubmit;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement?.id === 'phone-input') return;
      if (/^[0-9]$/.test(e.key)) {
        setErrorMsg(null);
        setPin((prev) => (prev.length < maxLen ? [...prev, e.key] : prev));
      } else if (e.key === 'Backspace') {
        setErrorMsg(null);
        setPin((prev) => prev.slice(0, -1));
      } else if (e.key === 'Enter') {
        submitRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="min-h-screen bg-background text-on-background flex items-center justify-center px-4 py-6">
      <main className="w-full max-w-md md:max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-10 items-center">
        {/* Branded Welcome Header / Desktop Left Showcase */}
        <div className="md:col-span-5 flex flex-col items-center md:items-start text-center md:text-left space-y-4">
          <div className="w-14 h-14 md:w-16 md:h-16 rounded-xl bg-primary-fixed flex items-center justify-center border border-primary-fixed-dim shadow-xs">
            <Store className="w-7 h-7 md:w-8 md:h-8 text-primary" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-[26px] md:text-[34px] leading-tight font-bold tracking-tight text-on-surface">
              LokaKasir
            </h1>
            <p className="text-[14px] md:text-[16px] text-on-surface-variant leading-relaxed max-w-sm">
              Kasir Ringan untuk UMKM — catat pesanan cepat, pantau stok dapur, dan rekap omzet harian dalam satu layar.
            </p>
          </div>

          {/* Desktop-only Store Summary Strip */}
          <div className="hidden md:grid grid-cols-1 gap-3 w-full pt-2">
            <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-xl p-4">
              <p className="text-[12px] font-semibold text-primary">Kedai Ibu Ratna</p>
              <p className="text-[13px] text-on-surface-variant mt-1">
                Shift aktif hari ini siap digunakan. Masukkan PIN kasir Anda untuk membuka terminal POS.
              </p>
            </div>
          </div>
        </div>

        {/* Right Column: Login Card + Tactile Numeric Keypad */}
        <div className="md:col-span-7 w-full max-w-md mx-auto flex flex-col justify-between gap-4">
          {/* Login Form Card */}
          <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 flex flex-col gap-4 shadow-xs">
            {/* Phone Number Input */}
            <div className="flex flex-col gap-1">
              <label className="text-[13px] font-semibold text-on-surface" htmlFor="phone-input">
                Nomor HP Toko
              </label>
              <div className="relative flex items-center">
                <Smartphone className="w-5 h-5 text-on-surface-variant absolute left-3 pointer-events-none" />
                <input
                  id="phone-input"
                  type="tel"
                  value={phone}
                  onChange={(e) => {
                    setErrorMsg(null);
                    setPhone(e.target.value);
                  }}
                  placeholder="08xx-xxxx-xxxx"
                  className="w-full h-12 pl-10 pr-4 bg-surface-container-lowest border border-outline-variant rounded-xl text-[16px] text-on-surface tabular-nums focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-fixed transition-all"
                />
              </div>
            </div>

            {/* 6-Box PIN Input */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[13px] font-semibold text-on-surface">PIN Toko</label>
                <span
                  id="pin-counter"
                  className="text-[12px] text-on-surface-variant tabular-nums"
                >
                  {pin.length} / {maxLen} digit
                </span>
              </div>
              <div
                id="pin-boxes"
                role="group"
                aria-label="Masukkan 6 digit PIN Toko"
                className="grid grid-cols-6 gap-2"
              >
                {Array.from({ length: maxLen }).map((_, idx) => {
                  const isFilled = idx < pin.length;
                  const isNext = idx === pin.length;
                  return (
                    <div
                      key={idx}
                      className={`pin-box h-12 rounded-xl flex items-center justify-center transition-all ${
                        isFilled
                          ? 'border border-primary-container bg-primary-fixed/30'
                          : isNext
                          ? 'border-2 border-primary-container bg-surface-container-lowest ring-2 ring-primary-fixed'
                          : 'border border-outline-variant bg-surface-container-lowest'
                      }`}
                    >
                      {isFilled ? (
                        <span className="w-3 h-3 rounded-full bg-primary-container" />
                      ) : isNext ? (
                        <span className="w-0.5 h-5 bg-primary-container" />
                      ) : null}
                    </div>
                  );
                })}
              </div>
              {errorMsg && (
                <p className="text-[12px] font-medium text-error mt-1">{errorMsg}</p>
              )}
            </div>
          </section>

          {/* Tactile Numeric Keypad */}
          <div className="flex flex-col gap-4">
            <div aria-label="Papan ketik angka" className="grid grid-cols-3 gap-2.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  data-key={digit}
                  onClick={() => appendDigit(digit)}
                  className="h-[52px] rounded-xl bg-surface-container-lowest border border-outline-variant text-[20px] font-semibold text-on-surface tabular-nums hover:bg-surface-container-low active:scale-95 transition-all flex items-center justify-center shadow-xs"
                >
                  {digit}
                </button>
              ))}
              <button
                id="clear-btn"
                type="button"
                onClick={handleClear}
                className="h-[52px] rounded-xl bg-surface-container-low border border-outline-variant text-[13px] font-semibold text-on-surface-variant hover:bg-surface-container active:scale-95 transition-all flex items-center justify-center"
              >
                Hapus
              </button>
              <button
                type="button"
                data-key="0"
                onClick={() => appendDigit('0')}
                className="h-[52px] rounded-xl bg-surface-container-lowest border border-outline-variant text-[20px] font-semibold text-on-surface tabular-nums hover:bg-surface-container-low active:scale-95 transition-all flex items-center justify-center shadow-xs"
              >
                0
              </button>
              <button
                id="backspace-btn"
                type="button"
                aria-label="Hapus satu digit"
                onClick={handleBackspace}
                className="h-[52px] rounded-xl bg-surface-container-low border border-outline-variant text-on-surface-variant hover:bg-surface-container active:scale-95 transition-all flex items-center justify-center"
              >
                <Delete className="w-5 h-5" />
              </button>
            </div>

            {/* Primary CTA Button */}
            <button
              id="login-btn"
              type="button"
              disabled={isSubmitting}
              onClick={handleSubmit}
              className="w-full min-h-[48px] h-12 rounded-xl bg-primary-container text-on-primary text-[15px] font-semibold flex items-center justify-center gap-2 hover:bg-primary active:scale-[0.99] disabled:opacity-60 transition-all shadow-xs whitespace-nowrap"
            >
              <span>{isSubmitting ? 'Memverifikasi...' : 'Masuk ke Toko'}</span>
              <ArrowRight className="w-5 h-5" />
            </button>

            {/* Subtle Help Link */}
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setShowHelp(true)}
                className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary hover:underline py-1.5 px-3 rounded-lg"
              >
                <HelpCircle className="w-4 h-4" />
                <span>Lupa PIN? Bantuan</span>
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Help Modal */}
      {showHelp && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setShowHelp(false)}
        >
          <div
            className="bg-surface-container-lowest w-full max-w-sm rounded-2xl p-5 space-y-4 shadow-xl border border-outline-variant"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] font-semibold text-on-surface">Bantuan Akses PIN</h2>
              <button
                type="button"
                aria-label="Tutup bantuan"
                onClick={() => setShowHelp(false)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-[14px] text-on-surface-variant leading-relaxed">
              Untuk masuk ke toko <strong className="text-on-surface">Kedai Ibu Ratna</strong>, gunakan Nomor HP{' '}
              <span className="font-semibold tabular-nums text-on-surface">{initialPhone}</span> dan masukkan PIN kasir (default:{' '}
              <span className="font-semibold tabular-nums text-primary">{DEFAULT_PIN}</span>) lalu tekan{' '}
              <strong className="text-on-surface">Masuk ke Toko</strong>.
            </p>
            <button
              type="button"
              onClick={() => {
                setPhone(initialPhone);
                setPin(DEFAULT_PIN.split(''));
                setErrorMsg(null);
                setShowHelp(false);
              }}
              className="w-full h-11 rounded-xl bg-primary-container text-on-primary text-[14px] font-semibold hover:bg-primary transition-colors"
            >
              Isi Nomor &amp; PIN Default ({DEFAULT_PIN})
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
