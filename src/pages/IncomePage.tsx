import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Info,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  MONTH_NAMES_ID,
  MonthlyMetrics,
  OPTIONAL_FEE_STATUSES,
  OptionalFee,
  OptionalFeeStatus,
} from '../types';
import { deleteOptionalFee, saveOptionalFee } from '../lib/firestoreService';
import { formatFriendlyFirebaseError } from '../lib/firebase';
import {
  calculateRegularSalary,
  formatDateId,
  formatPercent,
  formatRupiah,
  formatRupiahDecimal,
  getMonthPrefix,
  getTodayDateStr,
} from '../utils/calculations';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface IncomePageProps {
  uid: string;
  metrics: MonthlyMetrics;
  optionalFees: OptionalFee[];
  defaultSupervisorName: string;
  onRefresh: () => Promise<void>;
}

const FEE_STATUS_STYLE: Record<OptionalFeeStatus, string> = {
  Draft: 'text-[#70645D]',
  'Menunggu Persetujuan': 'text-[#8F6510]',
  Disetujui: 'text-[#1F6A4A]',
  Ditolak: 'text-[#992C2C]',
  'Sudah Dibayarkan': 'text-[#255A96]',
};

export const IncomePage: React.FC<IncomePageProps> = ({
  uid,
  metrics,
  optionalFees,
  defaultSupervisorName,
  onRefresh,
}) => {
  const prefix = getMonthPrefix(metrics.year, metrics.month);
  const periodLabel = `${MONTH_NAMES_ID[metrics.month - 1]} ${metrics.year}`;
  const defaultDate = getTodayDateStr().startsWith(prefix) ? getTodayDateStr() : `${prefix}-01`;

  const monthFees = useMemo(
    () =>
      optionalFees
        .filter((f) => f.workDate.startsWith(prefix))
        .sort((a, b) => b.workDate.localeCompare(a.workDate)),
    [optionalFees, prefix],
  );

  // Form Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<OptionalFee | null>(null);
  const [workName, setWorkName] = useState('');
  const [workDate, setWorkDate] = useState(defaultDate);
  const [description, setDescription] = useState('');
  const [feeAmount, setFeeAmount] = useState<number>(0);
  const [quantity, setQuantity] = useState<number>(1);
  const [approvalStatus, setApprovalStatus] = useState<OptionalFeeStatus>('Draft');
  const [supervisorName, setSupervisorName] = useState(defaultSupervisorName);
  const [approvalNotes, setApprovalNotes] = useState('');
  const [approvedAt, setApprovedAt] = useState('');
  const [paidAt, setPaidAt] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<OptionalFee | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setWorkName('');
    setWorkDate(defaultDate);
    setDescription('');
    setFeeAmount(0);
    setQuantity(1);
    setApprovalStatus('Draft');
    setSupervisorName(defaultSupervisorName);
    setApprovalNotes('');
    setApprovedAt('');
    setPaidAt('');
    setError('');
    setModalOpen(true);
  };

  const openEdit = (f: OptionalFee) => {
    setEditing(f);
    setWorkName(f.workName);
    setWorkDate(f.workDate);
    setDescription(f.description);
    setFeeAmount(f.feeAmount);
    setQuantity(f.quantity);
    setApprovalStatus(f.approvalStatus);
    setSupervisorName(f.supervisorName || defaultSupervisorName);
    setApprovalNotes(f.approvalNotes);
    setApprovedAt(f.approvedAt);
    setPaidAt(f.paidAt);
    setError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!workName.trim()) {
      setError('Nama pekerjaan Optional Fee wajib diisi.');
      return;
    }

    if (
      (approvalStatus === 'Disetujui' || approvalStatus === 'Sudah Dibayarkan') &&
      !supervisorName.trim()
    ) {
      setError('Cantumkan nama atasan yang memberikan persetujuan nyata sebelum memilih status Disetujui / Sudah Dibayarkan.');
      return;
    }

    setSaving(true);
    try {
      await saveOptionalFee(uid, {
        id: editing?.id,
        workName,
        workDate,
        description,
        feeAmount: Number(feeAmount),
        quantity: Number(quantity),
        approvalStatus,
        supervisorName,
        approvalNotes,
        approvedAt:
          approvalStatus === 'Disetujui' || approvalStatus === 'Sudah Dibayarkan'
            ? approvedAt || workDate
            : '',
        paidAt: approvalStatus === 'Sudah Dibayarkan' ? paidAt || getTodayDateStr() : '',
      });
      setModalOpen(false);
      await onRefresh();
      setSuccess(editing ? 'Data Optional Fee diperbarui.' : 'Optional Fee berhasil ditambahkan.');
    } catch (err) {
      setError(formatFriendlyFirebaseError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      await deleteOptionalFee(deleteTarget.id);
      setDeleteTarget(null);
      await onRefresh();
      setSuccess('Data Optional Fee dihapus.');
    } catch (err) {
      setError(formatFriendlyFirebaseError(err));
    } finally {
      setDeleting(false);
    }
  };

  const previewTotal = Math.max(0, Math.round(feeAmount)) * Math.max(1, Math.round(quantity));

  // Reference verification examples computed dynamically using the exact formula
  const referenceCounts = [
    metrics.targetDesigns,
    Math.min(40, metrics.targetDesigns),
    Math.min(30, metrics.targetDesigns),
    Math.min(20, metrics.targetDesigns),
  ];

  return (
    <div className="space-y-6">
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

      {/* Top Total Income Summary */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="belma-card p-5">
          <p className="text-xs text-[#70645D]">Gaji Reguler ({periodLabel})</p>
          <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#2C2623] mt-1.5 tabular-nums">
            {formatRupiah(metrics.regularSalary)}
          </p>
          <p className="text-xs text-[#8C7F76] mt-1.5 tabular-nums">
            Basis {Math.min(metrics.completedCount, metrics.targetDesigns)} dari {metrics.targetDesigns} desain selesai
          </p>
        </div>

        <div className="belma-card p-5">
          <p className="text-xs text-[#70645D]">Optional Fee (Disetujui)</p>
          <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#8C6D59] mt-1.5 tabular-nums">
            {formatRupiah(metrics.totalOptionalFeeCounted)}
          </p>
          <p className="text-xs text-[#8C7F76] mt-1.5 tabular-nums">
            Sudah dibayar (terpisah): {formatRupiah(metrics.paidOptionalFee)}
          </p>
        </div>

        <div className="bg-[#F7F2EC] border border-[#E6DDD3] rounded-2xl p-5">
          <p className="text-xs font-medium text-[#685041]">Total Penghasilan Bulan Ini</p>
          <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#9B6163] mt-1.5 tabular-nums">
            {formatRupiah(metrics.totalIncome)}
          </p>
          <p className="text-xs text-[#685041]/80 mt-1.5">
            Gaji Reguler + Optional Fee Disetujui
          </p>
        </div>
      </section>

      {/* Proportional Regular Salary Breakdown */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 belma-card p-5 sm:p-6 space-y-4">
          <div className="border-b border-[#EFE7DE] pb-3.5">
            <h2 className="font-display text-lg font-semibold text-[#2C2623]">
              Rincian Perhitungan Gaji Reguler
            </h2>
            <p className="text-xs text-[#70645D] mt-0.5">
              Menggunakan rumus presisi penuh: Desain Selesai × ({formatRupiah(metrics.targetSalary)} ÷ {metrics.targetDesigns}), dibulatkan ke rupiah terdekat di hasil akhir.
            </p>
          </div>

          <div className="divide-y divide-[#EFE7DE] text-sm tabular-nums">
            <div className="py-2.5 flex justify-between gap-4">
              <span className="text-[#70645D]">Target Desain Bulanan</span>
              <span className="font-mono font-medium text-[#2C2623]">{metrics.targetDesigns} desain</span>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <span className="text-[#70645D]">Realisasi Desain Selesai</span>
              <span className="font-mono font-semibold text-[#1F6A4A]">{metrics.completedCount} desain</span>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <span className="text-[#70645D]">Kekurangan Desain</span>
              <span className="font-mono font-medium text-[#A64F1B]">{metrics.shortfallCount} desain</span>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <span className="text-[#70645D]">Persentase Pencapaian</span>
              <span className="font-mono font-semibold text-[#9B6163]">
                {formatPercent(metrics.achievementPercentage, 2)}
              </span>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <span className="text-[#70645D]">Gaji Target Bulanan</span>
              <span className="font-mono font-medium text-[#2C2623]">{formatRupiah(metrics.targetSalary)}</span>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <span className="text-[#70645D]">Fee Dasar per Desain</span>
              <span className="font-mono font-medium text-[#2C2623]">
                {formatRupiahDecimal(metrics.exactRatePerDesign, 2)}
              </span>
            </div>
            <div className="pt-3 flex justify-between gap-4">
              <span className="font-semibold text-[#2C2623]">Estimasi Gaji Reguler</span>
              <span className="font-mono text-lg font-semibold text-[#2C2623]">
                {formatRupiah(metrics.regularSalary)}
              </span>
            </div>
          </div>

          {metrics.completedCount > metrics.targetDesigns && (
            <div className="p-3 rounded-xl bg-[#FDF5DE] border border-[#F0D999] text-xs text-[#8F6510]">
              Desain selesai melebihi target reguler ({metrics.targetDesigns}). Gaji reguler tetap dibatasi maksimal {formatRupiah(metrics.targetSalary)}. Desain tambahan di luar target dicatat pada modul Optional Fee jika disepakati berbayar tambahan.
            </div>
          )}
        </div>

        {/* Formula Verification Table */}
        <div className="lg:col-span-5 belma-card p-5 sm:p-6 space-y-4">
          <div className="border-b border-[#EFE7DE] pb-3.5">
            <h3 className="font-display text-lg font-semibold text-[#2C2623]">
              Simulasi Skala Proporsional
            </h3>
            <p className="text-xs text-[#70645D] mt-0.5">
              Verifikasi akurasi perhitungan tanpa selisih pembulatan per item.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs tabular-nums">
              <thead>
                <tr className="border-b border-[#EFE7DE] text-[#70645D]">
                  <th className="py-2 text-left font-medium">Desain Selesai</th>
                  <th className="py-2 text-center font-medium">Persen</th>
                  <th className="py-2 text-right font-medium">Gaji Reguler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7DE]">
                {referenceCounts.map((count) => {
                  const res = calculateRegularSalary(count, metrics.targetDesigns, metrics.targetSalary);
                  const pct = (count / metrics.targetDesigns) * 100;
                  return (
                    <tr key={count}>
                      <td className="py-2.5 font-medium text-[#2C2623]">{count} desain</td>
                      <td className="py-2.5 text-center font-mono text-[#70645D]">
                        {formatPercent(pct, 1)}
                      </td>
                      <td className="py-2.5 text-right font-mono font-semibold text-[#2C2623]">
                        {formatRupiah(res.regularSalary)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* OPTIONAL FEE MODULE */}
      <section className="belma-card overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-[#EFE7DE] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#2C2623]">
              Optional Fee — Pekerjaan di Luar Jobdesk
            </h2>
            <p className="text-xs text-[#70645D] mt-0.5">
              Dicatat terpisah dari gaji reguler. Hanya status <strong>Disetujui</strong> yang ditambahkan ke total gaji bulanan. Status <strong>Sudah Dibayarkan</strong> tidak ditambahkan dan tidak dikurangi dari total gaji bulanan.
            </p>
          </div>
          <button
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#B97D7E] text-white text-sm font-medium hover:bg-[#9B6163] transition-colors shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tambah Optional Fee
          </button>
        </div>

        <div className="mx-5 sm:mx-6 mt-4 p-3 rounded-xl bg-[#FAF8F5] border border-[#EAE2D8] flex items-start gap-2.5 text-xs text-[#70645D]">
          <Info className="w-4 h-4 text-[#8C6D59] shrink-0 mt-0.5" />
          <span>
            Perubahan status ke &ldquo;Disetujui&rdquo; atau &ldquo;Sudah Dibayarkan&rdquo; merupakan pencatatan dari konfirmasi nyata atasan Anda, bukan persetujuan otomatis sistem.
          </span>
        </div>

        {monthFees.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-[#2C2623]">
              Belum ada Optional Fee pada {periodLabel}
            </p>
            <p className="text-xs text-[#70645D] mt-1">
              Tambahkan pekerjaan khusus di luar target reguler seperti logo khusus, branding tambahan, atau campaign khusus.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto mt-4">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-y border-[#EFE7DE] bg-[#FAF8F5] text-xs font-medium text-[#70645D]">
                  <th className="py-3 px-5">Pekerjaan</th>
                  <th className="py-3 px-4 whitespace-nowrap">Tanggal</th>
                  <th className="py-3 px-4 text-right">Fee × Qty</th>
                  <th className="py-3 px-4 text-right">Total Fee</th>
                  <th className="py-3 px-4">Status Persetujuan</th>
                  <th className="py-3 px-4">Atasan & Catatan</th>
                  <th className="py-3 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7DE] text-sm">
                {monthFees.map((f) => {
                  const counts = f.approvalStatus === 'Disetujui';
                  return (
                    <tr key={f.id} className="hover:bg-[#FAF8F5] align-top">
                      <td className="py-3.5 px-5 min-w-[200px]">
                        <p className="font-semibold text-[#2C2623]">{f.workName}</p>
                        {f.description && (
                          <p className="text-xs text-[#70645D] mt-0.5">{f.description}</p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#70645D] whitespace-nowrap tabular-nums">
                        {formatDateId(f.workDate)}
                      </td>
                      <td className="py-3.5 px-4 text-right text-xs font-mono text-[#70645D] whitespace-nowrap tabular-nums">
                        {formatRupiah(f.feeAmount)} × {f.quantity}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold whitespace-nowrap tabular-nums">
                        <span className={counts ? 'text-[#2C2623]' : 'text-[#A4978E]'}>
                          {formatRupiah(f.totalFee)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`text-xs font-semibold ${FEE_STATUS_STYLE[f.approvalStatus]}`}>
                          {f.approvalStatus}
                        </span>
                        {!counts && (
                          <p className="text-[10px] text-[#8C7F76]">
                            {f.approvalStatus === 'Sudah Dibayarkan'
                              ? 'Tidak masuk total gaji bulanan'
                              : 'Belum dihitung total'}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#70645D] min-w-[160px]">
                        <p className="font-medium text-[#2C2623]">{f.supervisorName || '-'}</p>
                        {f.approvalNotes && <p className="mt-0.5">{f.approvalNotes}</p>}
                        {f.approvedAt && (
                          <p className="text-[10px] text-[#1F6A4A] mt-0.5">
                            Disetujui: {formatDateId(f.approvedAt)}
                          </p>
                        )}
                        {f.paidAt && (
                          <p className="text-[10px] text-[#255A96] mt-0.5">
                            Dibayar: {formatDateId(f.paidAt)}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => openEdit(f)}
                            title="Edit Optional Fee"
                            className="p-2 rounded-lg text-[#70645D] hover:bg-[#EFE7DE] hover:text-[#9B6163] cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDeleteTarget(f)}
                            title="Hapus Optional Fee"
                            className="p-2 rounded-lg text-[#70645D] hover:bg-[#FCEAEA] hover:text-[#992C2C] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Create / Edit Optional Fee Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2C2623]/40 backdrop-blur-[2px]"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSave}
            className="bg-white rounded-2xl border border-[#EAE2D8] shadow-xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EFE7DE] pb-3">
              <h3 className="font-display text-xl font-semibold text-[#2C2623]">
                {editing ? 'Edit Optional Fee' : 'Tambah Optional Fee'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-[#70645D] hover:bg-[#F7F2EC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-[#FCEAEA] border border-[#EBBFBF] text-xs text-[#992C2C]">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#2C2623] mb-1">
                  Nama Pekerjaan
                </label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={workName}
                  onChange={(e) => setWorkName(e.target.value)}
                  placeholder="Contoh: Desain Logo Sub-Brand"
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2C2623] mb-1">
                  Tanggal Pekerjaan
                </label>
                <input
                  type="date"
                  required
                  value={workDate}
                  onChange={(e) => setWorkDate(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2C2623] mb-1">
                  Status Persetujuan
                </label>
                <select
                  value={approvalStatus}
                  onChange={(e) => setApprovalStatus(e.target.value as OptionalFeeStatus)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
                >
                  {OPTIONAL_FEE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2C2623] mb-1">
                  Nominal Fee Satuan (Rp)
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={feeAmount}
                  onChange={(e) => setFeeAmount(Number(e.target.value))}
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#E6DDD3] text-sm font-mono tabular-nums focus:border-[#B97D7E] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2C2623] mb-1">
                  Jumlah Pekerjaan (Qty)
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={1000}
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#E6DDD3] text-sm font-mono tabular-nums focus:border-[#B97D7E] focus:outline-none"
                />
              </div>
            </div>

            <div className="belma-surface p-3 flex items-center justify-between">
              <span className="text-xs font-medium text-[#685041]">Total Fee Otomatis</span>
              <span className="font-mono text-base font-semibold text-[#9B6163] tabular-nums">
                {formatRupiah(previewTotal)}
              </span>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2C2623] mb-1">
                Deskripsi Pekerjaan
              </label>
              <textarea
                rows={2}
                maxLength={1000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#2C2623] mb-1">
                  Nama Atasan
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={supervisorName}
                  onChange={(e) => setSupervisorName(e.target.value)}
                  placeholder="Nama atasan pemberi persetujuan"
                  className="w-full min-h-[40px] px-3.5 rounded-xl border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#2C2623] mb-1">
                  Catatan Persetujuan
                </label>
                <input
                  type="text"
                  maxLength={500}
                  value={approvalNotes}
                  onChange={(e) => setApprovalNotes(e.target.value)}
                  placeholder="Bukti chat/meeting persetujuan"
                  className="w-full min-h-[40px] px-3.5 rounded-xl border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
                />
              </div>
            </div>

            {(approvalStatus === 'Disetujui' || approvalStatus === 'Sudah Dibayarkan') && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#1F6A4A] mb-1">
                    Tanggal Disetujui
                  </label>
                  <input
                    type="date"
                    value={approvedAt || workDate}
                    onChange={(e) => setApprovedAt(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#BFE0CD] bg-[#E9F5EE]/40 text-sm focus:outline-none"
                  />
                </div>
                {approvalStatus === 'Sudah Dibayarkan' && (
                  <div>
                    <label className="block text-xs font-medium text-[#255A96] mb-1">
                      Tanggal Dibayarkan
                    </label>
                    <input
                      type="date"
                      value={paidAt || getTodayDateStr()}
                      onChange={(e) => setPaidAt(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[#BDD4F0] bg-[#E8F1FB]/40 text-sm focus:outline-none"
                    />
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-[#E6DDD3] text-sm font-medium text-[#70645D] hover:bg-[#F7F2EC] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-xl bg-[#B97D7E] text-white text-sm font-medium hover:bg-[#9B6163] cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Menyimpan...' : 'Simpan Optional Fee'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="Hapus Optional Fee?"
        description={`Data "${deleteTarget?.workName || ''}" senilai ${formatRupiah(deleteTarget?.totalFee || 0)} akan dihapus secara permanen.`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
