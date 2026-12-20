import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  Activity,
  DAY_NAMES_SHORT_ID,
  MONTH_NAMES_ID,
  MonthlyMetrics,
  MonthlyReport,
  OptionalFee,
  UserProfile,
  WorkSchedule,
} from '../types';
import {
  formatDateId,
  formatPercent,
  formatRupiah,
  formatRupiahDecimal,
  getDaysInMonth,
  getFirstDayOfMonthWeekday,
  getMonthPrefix,
  makeDateStr,
  sanitizeFilenamePart,
} from '../utils/calculations';

// Belma Beauty cohesive PDF palette (RGB)
const COLOR = {
  charcoal: [44, 38, 35] as [number, number, number],
  muted: [112, 100, 93] as [number, number, number],
  rose: [185, 125, 126] as [number, number, number],
  roseDark: [155, 97, 99] as [number, number, number],
  brown: [140, 109, 89] as [number, number, number],
  cream: [247, 242, 236] as [number, number, number],
  nude: [232, 217, 202] as [number, number, number],
  hairline: [224, 213, 202] as [number, number, number],
  white: [255, 255, 255] as [number, number, number],
  // Status colors
  greenBg: [233, 245, 238] as [number, number, number],
  greenText: [31, 106, 74] as [number, number, number],
  yellowBg: [253, 245, 222] as [number, number, number],
  yellowText: [143, 101, 16] as [number, number, number],
  orangeBg: [253, 238, 228] as [number, number, number],
  orangeText: [166, 79, 27] as [number, number, number],
  redBg: [252, 234, 234] as [number, number, number],
  redText: [153, 44, 44] as [number, number, number],
  blueBg: [232, 241, 251] as [number, number, number],
  blueText: [37, 90, 150] as [number, number, number],
  grayBg: [244, 242, 239] as [number, number, number],
  grayText: [120, 114, 110] as [number, number, number],
};

interface GeneratePdfParams {
  profile: UserProfile | null;
  metrics: MonthlyMetrics;
  activities: Activity[];
  optionalFees: OptionalFee[];
  schedules: WorkSchedule[];
  savedReport: MonthlyReport | null;
  evaluationDraft: {
    achievements: string;
    obstacles: string;
    unfinishedWork: string;
    nextMonthPlan: string;
    supervisorNotes: string;
  };
}

function drawRunningHeader(
  doc: jsPDF,
  company: string,
  sectionTitle: string,
  periodLabel: string,
) {
  const pageWidth = doc.internal.pageSize.getWidth();
  // Soft top rose accent bar
  doc.setFillColor(...COLOR.rose);
  doc.rect(0, 0, pageWidth, 2.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR.brown);
  doc.text(company.toUpperCase(), 14, 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...COLOR.muted);
  doc.text(`${sectionTitle}  ·  ${periodLabel}`, pageWidth - 14, 11, { align: 'right' });

  doc.setDrawColor(...COLOR.hairline);
  doc.setLineWidth(0.3);
  doc.line(14, 14, pageWidth - 14, 14);
}

function drawAllFooters(doc: jsPDF, company: string, periodLabel: string, statusLabel: string) {
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    doc.setDrawColor(...COLOR.hairline);
    doc.setLineWidth(0.3);
    doc.line(14, pageHeight - 12, pageWidth - 14, pageHeight - 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...COLOR.muted);
    doc.text(
      `${company} — Monthly Designer Work Report (${periodLabel}) · Status: ${statusLabel}`,
      14,
      pageHeight - 7,
    );
    doc.text(`Halaman ${i} dari ${totalPages}`, pageWidth - 14, pageHeight - 7, { align: 'right' });
  }
}

function truncateText(text: string, maxLen: number): string {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1)}…`;
}

export function generateMonthlyReportPdf(params: GeneratePdfParams): string {
  const { profile, metrics, activities, optionalFees, schedules, savedReport, evaluationDraft } = params;

  const company = savedReport?.company || profile?.company || metrics.effectiveSetting.company || 'Belma Beauty';
  const designerName = savedReport?.designerName || profile?.fullName || metrics.effectiveSetting.designerName || 'Graphic Designer';
  const position = savedReport?.position || profile?.position || 'Graphic Designer';
  const department = savedReport?.department || profile?.department || 'Creative / Design';
  const supervisorName = savedReport?.supervisorName || profile?.supervisorName || metrics.effectiveSetting.supervisorName || '-';
  const periodLabel = `${MONTH_NAMES_ID[metrics.month - 1]} ${metrics.year}`;
  const statusLabel = savedReport?.reportStatus || 'Draft';
  const prefix = getMonthPrefix(metrics.year, metrics.month);

  const monthActivities = activities
    .filter((a) => a.date.startsWith(prefix))
    .sort((a, b) => a.date.localeCompare(b.date));
  const monthFees = optionalFees
    .filter((f) => f.workDate.startsWith(prefix))
    .sort((a, b) => a.workDate.localeCompare(b.workDate));
  const scheduleByDate = new Map<string, WorkSchedule>();
  for (const s of schedules) {
    if (s.date.startsWith(prefix)) scheduleByDate.set(s.date, s);
  }

  // Initialize A4 Portrait
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pw = doc.internal.pageSize.getWidth(); // 210

  // ==========================================================
  // PAGE 1 — MONTHLY SUMMARY (A4 Portrait)
  // ==========================================================
  doc.setFillColor(...COLOR.cream);
  doc.rect(0, 0, pw, 54, 'F');
  doc.setFillColor(...COLOR.rose);
  doc.rect(0, 0, pw, 3.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...COLOR.roseDark);
  doc.text(company.toUpperCase(), 16, 18);

  doc.setFont('times', 'bold');
  doc.setFontSize(23);
  doc.setTextColor(...COLOR.charcoal);
  doc.text('Monthly Designer Work Report', 16, 31);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(...COLOR.brown);
  doc.text(`Periode Laporan: ${periodLabel}`, 16, 40);

  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR.muted);
  doc.text(
    `Status Dokumen: ${statusLabel}${savedReport?.finalizedAt ? `  ·  Difinalisasi: ${savedReport.finalizedAt.slice(0, 10)}` : ''}`,
    16,
    47,
  );

  // Employee identity block
  autoTable(doc, {
    startY: 62,
    theme: 'plain',
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 3, textColor: COLOR.charcoal },
    columnStyles: {
      0: { fontStyle: 'bold', textColor: COLOR.muted, cellWidth: 40 },
      1: { cellWidth: 55 },
      2: { fontStyle: 'bold', textColor: COLOR.muted, cellWidth: 38 },
      3: { cellWidth: 49 },
    },
    body: [
      ['Nama Designer', designerName, 'Perusahaan', company],
      ['Jabatan', position, 'Departemen', department],
      ['Nama Atasan', supervisorName, 'Tanggal Cetak', formatDateId(new Date().toISOString().slice(0, 10))],
      ['Email', profile?.email || '-', 'Siklus Kerja', `${metrics.workingDaysTarget} hari kerja · ${metrics.offDaysTarget} libur`],
    ],
    margin: { left: 14, right: 14 },
    tableLineColor: COLOR.hairline,
    tableLineWidth: 0.3,
  });

  const afterIdentityY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;

  // Section heading: Productivity KPI Cards
  doc.setFont('times', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...COLOR.charcoal);
  doc.text('Ringkasan Produktivitas Bulanan', 14, afterIdentityY);

  const kpiTop = afterIdentityY + 5;
  const cardGap = 4;
  const cardW = (pw - 28 - cardGap * 2) / 3;
  const cardH = 22;

  const kpis = [
    { label: 'Target Desain', value: `${metrics.targetDesigns} Desain`, sub: `${metrics.dailyTarget} desain / hari kerja`, tint: COLOR.cream },
    { label: 'Desain Selesai', value: `${metrics.completedCount} Desain`, sub: `Kekurangan: ${metrics.shortfallCount} desain`, tint: COLOR.greenBg },
    { label: 'Pencapaian', value: formatPercent(metrics.achievementPercentage, 1), sub: `Hari aktif: ${metrics.activeDays} hari`, tint: COLOR.cream },
    { label: 'Dalam Proses', value: `${metrics.inProgressCount} Project`, sub: 'Belum dihitung selesai', tint: COLOR.yellowBg },
    { label: 'Status Revisi', value: `${metrics.revisionCount} Project`, sub: 'Tidak menambah hitungan', tint: COLOR.orangeBg },
    { label: 'Tidak Dikerjakan', value: `${metrics.uncompletedCount} Project`, sub: `Hari libur tercatat: ${metrics.holidayDays}`, tint: COLOR.redBg },
  ];

  kpis.forEach((k, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const x = 14 + col * (cardW + cardGap);
    const y = kpiTop + row * (cardH + cardGap);

    doc.setFillColor(...k.tint);
    doc.setDrawColor(...COLOR.hairline);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, y, cardW, cardH, 2.2, 2.2, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...COLOR.muted);
    doc.text(k.label, x + 4.5, y + 6.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13.5);
    doc.setTextColor(...COLOR.charcoal);
    doc.text(k.value, x + 4.5, y + 13.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...COLOR.muted);
    doc.text(k.sub, x + 4.5, y + 19);
  });

  // Income Summary Bar
  const incomeTitleY = kpiTop + cardH * 2 + cardGap + 12;
  doc.setFont('times', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...COLOR.charcoal);
  doc.text('Ringkasan Penghasilan', 14, incomeTitleY);

  autoTable(doc, {
    startY: incomeTitleY + 4,
    theme: 'grid',
    headStyles: {
      fillColor: COLOR.rose,
      textColor: COLOR.white,
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'left',
    },
    styles: {
      font: 'helvetica',
      fontSize: 9,
      cellPadding: 3.5,
      lineColor: COLOR.hairline,
      lineWidth: 0.25,
      textColor: COLOR.charcoal,
    },
    columnStyles: {
      1: { halign: 'right', cellWidth: 55 },
    },
    head: [['Komponen Penghasilan', 'Nilai']],
    body: [
      ['Gaji Target Bulanan (Basis 52 Desain)', formatRupiah(metrics.targetSalary)],
      ['Fee Dasar per Desain (Presisi Penuh Internal)', formatRupiahDecimal(metrics.exactRatePerDesign, 2)],
      [`Gaji Reguler Proporsional (${Math.min(metrics.completedCount, metrics.targetDesigns)} × ${formatRupiahDecimal(metrics.exactRatePerDesign, 2)})`, formatRupiah(metrics.regularSalary)],
      ['Optional Fee — Disetujui', formatRupiah(metrics.approvedOptionalFee)],
      ['Optional Fee — Sudah Dibayarkan', formatRupiah(metrics.paidOptionalFee)],
      [
        { content: 'Total Penghasilan (Gaji Reguler + Optional Fee Disetujui/Dibayar)', styles: { fontStyle: 'bold', fillColor: COLOR.cream } },
        { content: formatRupiah(metrics.totalIncome), styles: { fontStyle: 'bold', fillColor: COLOR.cream, halign: 'right' } },
      ],
    ],
    margin: { left: 14, right: 14 },
  });

  // Note explaining revision integrity & optional fee separation
  const noteY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  doc.setFillColor(...COLOR.cream);
  doc.roundedRect(14, noteY, pw - 28, 17, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...COLOR.brown);
  doc.text('Catatan Perhitungan', 18, noteY + 5.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(...COLOR.muted);
  doc.text(
    'Setiap project memiliki ID unik. Revisi tidak dihitung sebagai desain baru. Perhitungan gaji reguler menggunakan nilai asli Rp Target / Target Desain dan dibulatkan pada total akhir. Optional Fee hanya masuk total jika berstatus Disetujui atau Sudah Dibayarkan.',
    18,
    noteY + 10.5,
    { maxWidth: pw - 36 },
  );

  // ==========================================================
  // PAGE 2 — MONTHLY ACTIVITY CALENDAR (A4 Landscape!)
  // ==========================================================
  doc.addPage('a4', 'landscape');
  const lw = doc.internal.pageSize.getWidth(); // 297
  const lh = doc.internal.pageSize.getHeight(); // 210
  drawRunningHeader(doc, company, 'Kalender Aktivitas Bulanan', periodLabel);

  doc.setFont('times', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...COLOR.charcoal);
  doc.text(`Kalender Aktivitas — ${periodLabel}`, 14, 22);

  // Color Legend
  const legendItems: Array<{ label: string; bg: [number, number, number]; text: [number, number, number] }> = [
    { label: 'Selesai', bg: COLOR.greenBg, text: COLOR.greenText },
    { label: 'Dalam Proses', bg: COLOR.yellowBg, text: COLOR.yellowText },
    { label: 'Revisi', bg: COLOR.orangeBg, text: COLOR.orangeText },
    { label: 'Tidak Dikerjakan', bg: COLOR.redBg, text: COLOR.redText },
    { label: 'Tidak Ada Aktivitas', bg: COLOR.grayBg, text: COLOR.grayText },
    { label: 'Hari Libur', bg: COLOR.blueBg, text: COLOR.blueText },
  ];
  let legX = 120;
  legendItems.forEach((leg) => {
    doc.setFillColor(...leg.bg);
    doc.setDrawColor(...leg.text);
    doc.setLineWidth(0.2);
    doc.rect(legX, 18.2, 4, 3.2, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...COLOR.charcoal);
    doc.text(leg.label, legX + 5.2, 21);
    legX += doc.getTextWidth(leg.label) + 10.5;
  });

  // Build calendar grid (7 cols x 5 or 6 rows)
  const daysInMonth = getDaysInMonth(metrics.year, metrics.month);
  const firstWeekday = getFirstDayOfMonthWeekday(metrics.year, metrics.month);
  const totalSlots = firstWeekday + daysInMonth;
  const rows = Math.ceil(totalSlots / 7);

  const calX = 14;
  const calY = 26;
  const calW = lw - 28; // 269
  const headerH = 7;
  const calH = lh - calY - 17; // leaves room for footer
  const cellW = calW / 7;
  const cellH = (calH - headerH) / rows;

  // Draw day-of-week headers
  for (let c = 0; c < 7; c++) {
    const hx = calX + c * cellW;
    doc.setFillColor(...COLOR.nude);
    doc.setDrawColor(...COLOR.hairline);
    doc.setLineWidth(0.25);
    doc.rect(hx, calY, cellW, headerH, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...COLOR.charcoal);
    doc.text(DAY_NAMES_SHORT_ID[c], hx + cellW / 2, calY + 4.8, { align: 'center' });
  }

  // Draw day cells
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < 7; c++) {
      const slot = r * 7 + c;
      const dayNum = slot - firstWeekday + 1;
      const x = calX + c * cellW;
      const y = calY + headerH + r * cellH;

      if (dayNum < 1 || dayNum > daysInMonth) {
        doc.setFillColor(250, 248, 245);
        doc.setDrawColor(...COLOR.hairline);
        doc.setLineWidth(0.2);
        doc.rect(x, y, cellW, cellH, 'FD');
        continue;
      }

      const dateStr = makeDateStr(metrics.year, metrics.month, dayNum);
      const dayActs = monthActivities.filter((a) => a.date === dateStr);
      const sched = scheduleByDate.get(dateStr);
      const isHoliday = sched?.dayType === 'Hari Libur' || sched?.dayType === 'Hari Libur Khusus';
      const isNoAssign = sched?.dayType === 'Tanpa Penugasan';

      // Determine cell background based on primary status
      let bg = COLOR.grayBg;
      let numColor = COLOR.muted;
      if (isHoliday) {
        bg = COLOR.blueBg;
        numColor = COLOR.blueText;
      } else if (dayActs.length > 0) {
        if (dayActs.some((a) => a.status === 'Tidak Dikerjakan')) {
          bg = COLOR.redBg;
          numColor = COLOR.redText;
        } else if (dayActs.some((a) => a.status === 'Revisi')) {
          bg = COLOR.orangeBg;
          numColor = COLOR.orangeText;
        } else if (dayActs.some((a) => a.status === 'Dalam Proses')) {
          bg = COLOR.yellowBg;
          numColor = COLOR.yellowText;
        } else {
          bg = COLOR.greenBg;
          numColor = COLOR.greenText;
        }
      }

      doc.setFillColor(...bg);
      doc.setDrawColor(...COLOR.hairline);
      doc.setLineWidth(0.25);
      doc.rect(x, y, cellW, cellH, 'FD');

      // Date number + count
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(...numColor);
      doc.text(String(dayNum), x + 2.2, y + 4.8);

      if (dayActs.length > 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.5);
        doc.setTextColor(...COLOR.muted);
        doc.text(`${dayActs.length} item`, x + cellW - 2.2, y + 4.5, { align: 'right' });
      } else if (isHoliday) {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(6.5);
        doc.setTextColor(...COLOR.blueText);
        doc.text(sched?.dayType === 'Hari Libur Khusus' ? 'Libur Khusus' : 'Libur', x + cellW - 2.2, y + 4.5, { align: 'right' });
      } else if (isNoAssign) {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(6);
        doc.setTextColor(...COLOR.muted);
        doc.text('Tanpa tugas', x + cellW - 2.2, y + 4.5, { align: 'right' });
      }

      // List up to 3 activities inside cell
      let ty = y + 9;
      const maxLines = rows >= 6 ? 3 : 4;
      dayActs.slice(0, maxLines).forEach((act) => {
        if (ty + 2.5 > y + cellH - 1.5) return;
        const shortStatus =
          act.status === 'Selesai'
            ? '[S]'
            : act.status === 'Dalam Proses'
              ? '[P]'
              : act.status === 'Revisi'
                ? '[R]'
                : '[X]';
        const statusColor =
          act.status === 'Selesai'
            ? COLOR.greenText
            : act.status === 'Dalam Proses'
              ? COLOR.yellowText
              : act.status === 'Revisi'
                ? COLOR.orangeText
                : COLOR.redText;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.2);
        doc.setTextColor(...statusColor);
        doc.text(shortStatus, x + 2, ty);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.2);
        doc.setTextColor(...COLOR.charcoal);
        doc.text(truncateText(act.projectName, 20), x + 6.2, ty);
        ty += 4.2;
      });
      if (dayActs.length > maxLines && ty < y + cellH - 1.5) {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(6);
        doc.setTextColor(...COLOR.muted);
        doc.text(`+${dayActs.length - maxLines} lainnya`, x + 2, ty);
      }
      if (isHoliday && sched?.notes) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6);
        doc.setTextColor(...COLOR.blueText);
        doc.text(truncateText(sched.notes, 24), x + 2, y + cellH - 2.5);
      }
    }
  }

  // ==========================================================
  // PAGE 3 — COMPLETED PROJECTS (A4 Portrait)
  // ==========================================================
  doc.addPage('a4', 'portrait');
  drawRunningHeader(doc, company, 'Daftar Project Selesai', periodLabel);

  doc.setFont('times', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...COLOR.charcoal);
  doc.text(`Project Selesai (${metrics.completedItems.length})`, 14, 24);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR.muted);
  doc.text('Daftar unik project yang dinyatakan selesai pada periode ini. Revisi tidak dihitung sebagai desain baru.', 14, 29.5);

  autoTable(doc, {
    startY: 34,
    theme: 'grid',
    headStyles: { fillColor: COLOR.greenText, textColor: COLOR.white, fontSize: 8, fontStyle: 'bold' },
    styles: { font: 'helvetica', fontSize: 8, cellPadding: 2.8, lineColor: COLOR.hairline, lineWidth: 0.25, textColor: COLOR.charcoal, valign: 'top' },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 26 },
      2: { cellWidth: 46, fontStyle: 'bold' },
      3: { cellWidth: 32 },
      4: { cellWidth: 68 },
    },
    head: [['No', 'Tanggal', 'Nama Project', 'Kategori', 'Keterangan']],
    body:
      metrics.completedItems.length > 0
        ? metrics.completedItems.map((item, i) => [
            String(i + 1),
            formatDateId(item.project.completedAt || item.lastActivityDate),
            item.project.projectName,
            item.project.category,
            item.project.description || item.activitiesInMonth[item.activitiesInMonth.length - 1]?.description || '-',
          ])
        : [['-', '-', 'Belum ada project selesai pada periode ini.', '-', '-']],
    margin: { top: 20, left: 14, right: 14, bottom: 18 },
    didDrawPage: (data) => {
      if (data.pageNumber > 1) drawRunningHeader(doc, company, 'Daftar Project Selesai (Lanjutan)', periodLabel);
    },
  });

  // ==========================================================
  // PAGE 4 — INCOMPLETE PROJECTS (A4 Portrait)
  // ==========================================================
  doc.addPage('a4', 'portrait');
  drawRunningHeader(doc, company, 'Project Belum Selesai', periodLabel);

  doc.setFont('times', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...COLOR.charcoal);
  doc.text(`Project Dalam Proses, Revisi & Tidak Dikerjakan (${metrics.incompleteItems.length})`, 14, 24);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR.muted);
  doc.text('Project berikut belum dihitung sebagai desain selesai dalam kalkulasi gaji reguler bulan ini.', 14, 29.5);

  autoTable(doc, {
    startY: 34,
    theme: 'grid',
    headStyles: { fillColor: COLOR.brown, textColor: COLOR.white, fontSize: 8, fontStyle: 'bold' },
    styles: { font: 'helvetica', fontSize: 8, cellPadding: 2.8, lineColor: COLOR.hairline, lineWidth: 0.25, textColor: COLOR.charcoal, valign: 'top' },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      1: { cellWidth: 24 },
      2: { cellWidth: 42, fontStyle: 'bold' },
      3: { cellWidth: 28 },
      4: { cellWidth: 26 },
      5: { cellWidth: 53 },
    },
    head: [['No', 'Update', 'Nama Project', 'Kategori', 'Status', 'Alasan / Kendala']],
    body:
      metrics.incompleteItems.length > 0
        ? metrics.incompleteItems.map((item, i) => [
            String(i + 1),
            formatDateId(item.lastActivityDate),
            item.project.projectName,
            item.project.category,
            item.monthStatus,
            item.lastReason || item.project.description || '-',
          ])
        : [['-', '-', 'Tidak ada project tertunda pada periode ini.', '-', '-', '-']],
    margin: { top: 20, left: 14, right: 14, bottom: 18 },
    didDrawPage: (data) => {
      if (data.pageNumber > 1) drawRunningHeader(doc, company, 'Project Belum Selesai (Lanjutan)', periodLabel);
    },
  });

  // ==========================================================
  // PAGE 5 — SALARY & OPTIONAL FEE (A4 Portrait)
  // ==========================================================
  doc.addPage('a4', 'portrait');
  drawRunningHeader(doc, company, 'Rincian Gaji & Optional Fee', periodLabel);

  doc.setFont('times', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...COLOR.charcoal);
  doc.text('Perhitungan Gaji Reguler Proporsional', 14, 24);

  autoTable(doc, {
    startY: 29,
    theme: 'grid',
    headStyles: { fillColor: COLOR.rose, textColor: COLOR.white, fontSize: 8.5, fontStyle: 'bold' },
    styles: { font: 'helvetica', fontSize: 8.8, cellPadding: 3.2, lineColor: COLOR.hairline, lineWidth: 0.25, textColor: COLOR.charcoal },
    columnStyles: {
      1: { halign: 'right', cellWidth: 60 },
    },
    head: [['Parameter', 'Nilai']],
    body: [
      ['Target Desain Bulanan', `${metrics.targetDesigns} desain (${metrics.workingDaysTarget} hari kerja × ${metrics.dailyTarget}/hari)`],
      ['Realisasi Desain Selesai', `${metrics.completedCount} desain`],
      ['Kekurangan Target', `${metrics.shortfallCount} desain`],
      ['Persentase Pencapaian', formatPercent(metrics.achievementPercentage, 2)],
      ['Gaji Target Bulanan', formatRupiah(metrics.targetSalary)],
      ['Fee Dasar per Desain (Rp Target ÷ Target)', formatRupiahDecimal(metrics.exactRatePerDesign, 2)],
      [
        { content: 'Total Gaji Reguler (Dibulatkan ke Rupiah Terdekat)', styles: { fontStyle: 'bold', fillColor: COLOR.cream } },
        { content: formatRupiah(metrics.regularSalary), styles: { fontStyle: 'bold', fillColor: COLOR.cream, halign: 'right' } },
      ],
    ],
    margin: { left: 14, right: 14 },
  });

  const optTitleY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 12;
  doc.setFont('times', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...COLOR.charcoal);
  doc.text('Rincian Optional Fee (Di Luar Jobdesk Reguler)', 14, optTitleY);

  autoTable(doc, {
    startY: optTitleY + 4,
    theme: 'grid',
    headStyles: { fillColor: COLOR.brown, textColor: COLOR.white, fontSize: 7.8, fontStyle: 'bold' },
    styles: { font: 'helvetica', fontSize: 7.8, cellPadding: 2.5, lineColor: COLOR.hairline, lineWidth: 0.25, textColor: COLOR.charcoal, valign: 'top' },
    columnStyles: {
      0: { cellWidth: 22 },
      1: { cellWidth: 44, fontStyle: 'bold' },
      2: { cellWidth: 10, halign: 'center' },
      3: { cellWidth: 26, halign: 'right' },
      4: { cellWidth: 26, halign: 'right' },
      5: { cellWidth: 28 },
      6: { cellWidth: 26 },
    },
    head: [['Tanggal', 'Nama Pekerjaan', 'Qty', 'Fee Satuan', 'Total Fee', 'Status', 'Atasan']],
    body:
      monthFees.length > 0
        ? monthFees.map((f) => [
            formatDateId(f.workDate),
            f.workName,
            String(f.quantity),
            formatRupiah(f.feeAmount),
            formatRupiah(f.totalFee),
            f.approvalStatus,
            f.supervisorName || '-',
          ])
        : [['-', 'Belum ada pencatatan Optional Fee bulan ini.', '-', '-', '-', '-', '-']],
    margin: { top: 20, left: 14, right: 14, bottom: 18 },
    didDrawPage: (data) => {
      if (data.pageNumber > 1) drawRunningHeader(doc, company, 'Rincian Optional Fee (Lanjutan)', periodLabel);
    },
  });

  const totY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  autoTable(doc, {
    startY: Math.min(totY, 240),
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 9.2, cellPadding: 3.5, lineColor: COLOR.hairline, lineWidth: 0.3, textColor: COLOR.charcoal },
    columnStyles: { 1: { halign: 'right', cellWidth: 55 } },
    body: [
      ['Subtotal Gaji Reguler', formatRupiah(metrics.regularSalary)],
      ['Subtotal Optional Fee (Disetujui)', formatRupiah(metrics.approvedOptionalFee)],
      ['Subtotal Optional Fee (Sudah Dibayarkan)', formatRupiah(metrics.paidOptionalFee)],
      ['Optional Fee Menunggu/Draft/Ditolak (Tidak Dihitung)', formatRupiah(metrics.pendingOptionalFee + metrics.draftOptionalFee + metrics.rejectedOptionalFee)],
      [
        { content: 'TOTAL PENGHASILAN BULAN INI', styles: { fontStyle: 'bold', fillColor: COLOR.nude } },
        { content: formatRupiah(metrics.totalIncome), styles: { fontStyle: 'bold', fillColor: COLOR.nude, halign: 'right' } },
      ],
    ],
    margin: { left: 14, right: 14 },
  });

  // ==========================================================
  // PAGE 6 — MONTHLY EVALUATION & SIGNATURES (A4 Portrait)
  // ==========================================================
  doc.addPage('a4', 'portrait');
  drawRunningHeader(doc, company, 'Evaluasi Bulanan & Persetujuan', periodLabel);

  doc.setFont('times', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...COLOR.charcoal);
  doc.text('Evaluasi Produktivitas Bulanan', 14, 24);

  const evalBlocks = [
    { title: '1. Pencapaian Bulan Ini', body: evaluationDraft.achievements || 'Belum diisi.' },
    { title: '2. Kendala & Tantangan', body: evaluationDraft.obstacles || 'Belum diisi.' },
    { title: '3. Pekerjaan yang Belum Selesai', body: evaluationDraft.unfinishedWork || 'Belum diisi.' },
    { title: '4. Rencana Bulan Berikutnya', body: evaluationDraft.nextMonthPlan || 'Belum diisi.' },
    { title: '5. Catatan Atasan', body: evaluationDraft.supervisorNotes || 'Belum ada catatan atasan.' },
  ];

  autoTable(doc, {
    startY: 29,
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 8.8, cellPadding: 4, lineColor: COLOR.hairline, lineWidth: 0.25, textColor: COLOR.charcoal, valign: 'top' },
    headStyles: { fillColor: COLOR.cream, textColor: COLOR.charcoal, fontStyle: 'bold', fontSize: 9 },
    columnStyles: { 0: { cellWidth: pw - 28 } },
    body: evalBlocks.flatMap((b) => [
      [{ content: b.title, styles: { fontStyle: 'bold', fillColor: COLOR.cream, textColor: COLOR.brown } }],
      [{ content: b.body, styles: { minCellHeight: 18 } }],
    ]),
    margin: { left: 14, right: 14 },
  });

  // Signatures block
  const sigY = Math.min((doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18, 232);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR.muted);
  doc.text(`Diserahkan pada periode: ${periodLabel}`, 14, sigY);

  const sigBoxW = 72;
  const leftSigX = 18;
  const rightSigX = pw - 18 - sigBoxW;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...COLOR.charcoal);
  doc.text('Dibuat Oleh,', leftSigX + sigBoxW / 2, sigY + 10, { align: 'center' });
  doc.text('Diperiksa & Disetujui Oleh,', rightSigX + sigBoxW / 2, sigY + 10, { align: 'center' });

  doc.setDrawColor(...COLOR.brown);
  doc.setLineWidth(0.3);
  doc.line(leftSigX, sigY + 36, leftSigX + sigBoxW, sigY + 36);
  doc.line(rightSigX, sigY + 36, rightSigX + sigBoxW, sigY + 36);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(designerName, leftSigX + sigBoxW / 2, sigY + 41.5, { align: 'center' });
  doc.text(supervisorName !== '-' ? supervisorName : 'Nama Atasan', rightSigX + sigBoxW / 2, sigY + 41.5, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...COLOR.muted);
  doc.text(position, leftSigX + sigBoxW / 2, sigY + 46, { align: 'center' });
  doc.text(`Atasan Langsung · ${company}`, rightSigX + sigBoxW / 2, sigY + 46, { align: 'center' });

  // Draw headers/footers consistently across all pages
  drawAllFooters(doc, company, periodLabel, statusLabel);

  const safeName = sanitizeFilenamePart(designerName);
  const monthName = sanitizeFilenamePart(MONTH_NAMES_ID[metrics.month - 1]);
  const filename = `BelmaBeauty_Monthly_Report_${safeName}_${monthName}_${metrics.year}.pdf`;
  doc.save(filename);
  return filename;
}
