import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Delete, HelpCircle, Smartphone, Store } from 'lucide-react';

// Placeholder nomor WhatsApp Admin (format kode negara tanpa '+' atau spasi, contoh: 6281234567890).
// Bisa diubah langsung di sini atau melalui variabel environment VITE_ADMIN_WHATSAPP.
const ADMIN_WHATSAPP_NUMBER = (
  (import.meta.env.VITE_ADMIN_WHATSAPP as string | undefined) || '6281200000000'
).replace(/\D/g, '');

interface LoginScreenProps {
  onLogin: (phone: string, pin: string) => Promise<void>;
}

export function LoginScreen({ onLogin }: LoginScreenProps) {
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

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
    <div className="min-h-screen bg-background text-on-background flex items-center justify-center px-3.5 sm:px-4 py-3 sm:py-4 md:py-6">
      <main className="w-full max-w-md md:max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-3 sm:gap-4 md:gap-10 items-center">
        {/* Branded Welcome Header / Desktop Left Showcase */}
        <div className="md:col-span-5 flex flex-row md:flex-col items-center md:items-start text-left gap-3 md:gap-0 md:space-y-4">
          <div className="w-10 h-10 sm:w-12 sm:h-12 md:w-16 md:h-16 shrink-0 rounded-xl bg-primary-fixed flex items-center justify-center border border-primary-fixed-dim shadow-xs">
            <Store className="w-5 h-5 sm:w-6 sm:h-6 md:w-8 md:h-8 text-primary" />
          </div>
          <div className="min-w-0 space-y-0.5 md:space-y-1.5">
            <h1 className="text-[20px] sm:text-[22px] md:text-[34px] leading-tight font-bold tracking-tight text-on-surface">
              LokaKasir
            </h1>
            <p className="text-[12px] sm:text-[13px] md:text-[16px] text-on-surface-variant leading-snug md:leading-relaxed max-w-sm">
              <span className="md:hidden">Kasir Ringan untuk UMKM</span>
              <span className="hidden md:inline">
                Kasir Ringan untuk UMKM — catat pesanan cepat, pantau stok dapur, dan rekap omzet harian dalam satu layar.
              </span>
            </p>
          </div>

          {/* Desktop-only Store Summary Strip */}
          <div className="hidden md:grid grid-cols-1 gap-3 w-full pt-2">
            <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-xl p-4">
              <p className="text-[12px] font-semibold text-primary">Akses Kasir Toko</p>
              <p className="text-[13px] text-on-surface-variant mt-1">
                Masukkan Nomor HP dan 6 digit PIN toko Anda untuk membuka terminal POS.
              </p>
            </div>
          </div>
        </div>

        {/* Right Column: Login Card + Tactile Numeric Keypad */}
        <div className="md:col-span-7 w-full max-w-md mx-auto flex flex-col justify-between gap-2.5 sm:gap-3 md:gap-4">
          {/* Login Form Card */}
          <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-3 sm:p-3.5 md:p-4 flex flex-col gap-2.5 sm:gap-3 md:gap-4 shadow-xs">
            {/* Phone Number Input */}
            <div className="flex flex-col gap-1">
              <label className="text-[12px] md:text-[13px] font-semibold text-on-surface" htmlFor="phone-input">
                Nomor HP Toko
              </label>
              <div className="relative flex items-center">
                <Smartphone className="w-4 h-4 md:w-5 md:h-5 text-on-surface-variant absolute left-3 pointer-events-none" />
                <input
                  id="phone-input"
                  type="tel"
                  value={phone}
                  onChange={(e) => {
                    setErrorMsg(null);
                    setPhone(e.target.value);
                  }}
                  placeholder="08xx-xxxx-xxxx"
                  className="w-full h-10 md:h-12 pl-9 md:pl-10 pr-3 md:pr-4 bg-surface-container-lowest border border-outline-variant rounded-xl text-[15px] md:text-[16px] text-on-surface tabular-nums focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-fixed transition-all"
                />
              </div>
            </div>

            {/* 6-Box PIN Input */}
            <div className="flex flex-col gap-1 md:gap-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[12px] md:text-[13px] font-semibold text-on-surface">PIN Toko</label>
                <span
                  id="pin-counter"
                  className="text-[11px] md:text-[12px] text-on-surface-variant tabular-nums"
                >
                  {pin.length} / {maxLen} digit
                </span>
              </div>
              <div
                id="pin-boxes"
                role="group"
                aria-label="Masukkan 6 digit PIN Toko"
                className="grid grid-cols-6 gap-1.5 sm:gap-2"
              >
                {Array.from({ length: maxLen }).map((_, idx) => {
                  const isFilled = idx < pin.length;
                  const isNext = idx === pin.length;
                  return (
                    <div
                      key={idx}
                      className={`pin-box h-10 md:h-12 rounded-xl flex items-center justify-center transition-all ${
                        isFilled
                          ? 'border border-primary-container bg-primary-fixed/30'
                          : isNext
                          ? 'border-2 border-primary-container bg-surface-container-lowest ring-2 ring-primary-fixed'
                          : 'border border-outline-variant bg-surface-container-lowest'
                      }`}
                    >
                      {isFilled ? (
                        <span className="w-2.5 h-2.5 md:w-3 md:h-3 rounded-full bg-primary-container" />
                      ) : isNext ? (
                        <span className="w-0.5 h-4 md:h-5 bg-primary-container" />
                      ) : null}
                    </div>
                  );
                })}
              </div>
              {errorMsg && (
                <p className="text-[12px] font-medium text-error mt-0.5">{errorMsg}</p>
              )}
            </div>
          </section>

          {/* Tactile Numeric Keypad */}
          <div className="flex flex-col gap-2.5 sm:gap-3 md:gap-4">
            <div aria-label="Papan ketik angka" className="grid grid-cols-3 gap-2 md:gap-2.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  data-key={digit}
                  onClick={() => appendDigit(digit)}
                  className="h-11 sm:h-12 md:h-[52px] rounded-xl bg-surface-container-lowest border border-outline-variant text-[18px] md:text-[20px] font-semibold text-on-surface tabular-nums hover:bg-surface-container-low active:scale-95 transition-all flex items-center justify-center shadow-xs"
                >
                  {digit}
                </button>
              ))}
              <button
                id="clear-btn"
                type="button"
                onClick={handleClear}
                className="h-11 sm:h-12 md:h-[52px] rounded-xl bg-surface-container-low border border-outline-variant text-[13px] font-semibold text-on-surface-variant hover:bg-surface-container active:scale-95 transition-all flex items-center justify-center"
              >
                Hapus
              </button>
              <button
                type="button"
                data-key="0"
                onClick={() => appendDigit('0')}
                className="h-11 sm:h-12 md:h-[52px] rounded-xl bg-surface-container-lowest border border-outline-variant text-[18px] md:text-[20px] font-semibold text-on-surface tabular-nums hover:bg-surface-container-low active:scale-95 transition-all flex items-center justify-center shadow-xs"
              >
                0
              </button>
              <button
                id="backspace-btn"
                type="button"
                aria-label="Hapus satu digit"
                onClick={handleBackspace}
                className="h-11 sm:h-12 md:h-[52px] rounded-xl bg-surface-container-low border border-outline-variant text-on-surface-variant hover:bg-surface-container active:scale-95 transition-all flex items-center justify-center"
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
              className="w-full min-h-[44px] h-11 md:h-12 rounded-xl bg-primary-container text-on-primary text-[15px] font-semibold flex items-center justify-center gap-2 hover:bg-primary active:scale-[0.99] disabled:opacity-60 transition-all shadow-xs whitespace-nowrap"
            >
              <span>{isSubmitting ? 'Memverifikasi...' : 'Masuk ke Toko'}</span>
              <ArrowRight className="w-5 h-5" />
            </button>

            {/* Forgot PIN -> WhatsApp Admin */}
            <div className="flex justify-center">
              <a
                href={`https://wa.me/${ADMIN_WHATSAPP_NUMBER}?text=${encodeURIComponent(
                  phone.trim()
                    ? `Halo Admin LokaKasir, saya lupa PIN login untuk toko dengan Nomor HP: ${phone.trim()}. Mohon bantuan reset PIN.`
                    : 'Halo Admin LokaKasir, saya lupa PIN login toko saya. Mohon bantuan reset PIN.'
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[12px] md:text-[13px] font-semibold text-primary hover:underline py-0.5 md:py-1.5 px-3 rounded-lg"
              >
                <HelpCircle className="w-4 h-4" />
                <span>Lupa PIN? Hubungi Admin (WhatsApp)</span>
              </a>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
