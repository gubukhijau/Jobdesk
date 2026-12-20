import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Lock,
  RotateCcw,
  Save,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  Activity,
  MONTH_NAMES_ID,
  MonthlyMetrics,
  MonthlyReport,
  OptionalFee,
  ReportAuditLog,
  UserProfile,
  WorkSchedule,
} from '../types';
import {
  fetchReportAuditLogs,
  markReportExported,
  reopenFinalizedReport,
  saveMonthlyReportDraft,
} from '../lib/firestoreService';
import { formatFriendlyFirebaseError } from '../lib/firebase';
import { generateMonthlyReportPdf } from '../lib/pdfGenerator';
import {
  formatDateId,
  formatPercent,
  formatRupiah,
  formatRupiahDecimal,
} from '../utils/calculations';

interface MonthlyReportPageProps {
  uid: string;
  profile: UserProfile | null;
  metrics: MonthlyMetrics;
  activities: Activity[];
  optionalFees: OptionalFee[];
  schedules: WorkSchedule[];
  savedReport: MonthlyReport | null;
  onRefresh: () => Promise<void>;
}

export const MonthlyReportPage: React.FC<MonthlyReportPageProps> = ({
  uid,
  profile,
  metrics,
  activities,
  optionalFees,
  schedules,
  savedReport,
  onRefresh,
}) => {
  const periodLabel = `${MONTH_NAMES_ID[metrics.month - 1]} ${metrics.year}`;
  const isLocked =
    savedReport?.reportStatus === 'Finalized' || savedReport?.reportStatus === 'Exported';

  const [achievements, setAchievements] = useState('');
  const [obstacles, setObstacles] = useState('');
  const [unfinishedWork, setUnfinishedWork] = useState('');
  const [nextMonthPlan, setNextMonthPlan] = useState('');
  const [supervisorNotes, setSupervisorNotes] = useState('');

  const [auditLogs, setAuditLogs] = useState<ReportAuditLog[]>([]);

  // Finalization Checklist Modal
  const [finalizeOpen, setFinalizeOpen] = useState(false);
  const [checks, setChecks] = useState([false, false, false, false]);

  // Reopen Modal
  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState('');

  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    setAchievements(savedReport?.achievements || '');
    setObstacles(savedReport?.obstacles || '');
    setUnfinishedWork(savedReport?.unfinishedWork || '');
    setNextMonthPlan(savedReport?.nextMonthPlan || '');
    setSupervisorNotes(savedReport?.supervisorNotes || '');
  }, [savedReport, metrics.month, metrics.year]);

  useEffect(() => {
    if (!savedReport?.id) {
      setAuditLogs([]);
      return;
    }
    let mounted = true;
    fetchReportAuditLogs(uid, savedReport.id)
      .then((logs) => {
        if (mounted) {
          setAuditLogs(
            logs.sort((a, b) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0)),
          );
        }
      })
      .catch(() => {
        // non-fatal
      });
    return () => {
      mounted = false;
    };
  }, [uid, savedReport?.id, savedReport?.reportStatus]);

  const buildPayload = (status: MonthlyReport['reportStatus'], finalizedAt = '') => ({
    month: metrics.month,
    year: metrics.year,
    targetDesigns: metrics.targetDesigns,
    completedDesigns: metrics.completedCount,
    inProgressDesigns: metrics.inProgressCount,
    revisionDesigns: metrics.revisionCount,
    uncompletedDesigns: metrics.uncompletedCount,
    targetSalary: metrics.targetSalary,
    salaryPerDesign: metrics.exactRatePerDesign,
    regularSalary: metrics.regularSalary,
    optionalFeeTotal: metrics.approvedOptionalFee,
    paidOptionalFeeTotal: metrics.paidOptionalFee,
    totalIncome: metrics.totalIncome,
    achievementPercentage: metrics.achievementPercentage,
    designerName: profile?.fullName || metrics.effectiveSetting.designerName || 'Graphic Designer',
    position: profile?.position || 'Graphic Designer',
    department: profile?.department || 'Creative / Design',
    company: profile?.company || metrics.effectiveSetting.company || 'Belma Beauty',
    supervisorName: profile?.supervisorName || metrics.effectiveSetting.supervisorName || '',
    achievements,
    obstacles,
    unfinishedWork,
    nextMonthPlan,
    supervisorNotes,
    reportStatus: status,
    finalizedAt,
  });

  const handleSaveDraft = async (nextStatus: 'Draft' | 'Ready to Submit' = 'Draft') => {
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      await saveMonthlyReportDraft(uid, savedReport, buildPayload(nextStatus, ''));
      await onRefresh();
      setSuccess(
        nextStatus === 'Ready to Submit'
          ? 'Laporan ditandai Siap Diajukan (Ready to Submit).'
          : 'Draft laporan bulanan berhasil disimpan.',
      );
    } catch (err) {
      setError(formatFriendlyFirebaseError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleFinalizeConfirm = async () => {
    if (!checks.every(Boolean)) {
      setError('Mohon centang seluruh pemeriksaan sebelum memfinalisasi laporan.');
      return;
    }
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      await saveMonthlyReportDraft(
        uid,
        savedReport,
        buildPayload('Finalized', new Date().toISOString()),
      );
      setFinalizeOpen(false);
      setChecks([false, false, false, false]);
      await onRefresh();
      setSuccess(`Laporan ${periodLabel} berhasil difinalisasi dan sekarang terkunci dari perubahan langsung.`);
    } catch (err) {
      setError(formatFriendlyFirebaseError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleReopenConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!savedReport) return;
    if (reopenReason.trim().length < 5) {
      setError('Alasan membuka ulang laporan minimal 5 karakter.');
      return;
    }
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      await reopenFinalizedReport(uid, savedReport, reopenReason);
      setReopenOpen(false);
      setReopenReason('');
      await onRefresh();
      setSuccess('Laporan dibuka kembali sebagai Draft dan tercatat dalam riwayat audit.');
    } catch (err) {
      setError(formatFriendlyFirebaseError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleExportPdf = async () => {
    setError('');
    setSuccess('');
    setExporting(true);
    try {
      const filename = generateMonthlyReportPdf({
        profile,
        metrics,
        activities,
        optionalFees,
        schedules,
        savedReport,
        evaluationDraft: {
          achievements,
          obstacles,
          unfinishedWork,
          nextMonthPlan,
          supervisorNotes,
        },
      });
      if (savedReport && isLocked) {
        await markReportExported(uid, savedReport);
        await onRefresh();
      }
      setSuccess(`Dokumen PDF berhasil diunduh: ${filename}`);
    } catch (err) {
      setError(formatFriendlyFirebaseError(err));
    } finally {
      setExporting(false);
    }
  };

  const currentStatus = savedReport?.reportStatus || 'Draft';

  return (
    <div className="space-y-6">
      {/* Status & Actions Header */}
      <section className="belma-card p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-medium text-[#8C6D59]">Periode {periodLabel}</span>
            <span className="text-[#CBBCAE]">·</span>
            <span
              className={`font-semibold ${
                currentStatus === 'Finalized' || currentStatus === 'Exported'
                  ? 'text-[#1F6A4A]'
                  : currentStatus === 'Ready to Submit'
                    ? 'text-[#8F6510]'
                    : 'text-[#70645D]'
              }`}
            >
              Status: {currentStatus}
            </span>
            {savedReport?.reopenCount ? (
              <>
                <span className="text-[#CBBCAE]">·</span>
                <span className="text-[#A64F1B]">Dibuka ulang {savedReport.reopenCount}×</span>
              </>
            ) : null}
          </div>
          <h2 className="font-display text-2xl font-semibold text-[#2C2623]">
            Rekap Laporan Bulanan
          </h2>
          <p className="text-xs text-[#70645D]">
            {isLocked
              ? 'Laporan sudah dikunci. Gunakan tombol Export PDF untuk mengunduh atau Reopen jika ada koreksi resmi.'
              : 'Lengkapi evaluasi bulanan sebelum memfinalisasi dan mengunduh dokumen PDF A4.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {!isLocked && (
            <>
              <button
                onClick={() => handleSaveDraft('Draft')}
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#E6DDD3] bg-white text-xs font-medium text-[#2C2623] hover:bg-[#F7F2EC] cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                Simpan Draft
              </button>
              <button
                onClick={() => handleSaveDraft('Ready to Submit')}
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#F0D999] bg-[#FDF5DE] text-xs font-medium text-[#8F6510] hover:bg-[#F8EAC2] cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                Siap Diajukan
              </button>
              <button
                onClick={() => setFinalizeOpen(true)}
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#8C6D59] text-white text-xs font-medium hover:bg-[#685041] cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <Lock className="w-3.5 h-3.5" />
                Finalisasi
              </button>
            </>
          )}

          {isLocked && (
            <button
              onClick={() => setReopenOpen(true)}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#F3C8AC] bg-[#FDEEE4] text-xs font-medium text-[#A64F1B] hover:bg-[#FBE1CF] cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reopen
            </button>
          )}

          <button
            onClick={handleExportPdf}
            disabled={exporting}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#B97D7E] text-white text-xs font-semibold hover:bg-[#9B6163] cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            {exporting ? 'Menyiapkan PDF...' : 'Export PDF (A4)'}
          </button>
        </div>
      </section>

      {error && (
        <div className="p-3.5 rounded-xl bg-[#FCEAEA] border border-[#EBBFBF] text-xs text-[#992C2C]">
          {error}
        </div>
      )}
      {success && (
        <div className="p-3.5 rounded-xl bg-[#E9F5EE] border border-[#BFE0CD] text-xs text-[#1F6A4A] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* A. Identitas & B. Statistik */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 belma-card p-5 sm:p-6 space-y-3">
          <h3 className="font-display text-lg font-semibold text-[#2C2623] border-b border-[#EFE7DE] pb-2.5">
            A. Identitas Laporan
          </h3>
          <dl className="space-y-2 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-[#70645D]">Nama Designer</dt>
              <dd className="font-semibold text-[#2C2623] text-right">
                {savedReport?.designerName || profile?.fullName || '-'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#70645D]">Jabatan</dt>
              <dd className="font-medium text-[#2C2623] text-right">
                {savedReport?.position || profile?.position || 'Graphic Designer'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#70645D]">Departemen</dt>
              <dd className="font-medium text-[#2C2623] text-right">
                {savedReport?.department || profile?.department || 'Creative / Design'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#70645D]">Perusahaan</dt>
              <dd className="font-medium text-[#2C2623] text-right">
                {savedReport?.company || profile?.company || 'Belma Beauty'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#70645D]">Atasan Langsung</dt>
              <dd className="font-medium text-[#2C2623] text-right">
                {savedReport?.supervisorName || profile?.supervisorName || '-'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#70645D]">Periode</dt>
              <dd className="font-semibold text-[#9B6163] text-right">{periodLabel}</dd>
            </div>
          </dl>
        </div>

        <div className="lg:col-span-7 belma-card p-5 sm:p-6 space-y-3">
          <h3 className="font-display text-lg font-semibold text-[#2C2623] border-b border-[#EFE7DE] pb-2.5">
            B. Statistik & C. Produktivitas
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 tabular-nums">
            <div className="p-3 rounded-xl bg-[#FAF8F5]">
              <p className="text-[11px] text-[#70645D]">Target Desain</p>
              <p className="font-mono text-lg font-semibold text-[#2C2623]">{metrics.targetDesigns}</p>
            </div>
            <div className="p-3 rounded-xl bg-[#E9F5EE]">
              <p className="text-[11px] text-[#1F6A4A]">Desain Selesai</p>
              <p className="font-mono text-lg font-semibold text-[#1F6A4A]">{metrics.completedCount}</p>
            </div>
            <div className="p-3 rounded-xl bg-[#FAF8F5]">
              <p className="text-[11px] text-[#70645D]">Pencapaian</p>
              <p className="font-mono text-lg font-semibold text-[#9B6163]">
                {formatPercent(metrics.achievementPercentage, 1)}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#FDF5DE]">
              <p className="text-[11px] text-[#8F6510]">Dalam Proses</p>
              <p className="font-mono text-lg font-semibold text-[#8F6510]">{metrics.inProgressCount}</p>
            </div>
            <div className="p-3 rounded-xl bg-[#FDEEE4]">
              <p className="text-[11px] text-[#A64F1B]">Revisi</p>
              <p className="font-mono text-lg font-semibold text-[#A64F1B]">{metrics.revisionCount}</p>
            </div>
            <div className="p-3 rounded-xl bg-[#FCEAEA]">
              <p className="text-[11px] text-[#992C2C]">Tidak Dikerjakan</p>
              <p className="font-mono text-lg font-semibold text-[#992C2C]">{metrics.uncompletedCount}</p>
            </div>
          </div>
          <p className="text-xs text-[#70645D] pt-1 tabular-nums">
            Hari aktif: <strong className="text-[#2C2623]">{metrics.activeDays}</strong>
            <span className="mx-2 text-[#CBBCAE]">·</span>
            Hari libur: <strong className="text-[#255A96]">{metrics.holidayDays}</strong>
            <span className="mx-2 text-[#CBBCAE]">·</span>
            Hari tanpa aktivitas: <strong className="text-[#2C2623]">{metrics.noActivityWorkDays}</strong>
          </p>
        </div>
      </section>

      {/* D. Penghasilan */}
      <section className="belma-card p-5 sm:p-6 space-y-3">
        <h3 className="font-display text-lg font-semibold text-[#2C2623] border-b border-[#EFE7DE] pb-2.5">
          D. Ringkasan Penghasilan
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
          <div className="p-3.5 rounded-xl bg-[#FAF8F5]">
            <p className="text-[11px] text-[#70645D]">Gaji Target</p>
            <p className="font-mono text-base font-semibold text-[#2C2623] mt-0.5">
              {formatRupiah(metrics.targetSalary)}
            </p>
            <p className="text-[10px] text-[#8C7F76] mt-0.5">
              Fee/desain: {formatRupiahDecimal(metrics.exactRatePerDesign, 2)}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#FAF8F5]">
            <p className="text-[11px] text-[#70645D]">Gaji Reguler</p>
            <p className="font-mono text-base font-semibold text-[#2C2623] mt-0.5">
              {formatRupiah(metrics.regularSalary)}
            </p>
            <p className="text-[10px] text-[#8C7F76] mt-0.5">
              {Math.min(metrics.completedCount, metrics.targetDesigns)} desain selesai
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#FAF8F5]">
            <p className="text-[11px] text-[#70645D]">Optional Fee (Disetujui/Dibayar)</p>
            <p className="font-mono text-base font-semibold text-[#8C6D59] mt-0.5">
              {formatRupiah(metrics.totalOptionalFeeCounted)}
            </p>
            <p className="text-[10px] text-[#8C7F76] mt-0.5">
              Disetujui {formatRupiah(metrics.approvedOptionalFee)} · Dibayar {formatRupiah(metrics.paidOptionalFee)}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F4E7E7]">
            <p className="text-[11px] font-medium text-[#685041]">Total Penghasilan</p>
            <p className="font-mono text-lg font-semibold text-[#9B6163] mt-0.5">
              {formatRupiah(metrics.totalIncome)}
            </p>
          </div>
        </div>
      </section>

      {/* E. Evaluasi Bulanan */}
      <section className="belma-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[#EFE7DE] pb-3">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#2C2623]">
              E. Evaluasi Bulanan
            </h3>
            <p className="text-xs text-[#70645D] mt-0.5">
              Catatan evaluasi tersimpan sebagai arsip laporan di sistem (tanda tangan dicetak pada Halaman 5 dokumen PDF).
            </p>
          </div>
          {isLocked && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F6A4A]">
              <Lock className="w-3.5 h-3.5" />
              Terkunci
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#2C2623] mb-1.5">
              Pencapaian Bulan Ini
            </label>
            <textarea
              rows={3}
              disabled={isLocked}
              maxLength={2000}
              value={achievements}
              onChange={(e) => setAchievements(e.target.value)}
              placeholder="Ringkasan keberhasilan campaign, kecepatan pengerjaan, dan desain utama."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DDD3] bg-white disabled:bg-[#F7F2EC] disabled:text-[#5A4F48] text-sm focus:border-[#B97D7E] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2C2623] mb-1.5">
              Kendala & Tantangan
            </label>
            <textarea
              rows={3}
              disabled={isLocked}
              maxLength={2000}
              value={obstacles}
              onChange={(e) => setObstacles(e.target.value)}
              placeholder="Hambatan brief, keterlambatan materi foto, atau revisi berulang."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DDD3] bg-white disabled:bg-[#F7F2EC] disabled:text-[#5A4F48] text-sm focus:border-[#B97D7E] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2C2623] mb-1.5">
              Pekerjaan Belum Selesai
            </label>
            <textarea
              rows={3}
              disabled={isLocked}
              maxLength={2000}
              value={unfinishedWork}
              onChange={(e) => setUnfinishedWork(e.target.value)}
              placeholder="Daftar singkat project carry-over ke bulan berikutnya."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DDD3] bg-white disabled:bg-[#F7F2EC] disabled:text-[#5A4F48] text-sm focus:border-[#B97D7E] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2C2623] mb-1.5">
              Rencana Bulan Berikutnya
            </label>
            <textarea
              rows={3}
              disabled={isLocked}
              maxLength={2000}
              value={nextMonthPlan}
              onChange={(e) => setNextMonthPlan(e.target.value)}
              placeholder="Target perbaikan alur kerja dan prioritas desain bulan depan."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DDD3] bg-white disabled:bg-[#F7F2EC] disabled:text-[#5A4F48] text-sm focus:border-[#B97D7E] focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-[#2C2623] mb-1.5">
              Catatan Atasan (Opsional)
            </label>
            <textarea
              rows={2}
              disabled={isLocked}
              maxLength={1000}
              value={supervisorNotes}
              onChange={(e) => setSupervisorNotes(e.target.value)}
              placeholder="Tulis feedback nyata dari atasan setelah review (kosongkan jika belum direview)."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DDD3] bg-white disabled:bg-[#F7F2EC] disabled:text-[#5A4F48] text-sm focus:border-[#B97D7E] focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Audit Log */}
      {auditLogs.length > 0 && (
        <section className="belma-card p-5 sm:p-6 space-y-3">
          <h3 className="font-display text-base font-semibold text-[#2C2623]">
            Riwayat Finalisasi, Ekspor & Reopen
          </h3>
          <div className="divide-y divide-[#EFE7DE] text-xs">
            {auditLogs.map((log) => (
              <div key={log.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <div>
                  <span className="font-semibold text-[#2C2623]">{log.action}</span>
                  <span className="mx-2 text-[#CBBCAE]">·</span>
                  <span className="text-[#70645D]">{log.reason}</span>
                </div>
                <span className="text-[#8C7F76] tabular-nums shrink-0">
                  {log.timestamp
                    ? formatDateId(new Date(log.timestamp.seconds * 1000).toISOString().slice(0, 10))
                    : '-'}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Pre-finalization Checklist Modal */}
      {finalizeOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2C2623]/40 backdrop-blur-[2px]"
          onClick={() => setFinalizeOpen(false)}
        >
          <div
            className="bg-white rounded-2xl border border-[#EAE2D8] shadow-xl max-w-md w-full p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-full bg-[#E9F5EE] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5 text-[#1F6A4A]" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-semibold text-[#2C2623]">
                    Pemeriksaan Finalisasi
                  </h3>
                  <p className="text-xs text-[#70645D]">Periode {periodLabel}</p>
                </div>
              </div>
              <button
                onClick={() => setFinalizeOpen(false)}
                className="p-1.5 rounded-lg text-[#70645D] hover:bg-[#F7F2EC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              {[
                'Apakah seluruh aktivitas harian sudah dicatat?',
                'Apakah status setiap project sudah benar?',
                'Apakah pencatatan Optional Fee sudah benar?',
                'Apakah evaluasi bulanan sudah diisi lengkap?',
              ].map((label, idx) => (
                <label
                  key={label}
                  className="flex items-start gap-3 p-3 rounded-xl bg-[#FAF8F5] border border-[#EAE2D8] text-xs text-[#2C2623] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={checks[idx]}
                    onChange={(e) => {
                      const next = [...checks];
                      next[idx] = e.target.checked;
                      setChecks(next);
                    }}
                    className="mt-0.5 accent-[#B97D7E] w-4 h-4 shrink-0"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            <div className="flex justify-end gap-3">
              <button
                onClick={() => setFinalizeOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-[#E6DDD3] text-sm font-medium text-[#70645D] hover:bg-[#F7F2EC] cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={handleFinalizeConfirm}
                disabled={busy || !checks.every(Boolean)}
                className="px-5 py-2.5 rounded-xl bg-[#1F6A4A] text-white text-sm font-medium hover:bg-[#175138] cursor-pointer disabled:opacity-50"
              >
                {busy ? 'Memfinalisasi...' : 'Kunci & Finalisasi'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reopen Modal */}
      {reopenOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2C2623]/40 backdrop-blur-[2px]"
          onClick={() => setReopenOpen(false)}
        >
          <form
            onSubmit={handleReopenConfirm}
            className="bg-white rounded-2xl border border-[#EAE2D8] shadow-xl max-w-md w-full p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-display text-lg font-semibold text-[#2C2623]">
                Buka Ulang Laporan (Reopen)
              </h3>
              <button
                type="button"
                onClick={() => setReopenOpen(false)}
                className="p-1.5 rounded-lg text-[#70645D] hover:bg-[#F7F2EC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#70645D] leading-relaxed">
              Laporan yang sudah difinalisasi tidak dapat diubah langsung. Tuliskan alasan koreksi agar tercatat permanen dalam riwayat audit.
            </p>
            <textarea
              required
              minLength={5}
              maxLength={500}
              rows={3}
              value={reopenReason}
              onChange={(e) => setReopenReason(e.target.value)}
              placeholder="Contoh: Koreksi status revisi pada project Banner Promo tanggal 24."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
            />
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setReopenOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-[#E6DDD3] text-sm font-medium text-[#70645D] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2.5 rounded-xl bg-[#A64F1B] text-white text-sm font-medium hover:bg-[#863E14] cursor-pointer disabled:opacity-60"
              >
                {busy ? 'Memproses...' : 'Buka Ulang Laporan'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
