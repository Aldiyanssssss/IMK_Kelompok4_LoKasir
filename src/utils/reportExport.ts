import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatRupiah } from '../data/seed';
import { ReportPeriod, ReportSummary, StoreInfo } from '../types';

export function getReportPeriodLabel(period: ReportPeriod): string {
  switch (period) {
    case 'hari-ini':
      return 'Hari Ini';
    case '7-hari':
      return '7 Hari Terakhir';
    case 'bulan-ini':
      return 'Bulan Ini';
  }
}

export function getReportPdfFilename(period: ReportPeriod): string {
  switch (period) {
    case 'hari-ini':
      return 'Laporan-LokaKasir-HariIni.pdf';
    case '7-hari':
      return 'Laporan-LokaKasir-7Hari.pdf';
    case 'bulan-ini':
      return 'Laporan-LokaKasir-BulanIni.pdf';
  }
}

export function formatReportDateTime(date: Date = new Date()): string {
  const datePart = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${datePart}, ${hh}:${mm} WIB`;
}

export function generateReportPdf(
  store: StoreInfo,
  report: ReportSummary,
  generatedAt: Date = new Date()
): string {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;
  const periodLabel = getReportPeriodLabel(report.period);
  const generatedLabel = formatReportDateTime(generatedAt);

  // Palette selaras identitas visual LokaKasir
  const primary: [number, number, number] = [15, 118, 110]; // #0f766e
  const primaryDark: [number, number, number] = [0, 92, 85]; // #005c55
  const primarySoft: [number, number, number] = [232, 247, 245];
  const amber: [number, number, number] = [254, 147, 44]; // #fe932c
  const surfaceSoft: [number, number, number] = [245, 247, 255];
  const borderLight: [number, number, number] = [212, 222, 220];
  const textDark: [number, number, number] = [19, 27, 46]; // #131b2e
  const textMuted: [number, number, number] = [71, 85, 105];

  const drawHeader = (isFirstPage: boolean) => {
    const headerHeight = isFirstPage ? 34 : 18;
    doc.setFillColor(...primary);
    doc.rect(0, 0, pageWidth, headerHeight, 'F');

    // Aksen garis bawah tipis emerald gelap
    doc.setFillColor(...primaryDark);
    doc.rect(0, headerHeight - 1.5, pageWidth, 1.5, 'F');

    if (isFirstPage) {
      // Badge brand
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(marginX, 7.5, 28, 7, 1.5, 1.5, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(...primaryDark);
      doc.text('LokaKasir', marginX + 14, 12.2, { align: 'center' });

      // Judul utama
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(17);
      doc.text('LAPORAN PENJUALAN', marginX, 23);

      // Nama toko
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(220, 248, 244);
      doc.text(store.name, marginX, 28.8);

      // Info periode & tanggal di sisi kanan
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(255, 255, 255);
      doc.text(`Periode: ${periodLabel}`, pageWidth - marginX, 14, { align: 'right' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(220, 248, 244);
      doc.text(`Dibuat: ${generatedLabel}`, pageWidth - marginX, 20, { align: 'right' });
      if (store.phone) {
        doc.text(`Telp: ${store.phone}`, pageWidth - marginX, 25.5, { align: 'right' });
      }
    } else {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(255, 255, 255);
      doc.text(`LAPORAN PENJUALAN — ${store.name}`, marginX, 11);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(220, 248, 244);
      doc.text(`Periode: ${periodLabel}`, pageWidth - marginX, 11, { align: 'right' });
    }
  };

  drawHeader(true);

  let y = 42;

  // Sub-header info periode
  doc.setFillColor(...primarySoft);
  doc.setDrawColor(...borderLight);
  doc.roundedRect(marginX, y, contentWidth, 9.5, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(...primaryDark);
  doc.text(`Ringkasan Periode: ${periodLabel}`, marginX + 4, y + 6);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...textMuted);
  doc.text(report.subtitle, pageWidth - marginX - 4, y + 6, { align: 'right' });

  y += 16;

  // Judul Bagian 1: Ringkasan Penjualan
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...textDark);
  doc.text('Ringkasan Penjualan', marginX, y);
  y += 4.5;

  // 3 KPI Cards sejajar
  const cardGap = 4;
  const cardWidth = (contentWidth - cardGap * 2) / 3;
  const cardHeight = 22;

  const kpis = [
    {
      label: 'TOTAL OMZET',
      value: formatRupiah(report.totalSales),
      note: 'Seluruh transaksi berhasil',
      accent: primary,
    },
    {
      label: 'TOTAL TRANSAKSI',
      value: `${report.totalTransactions} transaksi`,
      note: 'Struk tercatat di database',
      accent: primaryDark,
    },
    {
      label: 'RATA-RATA PEMBELIAN',
      value: formatRupiah(report.averagePerBuyer),
      note: 'Per transaksi selesai',
      accent: amber,
    },
  ];

  kpis.forEach((kpi, idx) => {
    const cx = marginX + idx * (cardWidth + cardGap);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...borderLight);
    doc.roundedRect(cx, y, cardWidth, cardHeight, 2, 2, 'FD');

    doc.setFillColor(...kpi.accent);
    doc.rect(cx, y, cardWidth, 1.5, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.3);
    doc.setTextColor(...textMuted);
    doc.text(kpi.label, cx + 3.5, y + 6.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...textDark);
    doc.text(kpi.value, cx + 3.5, y + 13.5, { maxWidth: cardWidth - 7 });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(...textMuted);
    doc.text(kpi.note, cx + 3.5, y + 18.8, { maxWidth: cardWidth - 7 });
  });

  y += cardHeight + 9;

  // Judul Bagian 2: Rincian Metode Pembayaran
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...textDark);
  doc.text('Metode Pembayaran', marginX, y);
  y += 4.5;

  const payCardHeight = 25;
  doc.setFillColor(...surfaceSoft);
  doc.setDrawColor(...borderLight);
  doc.roundedRect(marginX, y, contentWidth, payCardHeight, 2, 2, 'FD');

  // Bar perbandingan Tunai vs QRIS
  const barX = marginX + 4;
  const barY = y + 5;
  const barW = contentWidth - 8;
  const barH = 4;

  doc.setFillColor(226, 232, 240);
  doc.roundedRect(barX, barY, barW, barH, 1.5, 1.5, 'F');

  if (report.totalSales > 0) {
    const tunaiW = Math.max(0, Math.min(barW, (report.tunaiPct / 100) * barW));
    const qrisW = Math.max(0, barW - tunaiW);
    if (tunaiW > 0) {
      doc.setFillColor(...primary);
      doc.rect(barX, barY, tunaiW, barH, 'F');
    }
    if (qrisW > 0) {
      doc.setFillColor(...amber);
      doc.rect(barX + tunaiW, barY, qrisW, barH, 'F');
    }
  }

  // Detail Tunai & QRIS
  const halfW = (barW - 6) / 2;
  const detailY = y + 14;

  // Tunai
  doc.setFillColor(...primary);
  doc.circle(barX + 1.8, detailY - 1, 1.6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...textDark);
  doc.text('Tunai', barX + 5.2, detailY);
  doc.setTextColor(...primaryDark);
  doc.text(`${report.tunaiPct}%`, barX + halfW, detailY, { align: 'right' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...textDark);
  doc.text(formatRupiah(report.tunaiTotal), barX + 5.2, detailY + 6.2);

  // Separator vertikal
  doc.setDrawColor(...borderLight);
  doc.line(barX + halfW + 3, detailY - 3, barX + halfW + 3, detailY + 7.5);

  // QRIS
  const qx = barX + halfW + 6;
  doc.setFillColor(...amber);
  doc.circle(qx + 1.8, detailY - 1, 1.6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...textDark);
  doc.text('QRIS', qx + 5.2, detailY);
  doc.setTextColor(144, 77, 0);
  doc.text(`${report.qrisPct}%`, qx + halfW, detailY, { align: 'right' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...textDark);
  doc.text(formatRupiah(report.qrisTotal), qx + 5.2, detailY + 6.2);

  y += payCardHeight + 10;

  // Judul Bagian 3: Tabel Menu Terlaris
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...textDark);
  doc.text('Daftar Menu Terlaris', marginX, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...textMuted);
  doc.text(
    report.topMenus.length > 0
      ? `Total ${report.topMenus.length} menu terjual`
      : 'Belum ada data penjualan',
    pageWidth - marginX,
    y,
    { align: 'right' }
  );
  y += 4;

  const tableBody =
    report.topMenus.length > 0
      ? report.topMenus.map((menu, index) => {
          const share =
            report.totalSales > 0
              ? `${((menu.revenue / report.totalSales) * 100).toFixed(1).replace('.', ',')}%`
              : '0,0%';
          return [
            String(index + 1),
            menu.name,
            menu.category,
            `${menu.sold} porsi`,
            formatRupiah(menu.revenue),
            share,
          ];
        })
      : [
          [
            '-',
            'Belum ada transaksi pada periode ini.',
            '-',
            '0 porsi',
            'Rp 0',
            '0%',
          ],
        ];

  autoTable(doc, {
    startY: y,
    margin: { top: 24, left: marginX, right: marginX, bottom: 20 },
    head: [['No', 'Nama Menu', 'Kategori', 'Terjual', 'Total Pendapatan', 'Kontribusi']],
    body: tableBody,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.8,
      cellPadding: { top: 3.2, right: 3, bottom: 3.2, left: 3 },
      textColor: textDark,
      lineColor: borderLight,
      lineWidth: 0.2,
      valign: 'middle',
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: primary,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'left',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 11, halign: 'center' },
      1: { cellWidth: 65, halign: 'left' },
      2: { cellWidth: 26, halign: 'left' },
      3: { cellWidth: 23, halign: 'center' },
      4: { cellWidth: 36, halign: 'right', fontStyle: 'bold' },
      5: { cellWidth: 21, halign: 'right' },
    },
    didDrawPage: (data) => {
      if (data.pageNumber > 1) {
        drawHeader(false);
      }
    },
  });

  // Baris catatan ringkas di bawah tabel jika masih cukup ruang
  const finalY = (doc as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y + 20;
  if (finalY + 18 < pageHeight - 16) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(...textMuted);
    doc.text(
      'Catatan: Seluruh angka pada dokumen ini dihitung langsung dari riwayat transaksi yang tersimpan di database LokaKasir.',
      marginX,
      finalY + 8,
      { maxWidth: contentWidth }
    );
  }

  // Footer seragam di setiap halaman
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(...borderLight);
    doc.setLineWidth(0.25);
    doc.line(marginX, pageHeight - 13, pageWidth - marginX, pageHeight - 13);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(...textMuted);
    doc.text(
      `Dibuat otomatis oleh LokaKasir • ${store.name} • ${generatedLabel}`,
      marginX,
      pageHeight - 8
    );
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...primaryDark);
    doc.text(`Halaman ${i} dari ${totalPages}`, pageWidth - marginX, pageHeight - 8, {
      align: 'right',
    });
  }

  const filename = getReportPdfFilename(report.period);
  doc.save(filename);
  return filename;
}

export function buildWhatsAppReportText(
  store: StoreInfo,
  report: ReportSummary,
  generatedAt: Date = new Date()
): string {
  const periodLabel = getReportPeriodLabel(report.period);
  const dateLabel = formatReportDateTime(generatedAt);

  if (report.totalTransactions === 0) {
    return [
      '📊 *LAPORAN PENJUALAN LOKAKASIR*',
      '',
      `🏪 *Nama Toko:* ${store.name}`,
      `📅 *Periode:* ${periodLabel}`,
      `🕒 *Tanggal:* ${dateLabel}`,
      '',
      '━━━━━━━━━━━━━━━━━━',
      '',
      'ℹ️ Belum ada transaksi yang tercatat pada periode ini.',
      '',
      '━━━━━━━━━━━━━━━━━━',
      '',
      '✨ Laporan ini dibuat secara otomatis menggunakan *LokaKasir*.',
      '',
      '*Terima kasih telah menggunakan LokaKasir!*',
    ].join('\n');
  }

  const topThree = report.topMenus.slice(0, 3);
  const topMenuLines =
    topThree.length > 0
      ? topThree.map((m, idx) => `${idx + 1}. ${m.name} — ${m.sold} terjual`)
      : ['Belum ada data menu terjual.'];

  return [
    '📊 *LAPORAN PENJUALAN LOKAKASIR*',
    '',
    `🏪 *Nama Toko:* ${store.name}`,
    `📅 *Periode:* ${periodLabel}`,
    `🕒 *Tanggal:* ${dateLabel}`,
    '',
    '━━━━━━━━━━━━━━━━━━',
    '',
    '💰 *RINGKASAN PENJUALAN*',
    '',
    `• Total Omzet: ${formatRupiah(report.totalSales)}`,
    `• Total Transaksi: ${report.totalTransactions} transaksi`,
    `• Rata-rata Pembelian: ${formatRupiah(report.averagePerBuyer)}`,
    '',
    '💳 *METODE PEMBAYARAN*',
    '',
    `• Tunai: ${formatRupiah(report.tunaiTotal)} (${report.tunaiPct}%)`,
    `• QRIS: ${formatRupiah(report.qrisTotal)} (${report.qrisPct}%)`,
    '',
    '🏆 *MENU TERLARIS*',
    '',
    ...topMenuLines,
    '',
    '━━━━━━━━━━━━━━━━━━',
    '',
    '✨ Laporan ini dibuat secara otomatis menggunakan *LokaKasir*.',
    '',
    '*Terima kasih telah menggunakan LokaKasir!*',
  ].join('\n');
}

export async function shareReportViaWhatsApp(
  text: string,
  title: string
): Promise<'shared' | 'whatsapp' | 'cancelled'> {
  const isMobile =
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

  if (isMobile && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'cancelled';
      }
      // Fallback ke URL WhatsApp jika Web Share API gagal
    }
  }

  const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
  window.open(waUrl, '_blank', 'noopener,noreferrer');
  return 'whatsapp';
}
