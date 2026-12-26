import { useMemo, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  FileDown,
  ReceiptText,
  Share2,
  TrendingUp,
} from 'lucide-react';
import { HISTORICAL_REPORT_BASELINES, formatRupiah } from '../data/seed';
import { Product, ReportPeriod, ScreenId, StoreInfo, Transaction } from '../types';
import { AppShell } from '../components/AppShell';

interface LaporanScreenProps {
  store: StoreInfo;
  products: Product[];
  sessionAddedTransactions: Transaction[];
  onNavigate: (screen: ScreenId) => void;
  onLogout: () => void;
  onShowToast: (msg: string) => void;
}

const BASE_TOP_ITEMS = [
  { name: 'Es Kopi Susu Gula Aren', sold: 18, category: 'Minuman', revenue: 324000 },
  { name: 'Nasi Goreng Spesial', sold: 14, category: 'Makanan', revenue: 350000 },
  { name: 'Pisang Bakar Keju', sold: 11, category: 'Snack', revenue: 165000 },
];

export function LaporanScreen({
  store,
  products,
  sessionAddedTransactions,
  onNavigate,
  onLogout,
  onShowToast,
}: LaporanScreenProps) {
  const [period, setPeriod] = useState<ReportPeriod>('hari-ini');

  const alertProducts = products.filter((p) => !p.archived && (!p.available || p.stock <= 5));

  const report = useMemo(() => {
    const base = HISTORICAL_REPORT_BASELINES[period];
    const sessionTunai = sessionAddedTransactions
      .filter((t) => t.method === 'tunai')
      .reduce((acc, t) => acc + t.total, 0);
    const sessionQris = sessionAddedTransactions
      .filter((t) => t.method === 'qris')
      .reduce((acc, t) => acc + t.total, 0);

    const totalSales = base.baseSales + sessionTunai + sessionQris;
    const totalTransactions = base.baseTransactions + sessionAddedTransactions.length;
    const averagePerBuyer = totalTransactions > 0 ? Math.round(totalSales / totalTransactions) : 0;

    const tunaiTotal = base.baseTunai + sessionTunai;
    const qrisTotal = base.baseQris + sessionQris;
    const tunaiPct = totalSales > 0 ? Math.round((tunaiTotal / totalSales) * 100) : 50;
    const qrisPct = 100 - tunaiPct;

    return {
      subtitle: base.subtitle,
      trend: base.trend,
      totalSales,
      totalTransactions,
      averagePerBuyer,
      tunaiTotal,
      qrisTotal,
      tunaiPct,
      qrisPct,
    };
  }, [period, sessionAddedTransactions]);

  const topThreeMenus = useMemo(() => {
    const multiplier = period === 'hari-ini' ? 1 : period === '7-hari' ? 6 : 14;
    const map = new Map<string, { name: string; sold: number; category: string; revenue: number }>();

    for (const item of BASE_TOP_ITEMS) {
      map.set(item.name, {
        name: item.name,
        sold: item.sold * multiplier,
        category: item.category,
        revenue: item.revenue * multiplier,
      });
    }

    for (const tx of sessionAddedTransactions) {
      for (const line of tx.items) {
        const existing = map.get(line.name);
        if (existing) {
          existing.sold += line.qty;
          existing.revenue += line.qty * line.price;
        } else {
          map.set(line.name, {
            name: line.name,
            sold: line.qty,
            category: line.category,
            revenue: line.qty * line.price,
          });
        }
      }
    }

    return Array.from(map.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 3);
  }, [period, sessionAddedTransactions]);

  const handleDownloadReport = () => {
    const textContent = [
      `REKAP PENJUALAN ${store.name.toUpperCase()}`,
      `Periode: ${report.subtitle}`,
      `Total Penjualan: ${formatRupiah(report.totalSales)}`,
      `Total Transaksi: ${report.totalTransactions} struk`,
      `Rata-rata Pembelian: ${formatRupiah(report.averagePerBuyer)}`,
      `Tunai: ${formatRupiah(report.tunaiTotal)} (${report.tunaiPct}%)`,
      `QRIS: ${formatRupiah(report.qrisTotal)} (${report.qrisPct}%)`,
      '',
      'Menu Terlaris:',
      ...topThreeMenus.map(
        (m, idx) => `#${idx + 1} ${m.name} — ${m.sold} terjual (${formatRupiah(m.revenue)})`
      ),
    ].join('\n');

    try {
      const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Rekap-LokaKasir-${period}.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      // Fallback safely
    }
    onShowToast('Rekap PDF berhasil diunduh');
  };

  const handleShareWhatsApp = async () => {
    const summary = [
      `*Laporan ${store.name}* (${report.subtitle})`,
      `Total Omzet: ${formatRupiah(report.totalSales)}`,
      `Transaksi: ${report.totalTransactions} struk`,
      `Tunai: ${formatRupiah(report.tunaiTotal)} (${report.tunaiPct}%)`,
      `QRIS: ${formatRupiah(report.qrisTotal)} (${report.qrisPct}%)`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(summary);
    } catch {
      // Clipboard optional in sandbox
    }
    onShowToast('Ringkasan laporan disalin untuk WhatsApp');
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
            <span>{store.isOpen ? 'Shift Aktif' : 'Shift Tutup'}</span>
          </div>
        </section>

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
              {topThreeMenus.map((item, index) => {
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
              })}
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
            onClick={handleDownloadReport}
            className="h-12 min-h-[48px] px-4 rounded-xl bg-surface-container-lowest border border-outline-variant text-on-surface text-[15px] font-semibold flex items-center justify-center gap-2 hover:bg-surface-container active:scale-95 transition-all duration-150"
          >
            <FileDown className="w-5 h-5 text-primary" />
            <span>Unduh Rekap PDF</span>
          </button>
          <button
            type="button"
            onClick={handleShareWhatsApp}
            className="h-12 min-h-[48px] px-4 rounded-xl bg-primary-container text-on-primary text-[15px] font-semibold flex items-center justify-center gap-2 shadow-xs hover:bg-primary active:scale-95 transition-all duration-150"
          >
            <Share2 className="w-5 h-5" />
            <span>Bagikan ke WhatsApp</span>
          </button>
        </section>
      </main>
    </AppShell>
  );
}
