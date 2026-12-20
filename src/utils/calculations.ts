import {
  Activity,
  DEFAULT_CONFIG,
  MONTH_NAMES_ID,
  MonthlyMetrics,
  MonthlyProjectSummaryItem,
  OptionalFee,
  Project,
  ProjectStatus,
  SettingRule,
  WorkSchedule,
} from '../types';

export function formatRupiah(amount: number): string {
  const safeAmount = Math.max(0, Number.isFinite(amount) ? Math.round(amount) : 0);
  const formatted = new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(safeAmount);
  return `Rp${formatted}`;
}

export function formatRupiahDecimal(amount: number, decimals = 2): string {
  const safeAmount = Math.max(0, Number.isFinite(amount) ? amount : 0);
  const formatted = new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safeAmount);
  return `Rp${formatted}`;
}

export function formatPercent(value: number, decimals = 1): string {
  return `${new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)}%`;
}

export function formatDateId(dateStr: string): string {
  if (!dateStr) return '-';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!year || !month || !day) return dateStr;
  return `${day} ${MONTH_NAMES_ID[month - 1]} ${year}`;
}

export function formatDateShortId(dateStr: string): string {
  if (!dateStr) return '-';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  return `${day} ${MONTH_NAMES_ID[month - 1]?.slice(0, 3) ?? ''}`;
}

export function getMonthPrefix(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function getTodayDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function getFirstDayOfMonthWeekday(year: number, month: number): number {
  // 0 = Sunday, 6 = Saturday
  return new Date(year, month - 1, 1).getDay();
}

export function makeDateStr(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function parseYearMonth(dateStr: string): { year: number; month: number } {
  const parts = dateStr.split('-');
  return {
    year: Number(parts[0]) || new Date().getFullYear(),
    month: Number(parts[1]) || new Date().getMonth() + 1,
  };
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function buildReportId(uid: string, year: number, month: number): string {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '');
  return `${safeUid}_${year}_${String(month).padStart(2, '0')}`;
}

export function buildScheduleId(uid: string, date: string): string {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '');
  return `${safeUid}_${date}`;
}

/**
 * Selects the effective SettingRule for a given (year, month).
 * Picks the latest rule whose effective (year, month) <= target (year, month).
 * Changes made for future months never alter previous months' reports.
 */
export function getEffectiveSetting(
  settings: SettingRule[],
  year: number,
  month: number,
  uid: string,
  fallbackCompany?: string,
  fallbackDesigner?: string,
  fallbackSupervisor?: string,
): SettingRule {
  const targetKey = year * 100 + month;
  const eligible = settings
    .filter((s) => s.effectiveYear * 100 + s.effectiveMonth <= targetKey)
    .sort((a, b) => b.effectiveYear * 100 + b.effectiveMonth - (a.effectiveYear * 100 + a.effectiveMonth));

  if (eligible.length > 0) {
    return eligible[0];
  }

  return {
    id: 'default',
    uid,
    effectiveYear: year,
    effectiveMonth: month,
    company: fallbackCompany || DEFAULT_CONFIG.company,
    designerName: fallbackDesigner || '',
    supervisorName: fallbackSupervisor || '',
    monthlySalary: DEFAULT_CONFIG.monthlySalary,
    monthlyTarget: DEFAULT_CONFIG.monthlyTarget,
    dailyTarget: DEFAULT_CONFIG.dailyTarget,
    workingDays: DEFAULT_CONFIG.workingDays,
    offDays: DEFAULT_CONFIG.offDays,
    cycleDays: DEFAULT_CONFIG.cycleDays,
    notes: 'Konfigurasi standar Belma Beauty',
  };
}

/**
 * Computes proportional regular salary with full internal floating-point precision:
 * regularSalary = round(min(completedDesigns, targetDesigns) * (targetSalary / targetDesigns))
 * Guarantees 52 -> Rp2.300.000, 40 -> Rp1.769.231, 30 -> Rp1.326.923, 20 -> Rp884.615.
 */
export function calculateRegularSalary(
  completedDesigns: number,
  targetDesigns: number,
  targetSalary: number,
): { exactRatePerDesign: number; regularSalary: number; countableDesigns: number } {
  const safeTarget = Math.max(1, targetDesigns);
  const safeTargetSalary = Math.max(0, targetSalary);
  const exactRatePerDesign = safeTargetSalary / safeTarget;
  const countableDesigns = Math.min(Math.max(0, completedDesigns), safeTarget);
  const regularSalary = Math.max(0, Math.round(countableDesigns * exactRatePerDesign));
  return { exactRatePerDesign, regularSalary, countableDesigns };
}

/**
 * Computes complete monthly metrics from Firestore records.
 * Critically ensures each unique Project ID is counted EXACTLY ONCE per month
 * (revisions on the same project never double-count as additional designs).
 */
export function computeMonthlyMetrics(params: {
  uid: string;
  year: number;
  month: number;
  projects: Project[];
  activities: Activity[];
  optionalFees: OptionalFee[];
  schedules: WorkSchedule[];
  settings: SettingRule[];
  company?: string;
  designerName?: string;
  supervisorName?: string;
  frozenReport?: {
    targetDesigns: number;
    targetSalary: number;
    regularSalary?: number;
  } | null;
}): MonthlyMetrics {
  const {
    uid,
    year,
    month,
    projects,
    activities,
    optionalFees,
    schedules,
    settings,
    company,
    designerName,
    supervisorName,
    frozenReport,
  } = params;

  const prefix = getMonthPrefix(year, month);
  const effectiveSetting = getEffectiveSetting(
    settings,
    year,
    month,
    uid,
    company,
    designerName,
    supervisorName,
  );

  const targetDesigns = frozenReport?.targetDesigns ?? effectiveSetting.monthlyTarget;
  const targetSalary = frozenReport?.targetSalary ?? effectiveSetting.monthlySalary;

  // Activities strictly within the selected month
  const monthActivities = activities
    .filter((a) => a.date.startsWith(prefix))
    .sort((a, b) => a.date.localeCompare(b.date));

  // Group month activities by projectId
  const actsByProject = new Map<string, Activity[]>();
  for (const act of monthActivities) {
    const existing = actsByProject.get(act.projectId) ?? [];
    existing.push(act);
    actsByProject.set(act.projectId, existing);
  }

  // Unique projects relevant to this month:
  // 1) have at least one activity in this month
  // 2) created in this month
  // 3) completed in this month
  const relevantProjectMap = new Map<string, Project>();
  for (const p of projects) {
    if (
      actsByProject.has(p.id) ||
      p.dateCreated.startsWith(prefix) ||
      (p.completedAt && p.completedAt.startsWith(prefix))
    ) {
      relevantProjectMap.set(p.id, p);
    }
  }

  const projectItems: MonthlyProjectSummaryItem[] = [];
  for (const project of relevantProjectMap.values()) {
    const acts = actsByProject.get(project.id) ?? [];
    const lastAct = acts[acts.length - 1];

    let monthStatus: ProjectStatus;
    if (project.completedAt && project.completedAt.startsWith(prefix) && project.currentStatus === 'Selesai') {
      monthStatus = 'Selesai';
    } else if (lastAct) {
      // If the project was completed in a *different* future/past month, don't falsely mark it completed here
      if (lastAct.status === 'Selesai') {
        if (!project.completedAt || project.completedAt.startsWith(prefix)) {
          monthStatus = 'Selesai';
        } else {
          monthStatus = 'Dalam Proses';
        }
      } else {
        monthStatus = lastAct.status;
      }
    } else {
      monthStatus = project.completedAt && !project.completedAt.startsWith(prefix) ? 'Dalam Proses' : project.currentStatus;
    }

    const lastReason =
      acts
        .slice()
        .reverse()
        .find((a) => a.incompleteReason?.trim())?.incompleteReason ||
      project.revisionNotes ||
      '';

    projectItems.push({
      project,
      monthStatus,
      monthActivityCount: acts.length,
      lastActivityDate: lastAct?.date || (project.completedAt?.startsWith(prefix) ? project.completedAt : project.dateCreated),
      lastReason,
      activitiesInMonth: acts,
    });
  }

  // Sort project items by last activity date descending
  projectItems.sort((a, b) => b.lastActivityDate.localeCompare(a.lastActivityDate));

  const completedItems = projectItems.filter((i) => i.monthStatus === 'Selesai');
  const incompleteItems = projectItems.filter((i) => i.monthStatus !== 'Selesai');

  const completedCount = completedItems.length;
  const inProgressCount = projectItems.filter((i) => i.monthStatus === 'Dalam Proses').length;
  const revisionCount = projectItems.filter((i) => i.monthStatus === 'Revisi').length;
  const uncompletedCount = projectItems.filter((i) => i.monthStatus === 'Tidak Dikerjakan').length;

  const shortfallCount = Math.max(0, targetDesigns - completedCount);
  const achievementPercentage = targetDesigns > 0 ? (completedCount / targetDesigns) * 100 : 0;

  const { exactRatePerDesign, regularSalary } = calculateRegularSalary(
    completedCount,
    targetDesigns,
    targetSalary,
  );

  // Optional fees for the selected month
  const monthFees = optionalFees.filter((f) => f.workDate.startsWith(prefix));
  const approvedOptionalFee = monthFees
    .filter((f) => f.approvalStatus === 'Disetujui')
    .reduce((acc, f) => acc + Math.max(0, Math.round(f.totalFee)), 0);
  const paidOptionalFee = monthFees
    .filter((f) => f.approvalStatus === 'Sudah Dibayarkan')
    .reduce((acc, f) => acc + Math.max(0, Math.round(f.totalFee)), 0);
  const pendingOptionalFee = monthFees
    .filter((f) => f.approvalStatus === 'Menunggu Persetujuan')
    .reduce((acc, f) => acc + Math.max(0, Math.round(f.totalFee)), 0);
  const draftOptionalFee = monthFees
    .filter((f) => f.approvalStatus === 'Draft')
    .reduce((acc, f) => acc + Math.max(0, Math.round(f.totalFee)), 0);
  const rejectedOptionalFee = monthFees
    .filter((f) => f.approvalStatus === 'Ditolak')
    .reduce((acc, f) => acc + Math.max(0, Math.round(f.totalFee)), 0);

  // Only Disetujui (approved & unpaid) is added to monthly salary report.
  // Sudah Dibayarkan is neither added to nor subtracted from monthly salary total.
  const totalOptionalFeeCounted = Math.max(0, approvedOptionalFee);
  const totalIncome = Math.max(0, Math.max(0, regularSalary) + totalOptionalFeeCounted);

  // Daily breakdown across actual days of the calendar month
  const daysInMonth = getDaysInMonth(year, month);
  const scheduleByDate = new Map<string, WorkSchedule>();
  for (const s of schedules) {
    if (s.date.startsWith(prefix)) {
      scheduleByDate.set(s.date, s);
    }
  }

  let activeDays = 0;
  let holidayDays = 0;
  let noActivityWorkDays = 0;
  const dailyCounts: MonthlyMetrics['dailyCounts'] = [];

  for (let day = 1; day <= daysInMonth; day++) {
    const date = makeDateStr(year, month, day);
    const dayActs = monthActivities.filter((a) => a.date === date);
    const sched = scheduleByDate.get(date);
    const isHoliday = sched?.dayType === 'Hari Libur' || sched?.dayType === 'Hari Libur Khusus';
    const isNoAssign = sched?.dayType === 'Tanpa Penugasan';

    if (dayActs.length > 0) activeDays++;
    if (isHoliday) holidayDays++;
    if (dayActs.length === 0 && !isHoliday && !isNoAssign) noActivityWorkDays++;

    dailyCounts.push({
      day,
      date,
      total: dayActs.length,
      selesai: dayActs.filter((a) => a.status === 'Selesai').length,
      proses: dayActs.filter((a) => a.status === 'Dalam Proses').length,
      revisi: dayActs.filter((a) => a.status === 'Revisi').length,
      tidakDikerjakan: dayActs.filter((a) => a.status === 'Tidak Dikerjakan').length,
    });
  }

  return {
    month,
    year,
    effectiveSetting,
    targetDesigns,
    dailyTarget: effectiveSetting.dailyTarget,
    workingDaysTarget: effectiveSetting.workingDays,
    offDaysTarget: effectiveSetting.offDays,
    cycleDays: effectiveSetting.cycleDays,
    targetSalary,
    exactRatePerDesign,
    completedCount,
    inProgressCount,
    revisionCount,
    uncompletedCount,
    shortfallCount,
    achievementPercentage,
    regularSalary,
    approvedOptionalFee,
    paidOptionalFee,
    pendingOptionalFee,
    draftOptionalFee,
    rejectedOptionalFee,
    totalOptionalFeeCounted,
    totalIncome,
    activeDays,
    holidayDays,
    noActivityWorkDays,
    projectItems,
    completedItems,
    incompleteItems,
    dailyCounts,
  };
}

export function getStatusColorClasses(status: ProjectStatus): {
  text: string;
  bg: string;
  dot: string;
  border: string;
  calBg: string;
} {
  switch (status) {
    case 'Selesai':
      return {
        text: 'text-[#1F6A4A]',
        bg: 'bg-[#E9F5EE]',
        dot: 'bg-[#2E8B5F]',
        border: 'border-[#BFE0CD]',
        calBg: 'bg-[#ECF6F0] border-[#C7E3D2]',
      };
    case 'Dalam Proses':
      return {
        text: 'text-[#8F6510]',
        bg: 'bg-[#FDF5DE]',
        dot: 'bg-[#D69E2E]',
        border: 'border-[#F0D999]',
        calBg: 'bg-[#FEF8E7] border-[#F0DC9E]',
      };
    case 'Revisi':
      return {
        text: 'text-[#A64F1B]',
        bg: 'bg-[#FDEEE4]',
        dot: 'bg-[#DD6B20]',
        border: 'border-[#F3C8AC]',
        calBg: 'bg-[#FEF1E8] border-[#F2CCB2]',
      };
    case 'Tidak Dikerjakan':
      return {
        text: 'text-[#992C2C]',
        bg: 'bg-[#FCEAEA]',
        dot: 'bg-[#C53030]',
        border: 'border-[#EBBFBF]',
        calBg: 'bg-[#FDEEEE] border-[#ECC5C5]',
      };
  }
}

export function sanitizeFilenamePart(text: string): string {
  return (text || 'Designer')
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^a-zA-Z0-9_-]/g, '');
}
