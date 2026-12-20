import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  History,
  Info,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  Activity,
  DESIGN_CATEGORIES,
  DesignCategory,
  PROJECT_STATUSES,
  Project,
  ProjectStatus,
  ProjectStatusHistory,
} from '../types';
import {
  createProject,
  deleteProject,
  updateProjectWithHistory,
} from '../lib/firestoreService';
import { formatFriendlyFirebaseError } from '../lib/firebase';
import {
  formatDateId,
  getStatusColorClasses,
  getTodayDateStr,
} from '../utils/calculations';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface ProjectsPageProps {
  uid: string;
  projects: Project[];
  activities: Activity[];
  statusHistory: ProjectStatusHistory[];
  onRefresh: () => Promise<void>;
}

export const ProjectsPage: React.FC<ProjectsPageProps> = ({
  uid,
  projects,
  activities,
  statusHistory,
  onRefresh,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [projectName, setProjectName] = useState('');
  const [category, setCategory] = useState<DesignCategory>('Social Media Feed');
  const [description, setDescription] = useState('');
  const [currentStatus, setCurrentStatus] = useState<ProjectStatus>('Dalam Proses');
  const [dateCreated, setDateCreated] = useState(getTodayDateStr());
  const [completedAt, setCompletedAt] = useState('');
  const [revisionNotes, setRevisionNotes] = useState('');
  const [statusReason, setStatusReason] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [historyProject, setHistoryProject] = useState<Project | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setProjectName('');
    setCategory('Social Media Feed');
    setDescription('');
    setCurrentStatus('Dalam Proses');
    setDateCreated(getTodayDateStr());
    setCompletedAt('');
    setRevisionNotes('');
    setStatusReason('');
    setError('');
    setModalOpen(true);
  };

  const openEdit = (p: Project) => {
    setEditing(p);
    setProjectName(p.projectName);
    setCategory(p.category);
    setDescription(p.description);
    setCurrentStatus(p.currentStatus);
    setDateCreated(p.dateCreated);
    setCompletedAt(p.completedAt);
    setRevisionNotes(p.revisionNotes);
    setStatusReason('');
    setError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      if (editing) {
        await updateProjectWithHistory(
          uid,
          editing,
          {
            projectName,
            category,
            description,
            currentStatus,
            dateCreated,
            completedAt,
            revisionNotes,
          },
          statusReason,
        );
        setSuccess(`Project "${projectName}" berhasil diperbarui.`);
      } else {
        await createProject(uid, {
          projectName,
          category,
          description,
          currentStatus,
          dateCreated,
          completedAt,
          revisionNotes,
        });
        setSuccess(`Project baru "${projectName}" berhasil ditambahkan.`);
      }
      setModalOpen(false);
      await onRefresh();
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
      await deleteProject(deleteTarget.id);
      setDeleteTarget(null);
      await onRefresh();
      setSuccess('Project berhasil dihapus.');
    } catch (err) {
      setError(formatFriendlyFirebaseError(err));
    } finally {
      setDeleting(false);
    }
  };

  const filtered = useMemo(() => {
    return projects
      .filter((p) => {
        if (statusFilter !== 'ALL' && p.currentStatus !== statusFilter) return false;
        if (categoryFilter !== 'ALL' && p.category !== categoryFilter) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          return (
            p.projectName.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q) ||
            p.id.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.dateCreated.localeCompare(a.dateCreated));
  }, [projects, statusFilter, categoryFilter, search]);

  const actCountByProject = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of activities) {
      map.set(a.projectId, (map.get(a.projectId) || 0) + 1);
    }
    return map;
  }, [activities]);

  const historyItems = useMemo(() => {
    if (!historyProject) return [];
    return statusHistory
      .filter((h) => h.projectId === historyProject.id)
      .sort((a, b) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0));
  }, [historyProject, statusHistory]);

  return (
    <div className="space-y-5">
      {/* Integrity Note */}
      <div className="belma-surface px-4 py-3.5 flex items-start gap-3">
        <Info className="w-4 h-4 text-[#8C6D59] shrink-0 mt-0.5" />
        <p className="text-xs text-[#5A4F48] leading-relaxed">
          Setiap project memiliki ID unik. Revisi dari project yang sama tidak pernah dihitung sebagai desain baru. Hanya project berstatus <strong className="text-[#1F6A4A]">Selesai</strong> yang dihitung dalam kalkulasi gaji reguler. Pekerjaan berbayar tambahan di luar jobdesk dicatat melalui modul <strong>Penghasilan Saya (Optional Fee)</strong>.
        </p>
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

      {/* Toolbar */}
      <div className="belma-card p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
          <div className="relative">
            <Search className="w-4 h-4 text-[#8C7F76] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama project atau ID..."
              className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-[#FAF8F5] border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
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
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full min-h-[40px] px-3 rounded-xl bg-[#FAF8F5] border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
          >
            <option value="ALL">Semua Status</option>
            {PROJECT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#B97D7E] text-white text-sm font-medium hover:bg-[#9B6163] transition-colors shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Tambah Project
        </button>
      </div>

      {/* Summary Counts */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-[#70645D] px-1 tabular-nums">
        <span>Total: <strong className="text-[#2C2623]">{projects.length}</strong> project</span>
        <span>Selesai: <strong className="text-[#1F6A4A]">{projects.filter((p) => p.currentStatus === 'Selesai').length}</strong></span>
        <span>Dalam Proses: <strong className="text-[#8F6510]">{projects.filter((p) => p.currentStatus === 'Dalam Proses').length}</strong></span>
        <span>Revisi: <strong className="text-[#A64F1B]">{projects.filter((p) => p.currentStatus === 'Revisi').length}</strong></span>
        <span>Tidak Dikerjakan: <strong className="text-[#992C2C]">{projects.filter((p) => p.currentStatus === 'Tidak Dikerjakan').length}</strong></span>
      </div>

      {/* Project List */}
      <section className="belma-card overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-[#2C2623]">Belum ada project terdaftar</p>
            <p className="text-xs text-[#70645D] mt-1 mb-4">
              Project dibuat otomatis saat Anda mencatat aktivitas harian baru, atau tambahkan langsung di sini.
            </p>
            <button
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#B97D7E] text-white text-xs font-medium hover:bg-[#9B6163] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Buat Project Pertama
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EFE7DE] bg-[#FAF8F5] text-xs font-medium text-[#70645D]">
                  <th className="py-3 px-5">Nama Project</th>
                  <th className="py-3 px-4">Kategori</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 whitespace-nowrap">Dibuat</th>
                  <th className="py-3 px-4 whitespace-nowrap">Selesai</th>
                  <th className="py-3 px-4 text-center">Log</th>
                  <th className="py-3 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7DE] text-sm">
                {filtered.map((p) => {
                  const sc = getStatusColorClasses(p.currentStatus);
                  const logs = actCountByProject.get(p.id) || 0;
                  return (
                    <tr key={p.id} className="hover:bg-[#FAF8F5] transition-colors align-top">
                      <td className="py-3.5 px-5 min-w-[220px]">
                        <p className="font-semibold text-[#2C2623]">{p.projectName}</p>
                        {p.description && (
                          <p className="text-xs text-[#70645D] mt-0.5 line-clamp-2">{p.description}</p>
                        )}
                        {p.revisionNotes && (
                          <p className="text-xs text-[#A64F1B] mt-0.5">
                            Catatan revisi: {p.revisionNotes}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#5A4F48] whitespace-nowrap">
                        {p.category}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`text-xs font-semibold ${sc.text}`}>{p.currentStatus}</span>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#70645D] whitespace-nowrap tabular-nums">
                        {formatDateId(p.dateCreated)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#70645D] whitespace-nowrap tabular-nums">
                        {p.completedAt ? formatDateId(p.completedAt) : '-'}
                      </td>
                      <td className="py-3.5 px-4 text-center text-xs font-mono text-[#70645D] tabular-nums">
                        {logs}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => setHistoryProject(p)}
                            title="Riwayat status"
                            className="p-2 rounded-lg text-[#70645D] hover:bg-[#EFE7DE] hover:text-[#2C2623] cursor-pointer"
                          >
                            <History className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => openEdit(p)}
                            title="Edit project"
                            className="p-2 rounded-lg text-[#70645D] hover:bg-[#EFE7DE] hover:text-[#9B6163] cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDeleteTarget(p)}
                            title="Hapus project"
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

      {/* Create / Edit Modal */}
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
                {editing ? 'Edit Project' : 'Tambah Project Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-[#70645D] hover:bg-[#F7F2EC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2C2623] mb-1">Nama Project</label>
              <input
                type="text"
                required
                maxLength={160}
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#2C2623] mb-1">Kategori</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as DesignCategory)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
                >
                  {DESIGN_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#2C2623] mb-1">Status</label>
                <select
                  value={currentStatus}
                  onChange={(e) => setCurrentStatus(e.target.value as ProjectStatus)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
                >
                  {PROJECT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#2C2623] mb-1">Tanggal Dibuat</label>
                <input
                  type="date"
                  required
                  value={dateCreated}
                  onChange={(e) => setDateCreated(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
                />
              </div>
              {currentStatus === 'Selesai' && (
                <div>
                  <label className="block text-xs font-medium text-[#2C2623] mb-1">Tanggal Selesai</label>
                  <input
                    type="date"
                    value={completedAt || dateCreated}
                    onChange={(e) => setCompletedAt(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2C2623] mb-1">Deskripsi</label>
              <textarea
                rows={3}
                maxLength={1000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2C2623] mb-1">Catatan Revisi</label>
              <textarea
                rows={2}
                maxLength={1000}
                value={revisionNotes}
                onChange={(e) => setRevisionNotes(e.target.value)}
                placeholder="Isi jika project mengalami revisi"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
              />
            </div>

            {editing && editing.currentStatus !== currentStatus && (
              <div>
                <label className="block text-xs font-medium text-[#9B6163] mb-1">
                  Alasan Perubahan Status ({editing.currentStatus} → {currentStatus})
                </label>
                <input
                  type="text"
                  maxLength={500}
                  value={statusReason}
                  onChange={(e) => setStatusReason(e.target.value)}
                  placeholder="Dicatat dalam riwayat perubahan status"
                  className="w-full min-h-[40px] px-3.5 rounded-xl bg-[#FDF6F6] border border-[#E8CACA] text-sm focus:border-[#B97D7E] focus:outline-none"
                />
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
                {saving ? 'Menyimpan...' : 'Simpan Project'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* History Modal */}
      {historyProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2C2623]/40 backdrop-blur-[2px]"
          onClick={() => setHistoryProject(null)}
        >
          <div
            className="bg-white rounded-2xl border border-[#EAE2D8] shadow-xl max-w-lg w-full p-6 max-h-[80vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#2C2623]">
                  Riwayat Status Project
                </h3>
                <p className="text-xs text-[#70645D] mt-0.5">{historyProject.projectName}</p>
                <p className="text-[11px] font-mono text-[#8C7F76] mt-0.5">ID: {historyProject.id}</p>
              </div>
              <button
                onClick={() => setHistoryProject(null)}
                className="p-1.5 rounded-lg text-[#70645D] hover:bg-[#F7F2EC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {historyItems.length === 0 ? (
              <p className="text-sm text-[#70645D]">Belum ada catatan perubahan status.</p>
            ) : (
              <div className="space-y-3">
                {historyItems.map((h) => (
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
        title="Hapus Project?"
        description={`Project "${deleteTarget?.projectName || ''}" akan dihapus dari daftar project Anda.`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
