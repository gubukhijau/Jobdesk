import type { Timestamp } from 'firebase/firestore/lite';

export type ProjectStatus = 'Selesai' | 'Dalam Proses' | 'Revisi' | 'Tidak Dikerjakan';

export type DesignCategory =
  | 'Social Media Feed'
  | 'Instagram Story'
  | 'Banner'
  | 'Poster'
  | 'Flyer'
  | 'Brosur'
  | 'Product Promotion'
  | 'Campaign Design'
  | 'Packaging Design'
  | 'Logo & Branding'
  | 'Marketing Material'
  | 'Other';

export type OptionalFeeStatus =
  | 'Draft'
  | 'Menunggu Persetujuan'
  | 'Disetujui'
  | 'Ditolak'
  | 'Sudah Dibayarkan';

export type WorkDayType =
  | 'Hari Kerja'
  | 'Hari Libur'
  | 'Hari Libur Khusus'
  | 'Tanpa Penugasan';

export type ReportStatus = 'Draft' | 'Ready to Submit' | 'Finalized' | 'Exported';

export const DESIGN_CATEGORIES: DesignCategory[] = [
  'Social Media Feed',
  'Instagram Story',
  'Banner',
  'Poster',
  'Flyer',
  'Brosur',
  'Product Promotion',
  'Campaign Design',
  'Packaging Design',
  'Logo & Branding',
  'Marketing Material',
  'Other',
];

export const PROJECT_STATUSES: ProjectStatus[] = [
  'Selesai',
  'Dalam Proses',
  'Revisi',
  'Tidak Dikerjakan',
];

export const OPTIONAL_FEE_STATUSES: OptionalFeeStatus[] = [
  'Draft',
  'Menunggu Persetujuan',
  'Disetujui',
  'Ditolak',
  'Sudah Dibayarkan',
];

export const WORK_DAY_TYPES: WorkDayType[] = [
  'Hari Kerja',
  'Hari Libur',
  'Hari Libur Khusus',
  'Tanpa Penugasan',
];

export const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export const DAY_NAMES_SHORT_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  position: string;
  department: string;
  company: string;
  supervisorName: string;
  startDate: string; // YYYY-MM-DD or ""
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SettingRule {
  id: string;
  uid: string;
  effectiveYear: number;
  effectiveMonth: number; // 1..12
  company: string;
  designerName: string;
  supervisorName: string;
  monthlySalary: number;
  monthlyTarget: number;
  dailyTarget: number;
  workingDays: number;
  offDays: number;
  cycleDays: number;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Project {
  id: string;
  uid: string;
  projectName: string;
  category: DesignCategory;
  description: string;
  currentStatus: ProjectStatus;
  dateCreated: string; // YYYY-MM-DD
  completedAt: string; // YYYY-MM-DD or ""
  revisionNotes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Activity {
  id: string;
  uid: string;
  projectId: string;
  projectName: string;
  date: string; // YYYY-MM-DD
  month: number; // 1..12
  year: number;
  description: string;
  category: DesignCategory;
  status: ProjectStatus;
  notes: string;
  incompleteReason: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ProjectStatusHistory {
  id: string;
  uid: string;
  projectId: string;
  previousStatus: string;
  newStatus: ProjectStatus;
  reason: string;
  timestamp?: Timestamp;
}

export interface OptionalFee {
  id: string;
  uid: string;
  workName: string;
  workDate: string; // YYYY-MM-DD
  month: number;
  year: number;
  description: string;
  feeAmount: number;
  quantity: number;
  totalFee: number;
  approvalStatus: OptionalFeeStatus;
  supervisorName: string;
  approvalNotes: string;
  approvedAt: string;
  paidAt: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface WorkSchedule {
  id: string;
  uid: string;
  date: string; // YYYY-MM-DD
  month: number;
  year: number;
  dayType: WorkDayType;
  notes: string;
  updatedAt?: Timestamp;
}

export interface MonthlyReport {
  id: string;
  uid: string;
  month: number;
  year: number;
  targetDesigns: number;
  completedDesigns: number;
  inProgressDesigns: number;
  revisionDesigns: number;
  uncompletedDesigns: number;
  targetSalary: number;
  salaryPerDesign: number;
  regularSalary: number;
  optionalFeeTotal: number;
  paidOptionalFeeTotal: number;
  totalIncome: number;
  achievementPercentage: number;
  designerName: string;
  position: string;
  department: string;
  company: string;
  supervisorName: string;
  achievements: string;
  obstacles: string;
  unfinishedWork: string;
  nextMonthPlan: string;
  supervisorNotes: string;
  reportStatus: ReportStatus;
  finalizedAt: string;
  reopenCount: number;
  lastReopenReason: string;
  lastReopenedAt: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ReportAuditLog {
  id: string;
  uid: string;
  action: string;
  reason: string;
  timestamp?: Timestamp;
}

export type AppRoute =
  | 'dashboard'
  | 'input'
  | 'projects'
  | 'calendar'
  | 'report'
  | 'income'
  | 'profile';

export interface MonthlyProjectSummaryItem {
  project: Project;
  monthStatus: ProjectStatus;
  monthActivityCount: number;
  lastActivityDate: string;
  lastReason: string;
  activitiesInMonth: Activity[];
}

export interface MonthlyMetrics {
  month: number;
  year: number;
  effectiveSetting: SettingRule;
  targetDesigns: number;
  dailyTarget: number;
  workingDaysTarget: number;
  offDaysTarget: number;
  cycleDays: number;
  targetSalary: number;
  exactRatePerDesign: number;
  completedCount: number;
  inProgressCount: number;
  revisionCount: number;
  uncompletedCount: number;
  shortfallCount: number;
  achievementPercentage: number;
  regularSalary: number;
  approvedOptionalFee: number;
  paidOptionalFee: number;
  pendingOptionalFee: number;
  draftOptionalFee: number;
  rejectedOptionalFee: number;
  totalOptionalFeeCounted: number;
  totalIncome: number;
  activeDays: number;
  holidayDays: number;
  noActivityWorkDays: number;
  projectItems: MonthlyProjectSummaryItem[];
  completedItems: MonthlyProjectSummaryItem[];
  incompleteItems: MonthlyProjectSummaryItem[];
  dailyCounts: Array<{ day: number; date: string; total: number; selesai: number; proses: number; revisi: number; tidakDikerjakan: number }>;
}

export const DEFAULT_CONFIG = {
  company: 'Belma Beauty',
  position: 'Graphic Designer',
  department: 'Creative / Design',
  monthlySalary: 2300000,
  monthlyTarget: 52,
  dailyTarget: 2,
  workingDays: 26,
  offDays: 4,
  cycleDays: 30,
};
