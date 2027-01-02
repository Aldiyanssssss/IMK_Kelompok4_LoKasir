import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  FileDown,
  Loader2,
  ReceiptText,
  Share2,
  TrendingUp,
} from 'lucide-react';
import { fetchReportApi } from '../api/client';
import { formatRupiah } from '../data/seed';
import { Product, ReportPeriod, ReportSummary, ScreenId, StoreInfo } from '../types';
import { AppShell } from '../components/AppShell';
import {
  buildWhatsAppReportText,
  generateReportPdf,
  getReportPeriodLabel,
  shareReportViaWhatsApp,
} from '../utils/reportExport';

interface LaporanScreenProps {
  store: StoreInfo;
  products: Product[];
  transactionCount: number;
  onNavigate: (screen: ScreenId) => void;
  onLogout: () => void;
  onShowToast: (msg: string) => void;
}

const DEFAULT_REPORT: Record<ReportPeriod, ReportSummary> = {
  'hari-ini': {
    period: 'hari-ini',
    subtitle: 'Hari Ini • Shift Pagi–Malam',
    totalSales: 0,
    totalTransactions: 0,
    averagePerBuyer: 0,
    tunaiTotal: 0,
    qrisTotal: 0,
    tunaiPct: 0,
    qrisPct: 0,
    trend: '0,0%',
    topMenus: [],
  },
  '7-hari': {
    period: '7-hari',
    subtitle: '7 Hari Terakhir • Rekap Mingguan',
    totalSales: 0,
    totalTransactions: 0,
    averagePerBuyer: 0,
    tunaiTotal: 0,
    qrisTotal: 0,
    tunaiPct: 0,
    qrisPct: 0,
    trend: '0,0%',
    topMenus: [],
  },
  'bulan-ini': {
    period: 'bulan-ini',
    subtitle: 'Bulan Ini • Rekap Bulanan',
    totalSales: 0,
    totalTransactions: 0,
    averagePerBuyer: 0,
    tunaiTotal: 0,
    qrisTotal: 0,
    tunaiPct: 0,
    qrisPct: 0,
    trend: '0,0%',
    topMenus: [],
  },
};

export function LaporanScreen({
  store,
  products,
  transactionCount,
  onNavigate,
  onLogout,
  onShowToast,
}: LaporanScreenProps) {
  const [period, setPeriod] = useState<ReportPeriod>('hari-ini');
  const [report, setReport] = useState<ReportSummary>(DEFAULT_REPORT['hari-ini']);
  const [isLoadingReport, setIsLoadingReport] = useState(true);
  const [reportError, setReportError] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const alertProducts = products.filter((p) => !p.archived && (!p.available || p.stock <= 5));

  useEffect(() => {
    let cancelled = false;
    setIsLoadingReport(true);
    setReportError(null);
    fetchReportApi(period)
      .then((data) => {
        if (!cancelled) {
          setReport(data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          const msg =
            err instanceof Error ? err.message : 'Gagal memuat laporan dari server.';
          setReport(DEFAULT_REPORT[period]);
          setReportError(msg);
          onShowToast(msg);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingReport(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [period, transactionCount, store.id, onShowToast]);

  const topThreeMenus = report.topMenus.slice(0, 3);

  const handleDownloadPdf = async () => {
    if (isLoadingReport || isExportingPdf || reportError) return;
    setIsExportingPdf(true);
    try {
      const filename = generateReportPdf(store, report, new Date());
      onShowToast(`Laporan PDF berhasil diunduh (${filename})`);
    } catch (err) {
      onShowToast(
        err instanceof Error ? err.message : 'Gagal membuat file PDF laporan.'
      );
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleShareWhatsApp = async () => {
    if (isLoadingReport || reportError) return;
    const message = buildWhatsAppReportText(store, report, new Date());
    const periodLabel = getReportPeriodLabel(report.period);
    try {
      const result = await shareReportViaWhatsApp(
        message,
        `Laporan Penjualan ${store.name} (${periodLabel})`
      );
      if (result === 'shared') {
        onShowToast('Laporan berhasil dibuka di menu berbagi');
      } else if (result === 'whatsapp') {
        onShowToast('Membuka WhatsApp untuk membagikan laporan');
      }
    } catch {
      onShowToast('Gagal membuka fitur berbagi WhatsApp');
    }
  };

  return (
    <AppShell
      activeScreen="laporan"
      onNavigate={onNavigate}
      store={store}
      onLogout={onLogout}
      lowStockProducts={alertProducts}
      headerMode="brand"
    >
      <main className="max-w-3xl lg:max-w-6xl mx-auto px-4 md:px-6 pt-5 pb-24 md:pb-10 space-y-5">
        {/* Page Title & Date Subtitle */}
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-[24px] leading-8 font-bold text-on-surface">Laporan Harian</h1>
            <p id="date-subtitle" className="text-[12px] text-on-surface-variant mt-0.5">
              {report.subtitle}
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-primary">
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {isLoadingReport
                ? 'Memuat data...'
                : store.isOpen
                ? 'Shift Aktif'
                : 'Shift Tutup'}
            </span>
          </div>
        </section>

        {/* Error Banner when report fails to load */}
        {reportError && (
          <div className="bg-error-container/70 border border-error/30 text-on-error-container rounded-xl px-4 py-3 text-[13px] flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-error" />
            <span>{reportError} — pastikan server backend dan database MySQL aktif.</span>
          </div>
        )}

        {/* Segmented Date Tabs */}
        <section
          aria-label="Filter Periode"
          className="bg-surface-container-low p-1 rounded-xl grid grid-cols-3 gap-1 border border-outline-variant/40 max-w-md"
        >
          {(
            [
              { id: 'hari-ini', label: 'Hari Ini' },
              { id: '7-hari', label: '7 Hari' },
              { id: 'bulan-ini', label: 'Bulan Ini' },
            ] as const
          ).map((tab) => {
            const active = period === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-period={tab.id}
                onClick={() => setPeriod(tab.id)}
                className={`period-tab h-10 rounded-lg text-[13px] font-semibold transition-all duration-150 active:scale-95 whitespace-nowrap ${
                  active
                    ? 'bg-surface-container-lowest text-primary shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </section>

        {/* 3 KPI Summary Cards */}
        <section aria-label="Ringkasan Penjualan" className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          {/* Primary KPI Card */}
          <div className="col-span-2 lg:col-span-1 bg-surface-container-lowest rounded-xl p-4 border border-outline-variant/50 shadow-xs">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[13px] font-semibold text-on-surface-variant">
                Total Penjualan
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary tabular-nums">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>{report.trend}</span>
              </span>
            </div>
            <p
              id="kpi-sales"
              className="text-[26px] leading-8 font-bold text-on-surface tabular-nums"
            >
              {formatRupiah(report.totalSales)}
            </p>
            <p className="text-[12px] text-on-surface-variant mt-1">
              Dibandingkan periode sebelumnya
            </p>
          </div>

          {/* Total Transaksi */}
          <div className="bg-surface-container-lowest rounded-xl p-4 border border-outline-variant/50 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold text-on-surface-variant">
                Total Transaksi
              </span>
              <div className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center text-primary">
                <ReceiptText className="w-4 h-4" />
              </div>
            </div>
            <p
              id="kpi-transactions"
              className="text-[24px] leading-8 font-bold text-on-surface tabular-nums"
            >
              {report.totalTransactions}
            </p>
            <span className="text-[12px] text-on-surface-variant mt-0.5">Struk selesai</span>
          </div>

          {/* Rata-rata per Pembeli */}
          <div className="bg-surface-container-lowest rounded-xl p-4 border border-outline-variant/50 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold text-on-surface-variant">
                Rata-rata per Pembeli
              </span>
              <div className="w-8 h-8 rounded-lg bg-secondary-fixed/60 flex items-center justify-center text-secondary">
                <Banknote className="w-4 h-4" />
              </div>
            </div>
            <p
              id="kpi-average"
              className="text-[20px] leading-7 font-bold text-on-surface tabular-nums"
            >
              {formatRupiah(report.averagePerBuyer)}
            </p>
            <span className="text-[12px] text-on-surface-variant mt-0.5">Per transaksi</span>
          </div>
        </section>

        {/* Breakdown + Top 3 Menus Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Payment Method Breakdown */}
          <section
            aria-label="Metode Pembayaran"
            className="lg:col-span-5 bg-surface-container-lowest rounded-xl p-4 border border-outline-variant/50 shadow-xs space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] font-semibold text-on-surface">Metode Pembayaran</h2>
              <span className="text-[11px] font-semibold text-on-surface-variant">
                100% Terverifikasi
              </span>
            </div>

            <div className="w-full h-3.5 rounded-full bg-surface-container overflow-hidden flex">
              <div
                id="bar-tunai"
                className="h-full bg-primary transition-all duration-300"
                style={{ width: `${report.tunaiPct}%` }}
              />
              <div
                id="bar-qris"
                className="h-full bg-secondary-container transition-all duration-300"
                style={{ width: `${report.qrisPct}%` }}
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="p-3 rounded-lg bg-surface-container-low/70 border border-outline-variant/30">
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-primary" />
                  <span className="text-[13px] font-semibold text-on-surface">Tunai</span>
                  <span
                    id="pct-tunai"
                    className="ml-auto text-[11px] font-semibold text-primary tabular-nums"
                  >
                    {report.tunaiPct}%
                  </span>
                </div>
                <p
                  id="val-tunai"
                  className="text-[15px] font-semibold text-on-surface tabular-nums"
                >
                  {formatRupiah(report.tunaiTotal)}
                </p>
              </div>

              <div className="p-3 rounded-lg bg-surface-container-low/70 border border-outline-variant/30">
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-secondary-container" />
                  <span className="text-[13px] font-semibold text-on-surface">QRIS</span>
                  <span
                    id="pct-qris"
                    className="ml-auto text-[11px] font-semibold text-secondary tabular-nums"
                  >
                    {report.qrisPct}%
                  </span>
                </div>
                <p
                  id="val-qris"
                  className="text-[15px] font-semibold text-on-surface tabular-nums"
                >
                  {formatRupiah(report.qrisTotal)}
                </p>
              </div>
            </div>
          </section>

          {/* Top-3 Best-Selling Menu Cards */}
          <section aria-label="Menu Terlaris" className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] font-semibold text-on-surface">Menu Terlaris</h2>
              <span className="text-[11px] font-semibold text-primary">Top 3</span>
            </div>

            <div className="space-y-2.5">
              {topThreeMenus.length === 0 ? (
                <div className="bg-surface-container-lowest rounded-xl p-5 border border-outline-variant/50 text-center text-[13px] text-on-surface-variant">
                  Belum ada penjualan pada periode ini.
                </div>
              ) : (
                topThreeMenus.map((item, index) => {
                const sharePct =
                  report.totalSales > 0
                    ? ((item.revenue / report.totalSales) * 100).toFixed(1).replace('.', ',')
                    : '0,0';
                return (
                  <div
                    key={item.name}
                    className="bg-surface-container-lowest rounded-xl p-3.5 border border-outline-variant/50 shadow-xs flex items-center gap-3.5"
                  >
                    <div
                      className={`w-10 h-10 rounded-xl font-bold text-[15px] flex items-center justify-center shrink-0 ${
                        index === 0
                          ? 'bg-primary-fixed text-primary'
                          : 'bg-surface-container text-on-surface'
                      }`}
                    >
                      #{index + 1}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-[15px] font-semibold text-on-surface truncate">
                        {item.name}
                      </h3>
                      <p className="text-[12px] text-on-surface-variant tabular-nums">
                        {item.sold} terjual · {item.category}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[13px] font-semibold text-on-surface tabular-nums">
                        {formatRupiah(item.revenue)}
                      </p>
                      <span
                        className={`text-[11px] font-semibold ${
                          index === 0 ? 'text-primary' : 'text-on-surface-variant'
                        }`}
                      >
                        {index === 0 ? 'Terlaris' : `${sharePct}% omzet`}
                      </span>
                    </div>
                  </div>
                );
              })
              )}
            </div>
          </section>
        </div>

        {/* Bottom Export Action Buttons */}
        <section
          aria-label="Aksi Ekspor"
          className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 pb-4 max-w-xl"
        >
          <button
            type="button"
            disabled={isLoadingReport || isExportingPdf || Boolean(reportError)}
            onClick={handleDownloadPdf}
            className="h-12 min-h-[48px] px-4 rounded-xl bg-surface-container-lowest border border-outline-variant text-on-surface text-[15px] font-semibold flex items-center justify-center gap-2 hover:bg-surface-container active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-150"
          >
            {isExportingPdf ? (
              <Loader2 className="w-5 h-5 text-primary animate-spin" />
            ) : (
              <FileDown className="w-5 h-5 text-primary" />
            )}
            <span>{isExportingPdf ? 'Menyiapkan PDF...' : 'Unduh PDF'}</span>
          </button>
          <button
            type="button"
            disabled={isLoadingReport || Boolean(reportError)}
            onClick={handleShareWhatsApp}
            className="h-12 min-h-[48px] px-4 rounded-xl bg-primary-container text-on-primary text-[15px] font-semibold flex items-center justify-center gap-2 shadow-xs hover:bg-primary active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-150"
          >
            <Share2 className="w-5 h-5" />
            <span>Bagikan ke WhatsApp</span>
          </button>
        </section>
      </main>
    </AppShell>
  );
}
