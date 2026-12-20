import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, PlusCircle, Save, X } from 'lucide-react';
import {
  Activity,
  DAY_NAMES_SHORT_ID,
  DESIGN_CATEGORIES,
  MONTH_NAMES_ID,
  PROJECT_STATUSES,
  WORK_DAY_TYPES,
  WorkDayType,
  WorkSchedule,
} from '../types';
import { deleteWorkSchedule, upsertWorkSchedule } from '../lib/firestoreService';
import { formatFriendlyFirebaseError } from '../lib/firebase';
import {
  formatDateId,
  getDaysInMonth,
  getFirstDayOfMonthWeekday,
  getMonthPrefix,
  getStatusColorClasses,
  makeDateStr,
} from '../utils/calculations';

interface CalendarPageProps {
  uid: string;
  month: number;
  year: number;
  initialSelectedDate?: string;
  activities: Activity[];
  schedules: WorkSchedule[];
  onRefresh: () => Promise<void>;
  onAddActivityForDate: (date: string) => void;
}

export const CalendarPage: React.FC<CalendarPageProps> = ({
  uid,
  month,
  year,
  initialSelectedDate,
  activities,
  schedules,
  onRefresh,
  onAddActivityForDate,
}) => {
  const prefix = getMonthPrefix(year, month);
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [filterCategory, setFilterCategory] = useState('ALL');
  const [selectedDate, setSelectedDate] = useState<string>(
    initialSelectedDate && initialSelectedDate.startsWith(prefix)
      ? initialSelectedDate
      : `${prefix}-01`,
  );

  // Day schedule override editor
  const scheduleByDate = useMemo(() => {
    const map = new Map<string, WorkSchedule>();
    for (const s of schedules) {
      if (s.date.startsWith(prefix)) map.set(s.date, s);
    }
    return map;
  }, [schedules, prefix]);

  const [dayTypeDraft, setDayTypeDraft] = useState<WorkDayType>(
    scheduleByDate.get(selectedDate)?.dayType || 'Hari Kerja',
  );
  const [dayNoteDraft, setDayNoteDraft] = useState(
    scheduleByDate.get(selectedDate)?.notes || '',
  );
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [scheduleMsg, setScheduleMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!selectedDate.startsWith(prefix)) {
      const nextDate =
        initialSelectedDate && initialSelectedDate.startsWith(prefix)
          ? initialSelectedDate
          : `${prefix}-01`;
      setSelectedDate(nextDate);
      const sched = scheduleByDate.get(nextDate);
      setDayTypeDraft(sched?.dayType || 'Hari Kerja');
      setDayNoteDraft(sched?.notes || '');
      setScheduleMsg('');
    }
  }, [prefix, initialSelectedDate, selectedDate, scheduleByDate]);

  const handleSelectDate = (dateStr: string) => {
    setSelectedDate(dateStr);
    const sched = scheduleByDate.get(dateStr);
    setDayTypeDraft(sched?.dayType || 'Hari Kerja');
    setDayNoteDraft(sched?.notes || '');
    setScheduleMsg('');
    setError('');
  };

  const monthActivities = useMemo(() => {
    return activities.filter((a) => {
      if (!a.date.startsWith(prefix)) return false;
      if (filterStatus !== 'ALL' && a.status !== filterStatus) return false;
      if (filterCategory !== 'ALL' && a.category !== filterCategory) return false;
      return true;
    });
  }, [activities, prefix, filterStatus, filterCategory]);

  const selectedDayActivities = useMemo(() => {
    return monthActivities.filter((a) => a.date === selectedDate);
  }, [monthActivities, selectedDate]);

  const daysInMonth = getDaysInMonth(year, month);
  const firstWeekday = getFirstDayOfMonthWeekday(year, month);

  const handleSaveSchedule = async () => {
    setSavingSchedule(true);
    setError('');
    setScheduleMsg('');
    try {
      const existing = scheduleByDate.get(selectedDate);
      if (dayTypeDraft === 'Hari Kerja' && !dayNoteDraft.trim() && existing) {
        await deleteWorkSchedule(existing.id);
      } else {
        await upsertWorkSchedule(uid, selectedDate, dayTypeDraft, dayNoteDraft);
      }
      await onRefresh();
      setScheduleMsg(`Status tanggal ${formatDateId(selectedDate)} disimpan.`);
    } catch (err) {
      setError(formatFriendlyFirebaseError(err));
    } finally {
      setSavingSchedule(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Filters & Color Legend */}
      <div className="belma-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#2C2623]">
              Kalender {MONTH_NAMES_ID[month - 1]} {year} ({daysInMonth} hari)
            </h2>
            <p className="text-xs text-[#70645D]">
              Klik tanggal untuk melihat detail pekerjaan atau mengatur hari libur / tanpa penugasan.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:w-auto">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="min-h-[38px] px-3 rounded-xl bg-[#FAF8F5] border border-[#E6DDD3] text-xs focus:border-[#B97D7E] focus:outline-none"
            >
              <option value="ALL">Semua Status</option>
              {PROJECT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="min-h-[38px] px-3 rounded-xl bg-[#FAF8F5] border border-[#E6DDD3] text-sm sm:text-xs focus:border-[#B97D7E] focus:outline-none"
            >
              <option value="ALL">Semua Kategori</option>
              {DESIGN_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Explicit Color Legend (never hue-only) */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-[#5A4F48] pt-2 border-t border-[#EFE7DE]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#E9F5EE] border border-[#BFE0CD]" /> Hijau: Selesai
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#FDF5DE] border border-[#F0D999]" /> Kuning: Dalam Proses
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#FDEEE4] border border-[#F3C8AC]" /> Oranye: Revisi
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#FCEAEA] border border-[#EBBFBF]" /> Merah: Tidak Dikerjakan
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#F4F2EF] border border-[#DFDBD6]" /> Abu-abu: Tanpa Aktivitas
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#E8F1FB] border border-[#BDD4F0]" /> Biru: Hari Libur
          </span>
        </div>
      </div>

      {/* Main Calendar + Day Detail Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-8 belma-card p-3 sm:p-5 overflow-x-auto">
          <div className="min-w-[600px]">
            <div className="grid grid-cols-7 gap-1.5 mb-1.5">
              {DAY_NAMES_SHORT_ID.map((d) => (
                <div
                  key={d}
                  className="text-center text-xs font-semibold text-[#685041] py-2 bg-[#F7F2EC] rounded-lg"
                >
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: firstWeekday }).map((_, i) => (
                <div key={`blank-${i}`} className="min-h-[96px] rounded-xl bg-[#FAF8F5]/60" />
              ))}

              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const day = idx + 1;
                const dateStr = makeDateStr(year, month, day);
                const dayActs = monthActivities.filter((a) => a.date === dateStr);
                const sched = scheduleByDate.get(dateStr);
                const isHoliday =
                  sched?.dayType === 'Hari Libur' || sched?.dayType === 'Hari Libur Khusus';
                const isNoAssign = sched?.dayType === 'Tanpa Penugasan';
                const isSelected = selectedDate === dateStr;

                let cellStyle = 'bg-[#F4F2EF]/80 border-[#E5E0D9] text-[#5A4F48]';
                if (isHoliday) {
                  cellStyle = 'bg-[#E8F1FB] border-[#BDD4F0] text-[#255A96]';
                } else if (dayActs.some((a) => a.status === 'Tidak Dikerjakan')) {
                  cellStyle = 'bg-[#FCEAEA] border-[#EBBFBF] text-[#992C2C]';
                } else if (dayActs.some((a) => a.status === 'Revisi')) {
                  cellStyle = 'bg-[#FDEEE4] border-[#F3C8AC] text-[#A64F1B]';
                } else if (dayActs.some((a) => a.status === 'Dalam Proses')) {
                  cellStyle = 'bg-[#FDF5DE] border-[#F0D999] text-[#8F6510]';
                } else if (dayActs.length > 0) {
                  cellStyle = 'bg-[#E9F5EE] border-[#BFE0CD] text-[#1F6A4A]';
                }

                return (
                  <button
                    key={dateStr}
                    type="button"
                    onClick={() => handleSelectDate(dateStr)}
                    className={`min-h-[96px] p-2 rounded-xl border text-left flex flex-col transition-all cursor-pointer ${cellStyle} ${
                      isSelected ? 'ring-2 ring-[#B97D7E] ring-offset-1' : 'hover:brightness-[0.98]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="text-xs font-bold tabular-nums">{day}</span>
                      {dayActs.length > 0 && (
                        <span className="text-[10px] font-mono tabular-nums opacity-80">
                          {dayActs.length}
                        </span>
                      )}
                    </div>

                    {isHoliday ? (
                      <p className="text-[10px] font-medium leading-snug">
                        {sched?.dayType === 'Hari Libur Khusus' ? 'Libur Khusus' : 'Hari Libur'}
                        {sched?.notes ? `: ${sched.notes}` : ''}
                      </p>
                    ) : isNoAssign && dayActs.length === 0 ? (
                      <p className="text-[10px] italic text-[#70645D]">Tanpa tugas</p>
                    ) : null}

                    <div className="space-y-0.5 mt-0.5 overflow-hidden">
                      {dayActs.slice(0, 3).map((act) => {
                        const sc = getStatusColorClasses(act.status);
                        return (
                          <div
                            key={act.id}
                            className={`text-[10px] leading-tight truncate font-medium ${sc.text}`}
                          >
                            {act.projectName}
                          </div>
                        );
                      })}
                      {dayActs.length > 3 && (
                        <p className="text-[10px] opacity-75">+{dayActs.length - 3} lainnya</p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Selected Day Inspector */}
        <aside className="xl:col-span-4 belma-card p-5 space-y-5">
          <div className="flex items-start justify-between gap-3 border-b border-[#EFE7DE] pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#F4E7E7] flex items-center justify-center shrink-0">
                <Calendar className="w-4 h-4 text-[#9B6163]" />
              </div>
              <div>
                <h3 className="font-display text-base font-semibold text-[#2C2623]">
                  {formatDateId(selectedDate)}
                </h3>
                <p className="text-xs text-[#70645D]">
                  {selectedDayActivities.length} aktivitas tercatat
                </p>
              </div>
            </div>
            <button
              onClick={() => onAddActivityForDate(selectedDate)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#B97D7E] text-white text-xs font-medium hover:bg-[#9B6163] cursor-pointer shrink-0"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              Tambah
            </button>
          </div>

          {/* Activities on this day */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold text-[#685041]">Daftar Pekerjaan</h4>
            {selectedDayActivities.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#FAF8F5] border border-dashed border-[#E6DDD3] text-xs text-[#70645D] text-center">
                Tidak ada aktivitas pada tanggal ini. Hari tanpa aktivitas tidak otomatis dianggap pekerjaan gagal.
              </div>
            ) : (
              selectedDayActivities.map((act) => {
                const sc = getStatusColorClasses(act.status);
                return (
                  <div
                    key={act.id}
                    className={`p-3 rounded-xl border ${sc.bg} ${sc.border} space-y-1`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#2C2623] truncate">
                        {act.projectName}
                      </span>
                      <span className={`text-[11px] font-semibold shrink-0 ${sc.text}`}>
                        {act.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#5A4F48]">{act.category}</p>
                    {act.description && (
                      <p className="text-[11px] text-[#5A4F48] leading-relaxed">
                        {act.description}
                      </p>
                    )}
                    {act.incompleteReason && (
                      <p className="text-[11px] text-[#A64F1B]">
                        Alasan: {act.incompleteReason}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Work Schedule Override */}
          <div className="pt-4 border-t border-[#EFE7DE] space-y-3">
            <h4 className="text-xs font-semibold text-[#685041]">Pengaturan Jenis Hari</h4>
            {error && (
              <div className="p-2.5 rounded-lg bg-[#FCEAEA] text-[11px] text-[#992C2C] flex items-center justify-between">
                <span>{error}</span>
                <button onClick={() => setError('')} className="cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            {scheduleMsg && (
              <div className="p-2.5 rounded-lg bg-[#E9F5EE] text-[11px] text-[#1F6A4A]">
                {scheduleMsg}
              </div>
            )}
            <select
              value={dayTypeDraft}
              onChange={(e) => setDayTypeDraft(e.target.value as WorkDayType)}
              className="w-full min-h-[40px] px-3 rounded-xl bg-white border border-[#E6DDD3] text-xs focus:border-[#B97D7E] focus:outline-none"
            >
              {WORK_DAY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <input
              type="text"
              maxLength={300}
              value={dayNoteDraft}
              onChange={(e) => setDayNoteDraft(e.target.value)}
              placeholder="Catatan libur / keterangan (opsional)"
              className="w-full min-h-[40px] px-3 rounded-xl bg-white border border-[#E6DDD3] text-xs focus:border-[#B97D7E] focus:outline-none"
            />
            <button
              onClick={handleSaveSchedule}
              disabled={savingSchedule}
              className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#8C6D59] text-white text-xs font-medium hover:bg-[#685041] cursor-pointer disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              {savingSchedule ? 'Menyimpan...' : 'Simpan Pengaturan Tanggal'}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};
