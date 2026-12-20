import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  History,
  PlusCircle,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  Activity,
  DESIGN_CATEGORIES,
  DesignCategory,
  MONTH_NAMES_ID,
  PROJECT_STATUSES,
  Project,
  ProjectStatus,
  ProjectStatusHistory,
} from '../types';
import {
  deleteDailyActivity,
  saveDailyActivity,
  updateDailyActivity,
} from '../lib/firestoreService';
import { formatFriendlyFirebaseError } from '../lib/firebase';
import {
  formatDateId,
  getMonthPrefix,
  getStatusColorClasses,
  getTodayDateStr,
} from '../utils/calculations';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface ActivityInputPageProps {
  uid: string;
  month: number;
  year: number;
  initialDate?: string;
  projects: Project[];
  activities: Activity[];
  statusHistory: ProjectStatusHistory[];
  onRefresh: () => Promise<void>;
}

export const ActivityInputPage: React.FC<ActivityInputPageProps> = ({
  uid,
  month,
  year,
  initialDate,
  projects,
  activities,
  statusHistory,
  onRefresh,
}) => {
  const defaultDate = useMemo(() => {
    if (initialDate) return initialDate;
    const today = getTodayDateStr();
    const prefix = getMonthPrefix(year, month);
    return today.startsWith(prefix) ? today : `${prefix}-01`;
  }, [initialDate, month, year]);

  const [entryMode, setEntryMode] = useState<'new' | 'existing'>('new');
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);

  const [date, setDate] = useState(defaultDate);
  const [projectName, setProjectName] = useState('');
  const [category, setCategory] = useState<DesignCategory>('Social Media Feed');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<ProjectStatus>('Selesai');
  const [notes, setNotes] = useState('');
  const [incompleteReason, setIncompleteReason] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // List filters
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [filterDate, setFilterDate] = useState('');

  // Delete & history dialogs
  const [deleteTarget, setDeleteTarget] = useState<Activity | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [historyProjectId, setHistoryProjectId] = useState<string | null>(null);

  const prefix = getMonthPrefix(year, month);

  const resetForm = (preserveDate = true) => {
    setEditingActivity(null);
    setEntryMode('new');
    setSelectedProjectId('');
    setProjectName('');
    setCategory('Social Media Feed');
    setDescription('');
    setStatus('Selesai');
    setNotes('');
    setIncompleteReason('');
    if (!preserveDate) setDate(defaultDate);
  };

  const handleSelectExistingProject = (prjId: string) => {
    setSelectedProjectId(prjId);
    const prj = projects.find((p) => p.id === prjId);
    if (prj) {
      setProjectName(prj.projectName);
      setCategory(prj.category);
      setStatus(prj.currentStatus === 'Selesai' ? 'Revisi' : prj.currentStatus);
    }
  };

  const handleEdit = (act: Activity) => {
    setError('');
    setSuccess('');
    setEditingActivity(act);
    setEntryMode('existing');
    setSelectedProjectId(act.projectId);
    setDate(act.date);
    setProjectName(act.projectName);
    setCategory(act.category);
    setDescription(act.description);
    setStatus(act.status);
    setNotes(act.notes);
    setIncompleteReason(act.incompleteReason);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!projectName.trim()) {
      setError('Nama project wajib diisi.');
      return;
    }
    if (entryMode === 'existing' && !selectedProjectId && !editingActivity) {
      setError('Pilih project yang sudah ada atau ubah mode ke Project Baru.');
      return;
    }

    setSaving(true);
    try {
      if (editingActivity) {
        const linked = projects.find((p) => p.id === editingActivity.projectId);
        await updateDailyActivity(uid, editingActivity, linked, {
          projectName,
          date,
          category,
          description,
          status,
          notes,
          incompleteReason: status === 'Selesai' ? '' : incompleteReason,
        });
        setSuccess('Aktivitas harian berhasil diperbarui.');
      } else {
        const existingProject =
          entryMode === 'existing'
            ? projects.find((p) => p.id === selectedProjectId) ?? null
            : null;
        await saveDailyActivity(uid, {
          existingProject,
          projectName,
          date,
          category,
          description,
          status,
          notes,
          incompleteReason: status === 'Selesai' ? '' : incompleteReason,
        });
        setSuccess(
          existingProject
            ? `Update aktivitas untuk project "${projectName}" berhasil dicatat tanpa menduplikasi jumlah desain.`
            : `Project dan aktivitas "${projectName}" berhasil disimpan ke Firestore.`,
        );
      }
      resetForm(true);
      await onRefresh();
    } catch (err) {
      setError(formatFriendlyFirebaseError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      await deleteDailyActivity(deleteTarget.id);
      if (editingActivity?.id === deleteTarget.id) resetForm();
      setDeleteTarget(null);
      await onRefresh();
      setSuccess('Catatan aktivitas berhasil dihapus.');
    } catch (err) {
      setError(formatFriendlyFirebaseError(err));
    } finally {
      setDeleting(false);
    }
  };

  const filteredActivities = useMemo(() => {
    return activities
      .filter((a) => {
        if (filterDate) {
          if (a.date !== filterDate) return false;
        } else if (!a.date.startsWith(prefix)) {
          return false;
        }
        if (filterCategory !== 'ALL' && a.category !== filterCategory) return false;
        if (filterStatus !== 'ALL' && a.status !== filterStatus) return false;
        if (searchTerm.trim()) {
          const q = searchTerm.toLowerCase();
          return (
            a.projectName.toLowerCase().includes(q) ||
            a.description.toLowerCase().includes(q) ||
            a.category.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [activities, prefix, filterDate, filterCategory, filterStatus, searchTerm]);

  const modalHistory = useMemo(() => {
    if (!historyProjectId) return [];
    return statusHistory
      .filter((h) => h.projectId === historyProjectId)
      .sort((a, b) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0));
  }, [historyProjectId, statusHistory]);

  const modalProject = projects.find((p) => p.id === historyProjectId);

  return (
    <div className="space-y-6">
      {/* Input Form Card */}
      <form onSubmit={handleSubmit} className="belma-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EFE7DE] pb-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#2C2623]">
              {editingActivity ? 'Edit Aktivitas Harian' : 'Catat Pekerjaan Desain'}
            </h2>
            <p className="text-xs text-[#70645D] mt-0.5">
              Satu tanggal dapat memiliki beberapa pekerjaan. Untuk revisi project lama, pilih mode Project Terdaftar agar tidak terhitung ganda.
            </p>
          </div>
          {editingActivity && (
            <button
              type="button"
              onClick={() => resetForm(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E6DDD3] text-xs font-medium text-[#70645D] hover:bg-[#F7F2EC] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Batal Edit
            </button>
          )}
        </div>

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

        {/* Mode switch when adding new activity */}
        {!editingActivity && (
          <div className="inline-flex items-center p-1 bg-[#F3EAE1] rounded-xl gap-1">
            <button
              type="button"
              onClick={() => {
                setEntryMode('new');
                setSelectedProjectId('');
                setProjectName('');
              }}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                entryMode === 'new'
                  ? 'bg-white text-[#2C2623] shadow-sm'
                  : 'text-[#70645D] hover:text-[#2C2623]'
              }`}
            >
              Project Baru
            </button>
            <button
              type="button"
              onClick={() => setEntryMode('existing')}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                entryMode === 'existing'
                  ? 'bg-white text-[#2C2623] shadow-sm'
                  : 'text-[#70645D] hover:text-[#2C2623]'
              }`}
            >
              Lanjutkan / Revisi Project ({projects.length})
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#2C2623] mb-1.5">
              Tanggal Pekerjaan
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
            />
          </div>

          {entryMode === 'existing' && !editingActivity && (
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#2C2623] mb-1.5">
                Pilih Project Terdaftar
              </label>
              <select
                required
                value={selectedProjectId}
                onChange={(e) => handleSelectExistingProject(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
              >
                <option value="">-- Pilih project yang dilanjutkan --</option>
                {projects
                  .slice()
                  .sort((a, b) => b.dateCreated.localeCompare(a.dateCreated))
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.projectName} ({p.category} · {p.currentStatus})
                    </option>
                  ))}
              </select>
            </div>
          )}

          <div className={entryMode === 'existing' && !editingActivity ? 'sm:col-span-2' : ''}>
            <label className="block text-xs font-medium text-[#2C2623] mb-1.5">
              Nama Project
            </label>
            <input
              type="text"
              required
              maxLength={160}
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="Contoh: Feed Promo Serum Glow"
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2C2623] mb-1.5">
              Kategori Desain
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as DesignCategory)}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
            >
              {DESIGN_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2C2623] mb-1.5">
              Status Pekerjaan
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ProjectStatus)}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
            >
              {PROJECT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#2C2623] mb-1.5">
              Deskripsi Pekerjaan
            </label>
            <textarea
              rows={2}
              maxLength={1000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Rincian konsep, ukuran, atau aktivitas yang dikerjakan hari ini"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none resize-y"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2C2623] mb-1.5">
              Catatan Tambahan
            </label>
            <textarea
              rows={2}
              maxLength={1000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Arahan singkat atau catatan revisi"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none resize-y"
            />
          </div>

          {status !== 'Selesai' && (
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-xs font-medium text-[#A64F1B] mb-1.5">
                Alasan Belum Selesai / Kendala
              </label>
              <input
                type="text"
                maxLength={500}
                value={incompleteReason}
                onChange={(e) => setIncompleteReason(e.target.value)}
                placeholder="Contoh: Menunggu materi foto produk dari tim marketing / revisi copywriting"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#FEF8F2] border border-[#F0D3B8] text-sm focus:border-[#DD6B20] focus:outline-none"
              />
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 pt-1">
          {!editingActivity && (
            <button
              type="button"
              onClick={() => resetForm(false)}
              className="px-4 py-2.5 rounded-xl border border-[#E6DDD3] text-sm font-medium text-[#70645D] hover:bg-[#F7F2EC] cursor-pointer"
            >
              Reset
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#B97D7E] text-white text-sm font-medium hover:bg-[#9B6163] transition-colors cursor-pointer disabled:opacity-60"
          >
            <PlusCircle className="w-4 h-4" />
            {saving
              ? 'Menyimpan...'
              : editingActivity
                ? 'Simpan Perubahan'
                : 'Simpan Aktivitas'}
          </button>
        </div>
      </form>

      {/* Activity Log & Filters */}
      <section className="belma-card overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-[#EFE7DE] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-semibold text-[#2C2623]">
                Daftar Aktivitas — {MONTH_NAMES_ID[month - 1]} {year}
              </h3>
              <p className="text-xs text-[#70645D]">
                Menampilkan {filteredActivities.length} catatan pekerjaan
              </p>
            </div>
            {(filterDate || filterCategory !== 'ALL' || filterStatus !== 'ALL' || searchTerm) && (
              <button
                onClick={() => {
                  setFilterDate('');
                  setFilterCategory('ALL');
                  setFilterStatus('ALL');
                  setSearchTerm('');
                }}
                className="text-xs font-medium text-[#9B6163] hover:text-[#2C2623] cursor-pointer"
              >
                Bersihkan filter
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#8C7F76] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari project..."
                className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-[#FAF8F5] border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
              />
            </div>

            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="w-full min-h-[40px] px-3 rounded-xl bg-[#FAF8F5] border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
            >
              <option value="ALL">Semua Kategori</option>
              {DESIGN_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full min-h-[40px] px-3 rounded-xl bg-[#FAF8F5] border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
            >
              <option value="ALL">Semua Status</option>
              {PROJECT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              aria-label="Filter tanggal"
              className="w-full min-h-[40px] px-3 rounded-xl bg-[#FAF8F5] border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
            />
          </div>
        </div>

        {filteredActivities.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-[#2C2623]">
              Tidak ada aktivitas yang ditemukan
            </p>
            <p className="text-xs text-[#70645D] mt-1">
              Tambahkan aktivitas harian melalui formulir di atas atau ubah filter pencarian Anda.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#EFE7DE]">
            {filteredActivities.map((act) => {
              const sc = getStatusColorClasses(act.status);
              return (
                <div
                  key={act.id}
                  className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAF8F5] transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-sm font-semibold text-[#2C2623]">
                        {act.projectName}
                      </span>
                      <span className="text-[#CBBCAE]">·</span>
                      <span className={`text-xs font-semibold ${sc.text}`}>{act.status}</span>
                    </div>
                    <p className="text-xs text-[#70645D]">
                      {formatDateId(act.date)}
                      <span className="mx-1.5 text-[#CBBCAE]">·</span>
                      {act.category}
                    </p>
                    {act.description && (
                      <p className="text-xs text-[#5A4F48] leading-relaxed">{act.description}</p>
                    )}
                    {act.incompleteReason && (
                      <p className="text-xs text-[#A64F1B]">
                        Kendala: {act.incompleteReason}
                      </p>
                    )}
                    {act.notes && (
                      <p className="text-xs text-[#8C7F76]">Catatan: {act.notes}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                    <button
                      onClick={() => setHistoryProjectId(act.projectId)}
                      title="Riwayat status project"
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border border-[#E6DDD3] text-[#70645D] hover:text-[#2C2623] hover:bg-white cursor-pointer"
                    >
                      <History className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleEdit(act)}
                      title="Edit aktivitas"
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border border-[#E6DDD3] text-[#70645D] hover:text-[#9B6163] hover:bg-white cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(act)}
                      title="Hapus aktivitas"
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border border-[#E6DDD3] text-[#70645D] hover:text-[#992C2C] hover:border-[#EBBFBF] hover:bg-[#FCEAEA]/40 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Status History Modal */}
      {historyProjectId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2C2623]/40 backdrop-blur-[2px]"
          onClick={() => setHistoryProjectId(null)}
        >
          <div
            className="bg-white rounded-2xl border border-[#EAE2D8] shadow-xl max-w-lg w-full p-6 max-h-[80vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#2C2623]">
                  Riwayat Perubahan Status
                </h3>
                <p className="text-xs text-[#70645D] mt-0.5">
                  {modalProject?.projectName || 'Project'}
                </p>
              </div>
              <button
                onClick={() => setHistoryProjectId(null)}
                className="p-1.5 rounded-lg text-[#70645D] hover:bg-[#F7F2EC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {modalHistory.length === 0 ? (
              <p className="text-sm text-[#70645D] py-4">Belum ada riwayat perubahan status.</p>
            ) : (
              <div className="space-y-3">
                {modalHistory.map((h) => (
                  <div key={h.id} className="p-3 rounded-xl bg-[#FAF8F5] border border-[#EFE7DE]">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#2C2623]">
                        {h.previousStatus} → {h.newStatus}
                      </span>
                      <span className="text-[#8C7F76] tabular-nums">
                        {h.timestamp ? new Date(h.timestamp.seconds * 1000).toLocaleString('id-ID') : '-'}
                      </span>
                    </div>
                    {h.reason && <p className="text-xs text-[#70645D] mt-1">{h.reason}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="Hapus Aktivitas Harian?"
        description={`Catatan aktivitas "${deleteTarget?.projectName || ''}" pada ${formatDateId(deleteTarget?.date || '')} akan dihapus secara permanen dari Firestore.`}
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
