import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, PlusCircle } from 'lucide-react';
import {
  Activity,
  AppRoute,
  DAY_NAMES_SHORT_ID,
  MONTH_NAMES_ID,
  MonthlyMetrics,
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
  getStatusColorClasses,
  makeDateStr,
} from '../utils/calculations';

interface DashboardPageProps {
  metrics: MonthlyMetrics;
  activities: Activity[];
  schedules: WorkSchedule[];
  designerName: string;
  loading: boolean;
  onNavigate: (route: AppRoute, date?: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  metrics,
  activities,
  schedules,
  designerName,
  loading,
  onNavigate,
}) => {
  const prefix = getMonthPrefix(metrics.year, metrics.month);
  const periodLabel = `${MONTH_NAMES_ID[metrics.month - 1]} ${metrics.year}`;
  const monthActivities = activities
    .filter((a) => a.date.startsWith(prefix))
    .sort((a, b) => b.date.localeCompare(a.date));

  const recentActivities = monthActivities.slice(0, 6);
  const progressClamped = Math.min(100, Math.max(0, metrics.achievementPercentage));

  // Mini calendar grid data
  const daysInMonth = getDaysInMonth(metrics.year, metrics.month);
  const firstWeekday = getFirstDayOfMonthWeekday(metrics.year, metrics.month);
  const scheduleByDate = new Map<string, WorkSchedule>();
  for (const s of schedules) {
    if (s.date.startsWith(prefix)) scheduleByDate.set(s.date, s);
  }

  // Group daily activity chart data cleanly
  const chartData = metrics.dailyCounts.map((d) => ({
    day: String(d.day),
    Selesai: d.selesai,
    Proses: d.proses,
    Revisi: d.revisi,
    'Tidak Dikerjakan': d.tidakDikerjakan,
  }));

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-28 bg-[#EFE7DE] rounded-2xl" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-[#EFE7DE] rounded-2xl" />
          ))}
        </div>
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 h-72 bg-[#EFE7DE] rounded-2xl" />
          <div className="lg:col-span-4 h-72 bg-[#EFE7DE] rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Greeting & Target Progress Banner */}
      <section className="belma-card p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#8C6D59]">
            {periodLabel}
            <span className="mx-2 text-[#CBBCAE]">·</span>
            Siklus {metrics.workingDaysTarget} hari kerja ({metrics.dailyTarget} desain/hari)
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#2C2623] text-balance">
            Halo, {designerName || 'Designer'}
          </h2>
          <p className="text-sm text-[#70645D] max-w-xl">
            {metrics.completedCount >= metrics.targetDesigns
              ? 'Target desain reguler bulan ini telah tercapai sepenuhnya.'
              : `${metrics.completedCount} dari ${metrics.targetDesigns} desain selesai. Masih membutuhkan ${metrics.shortfallCount} desain lagi untuk mencapai gaji penuh ${formatRupiah(metrics.targetSalary)}.`}
          </p>
        </div>

        <div className="w-full lg:w-72 shrink-0 space-y-2.5">
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-medium text-[#70645D]">Pencapaian Target</span>
            <span className="font-mono text-lg font-semibold text-[#9B6163] tabular-nums">
              {formatPercent(metrics.achievementPercentage, 1)}
            </span>
          </div>
          <div className="h-2.5 w-full bg-[#F3EAE1] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#B97D7E] rounded-full transition-all duration-300"
              style={{ width: `${progressClamped}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs text-[#70645D] tabular-nums">
            <span>{metrics.completedCount} selesai</span>
            <span>Target {metrics.targetDesigns} desain</span>
          </div>
        </div>
      </section>

      {/* Primary KPI Grid — 5 Work Stats + 3 Income Stats */}
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3.5 sm:gap-4">
        <div className="belma-card p-4 sm:p-5">
          <p className="text-xs text-[#70645D] mb-1.5">Target Bulanan</p>
          <p className="font-mono text-2xl font-semibold text-[#2C2623] tabular-nums">
            {metrics.targetDesigns}
          </p>
          <p className="text-[11px] text-[#8C7F76] mt-1 tabular-nums">
            {metrics.dailyTarget} desain / hari
          </p>
        </div>

        <div className="belma-card p-4 sm:p-5">
          <p className="text-xs text-[#1F6A4A] mb-1.5">Desain Selesai</p>
          <p className="font-mono text-2xl font-semibold text-[#1F6A4A] tabular-nums">
            {metrics.completedCount}
          </p>
          <p className="text-[11px] text-[#70645D] mt-1 tabular-nums">
            Kurang {metrics.shortfallCount} desain
          </p>
        </div>

        <div className="belma-card p-4 sm:p-5">
          <p className="text-xs text-[#8F6510] mb-1.5">Dalam Proses</p>
          <p className="font-mono text-2xl font-semibold text-[#8F6510] tabular-nums">
            {metrics.inProgressCount}
          </p>
          <p className="text-[11px] text-[#70645D] mt-1">Belum dihitung gaji</p>
        </div>

        <div className="belma-card p-4 sm:p-5">
          <p className="text-xs text-[#A64F1B] mb-1.5">Revisi</p>
          <p className="font-mono text-2xl font-semibold text-[#A64F1B] tabular-nums">
            {metrics.revisionCount}
          </p>
          <p className="text-[11px] text-[#70645D] mt-1">Project unik</p>
        </div>

        <div className="belma-card p-4 sm:p-5 col-span-2 md:col-span-1">
          <p className="text-xs text-[#992C2C] mb-1.5">Tidak Dikerjakan</p>
          <p className="font-mono text-2xl font-semibold text-[#992C2C] tabular-nums">
            {metrics.uncompletedCount}
          </p>
          <p className="text-[11px] text-[#70645D] mt-1">Project tertunda</p>
        </div>
      </section>

      {/* Income Snapshot Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="belma-card p-5">
          <p className="text-xs text-[#70645D]">Estimasi Gaji Reguler</p>
          <p className="font-mono text-2xl font-semibold text-[#2C2623] mt-1.5 tabular-nums">
            {formatRupiah(metrics.regularSalary)}
          </p>
          <p className="text-xs text-[#8C7F76] mt-1.5 tabular-nums">
            {Math.min(metrics.completedCount, metrics.targetDesigns)} × {formatRupiahDecimal(metrics.exactRatePerDesign, 2)}
          </p>
        </div>

        <div className="belma-card p-5">
          <p className="text-xs text-[#70645D]">Total Optional Fee</p>
          <p className="font-mono text-2xl font-semibold text-[#8C6D59] mt-1.5 tabular-nums">
            {formatRupiah(metrics.totalOptionalFeeCounted)}
          </p>
          <p className="text-xs text-[#8C7F76] mt-1.5 tabular-nums">
            Disetujui {formatRupiah(metrics.approvedOptionalFee)} · Dibayar {formatRupiah(metrics.paidOptionalFee)}
          </p>
        </div>

        <div className="bg-[#F7F2EC] border border-[#E6DDD3] rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-[#685041]">Estimasi Total Penghasilan</p>
            <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#9B6163] mt-1.5 tabular-nums">
              {formatRupiah(metrics.totalIncome)}
            </p>
          </div>
          <button
            onClick={() => onNavigate('income')}
            className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#685041] hover:text-[#2C2623] cursor-pointer self-start"
          >
            Lihat rincian penghasilan
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* Productivity Chart + Mini Calendar */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 belma-card p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="font-display text-lg font-semibold text-[#2C2623]">
                Grafik Aktivitas Harian
              </h3>
              <p className="text-xs text-[#70645D] mt-0.5">
                Jumlah catatan pekerjaan per tanggal pada {periodLabel}
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[#70645D]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#2E8B5F]" /> Selesai
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#D69E2E]" /> Proses
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#DD6B20]" /> Revisi
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#C53030]" /> Tidak Dikerjakan
              </span>
            </div>
          </div>

          {monthActivities.length === 0 ? (
            <div className="flex-1 min-h-[220px] flex flex-col items-center justify-center text-center bg-[#FAF8F5] rounded-xl border border-dashed border-[#E6DDD3] p-6">
              <p className="text-sm font-medium text-[#2C2623]">
                Belum ada aktivitas pada {periodLabel}
              </p>
              <p className="text-xs text-[#70645D] mt-1 mb-4 max-w-xs">
                Grafik produktivitas akan terisi otomatis begitu Anda mencatat aktivitas desain harian.
              </p>
              <button
                onClick={() => onNavigate('input')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#B97D7E] text-white text-xs font-medium hover:bg-[#9B6163] transition-colors cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                Catat Aktivitas Pertama
              </button>
            </div>
          ) : (
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFE7DE" vertical={false} />
                  <XAxis
                    dataKey="day"
                    tick={{ fill: '#70645D', fontSize: 11 }}
                    axisLine={{ stroke: '#E6DDD3' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#70645D', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #EAE2D8',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                    labelFormatter={(lbl) => `Tanggal ${lbl} ${MONTH_NAMES_ID[metrics.month - 1]}`}
                  />
                  <Bar dataKey="Selesai" stackId="a" fill="#2E8B5F" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="Proses" stackId="a" fill="#D69E2E" />
                  <Bar dataKey="Revisi" stackId="a" fill="#DD6B20" />
                  <Bar dataKey="Tidak Dikerjakan" stackId="a" fill="#C53030" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Mini Calendar */}
        <div className="lg:col-span-4 belma-card p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-lg font-semibold text-[#2C2623]">
              Kalender Mini
            </h3>
            <button
              onClick={() => onNavigate('calendar')}
              className="text-xs font-medium text-[#9B6163] hover:text-[#2C2623] cursor-pointer"
            >
              Lihat penuh
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 mb-1.5">
            {DAY_NAMES_SHORT_ID.map((d) => (
              <div key={d} className="text-center text-[10px] font-medium text-[#8C7F76]">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 flex-1">
            {Array.from({ length: firstWeekday }).map((_, i) => (
              <div key={`empty-${i}`} />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const dateStr = makeDateStr(metrics.year, metrics.month, day);
              const dayActs = monthActivities.filter((a) => a.date === dateStr);
              const sched = scheduleByDate.get(dateStr);
              const isHoliday = sched?.dayType === 'Hari Libur' || sched?.dayType === 'Hari Libur Khusus';

              let cls = 'bg-[#F5F2EE] text-[#70645D] hover:bg-[#EAE2D8]';
              if (isHoliday) {
                cls = 'bg-[#E8F1FB] text-[#255A96] hover:bg-[#D5E6F8]';
              } else if (dayActs.some((a) => a.status === 'Tidak Dikerjakan')) {
                cls = 'bg-[#FCEAEA] text-[#992C2C] font-semibold';
              } else if (dayActs.some((a) => a.status === 'Revisi')) {
                cls = 'bg-[#FDEEE4] text-[#A64F1B] font-semibold';
              } else if (dayActs.some((a) => a.status === 'Dalam Proses')) {
                cls = 'bg-[#FDF5DE] text-[#8F6510] font-semibold';
              } else if (dayActs.length > 0) {
                cls = 'bg-[#E9F5EE] text-[#1F6A4A] font-semibold';
              }

              return (
                <button
                  key={dateStr}
                  onClick={() => onNavigate('calendar', dateStr)}
                  title={`${formatDateId(dateStr)}${isHoliday ? ` (${sched?.dayType})` : ` · ${dayActs.length} aktivitas`}`}
                  className={`aspect-square rounded-lg text-xs tabular-nums flex items-center justify-center transition-colors cursor-pointer ${cls}`}
                >
                  {day}
                </button>
              );
            })}
          </div>

          <div className="mt-4 pt-3 border-t border-[#EFE7DE] grid grid-cols-3 gap-2 text-center">
            <div>
              <p className="font-mono text-sm font-semibold text-[#2C2623] tabular-nums">{metrics.activeDays}</p>
              <p className="text-[10px] text-[#70645D]">Hari aktif</p>
            </div>
            <div>
              <p className="font-mono text-sm font-semibold text-[#255A96] tabular-nums">{metrics.holidayDays}</p>
              <p className="text-[10px] text-[#70645D]">Hari libur</p>
            </div>
            <div>
              <p className="font-mono text-sm font-semibold text-[#70645D] tabular-nums">{metrics.noActivityWorkDays}</p>
              <p className="text-[10px] text-[#70645D]">Tanpa log</p>
            </div>
          </div>
        </div>
      </section>

      {/* Recent Activities */}
      <section className="belma-card overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-[#EFE7DE] flex items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#2C2623]">
              Aktivitas Terbaru
            </h3>
            <p className="text-xs text-[#70645D]">
              Ringkasan pekerjaan harian terkini pada {periodLabel}
            </p>
          </div>
          <button
            onClick={() => onNavigate('input')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#B97D7E] text-white text-xs font-medium hover:bg-[#9B6163] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            Input Harian
          </button>
        </div>

        {recentActivities.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-[#70645D]">
              Belum ada aktivitas yang tercatat pada bulan ini. Klik tombol &ldquo;Input Harian&rdquo; untuk menambahkan pekerjaan pertama.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#EFE7DE]">
            {recentActivities.map((act) => {
              const sc = getStatusColorClasses(act.status);
              return (
                <div
                  key={act.id}
                  className="px-5 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-[#FAF8F5] transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#2C2623] truncate">
                      {act.projectName}
                    </p>
                    <p className="text-xs text-[#70645D] mt-0.5 truncate">
                      {formatDateId(act.date)}
                      <span className="mx-1.5 text-[#CBBCAE]">·</span>
                      {act.category}
                      {act.description && (
                        <>
                          <span className="mx-1.5 text-[#CBBCAE]">·</span>
                          {act.description}
                        </>
                      )}
                    </p>
                  </div>
                  <div className={`text-xs font-semibold shrink-0 ${sc.text}`}>
                    {act.status}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
