import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore/lite';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  Activity,
  DEFAULT_CONFIG,
  DesignCategory,
  MonthlyReport,
  OptionalFee,
  OptionalFeeStatus,
  Project,
  ProjectStatus,
  ProjectStatusHistory,
  ReportAuditLog,
  ReportStatus,
  SettingRule,
  UserProfile,
  WorkDayType,
  WorkSchedule,
} from '../types';
import { buildReportId, buildScheduleId, generateId, parseYearMonth } from '../utils/calculations';

// --- USER PROFILE ---

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfile(
  uid: string,
  profile: Omit<UserProfile, 'uid' | 'createdAt' | 'updatedAt'>,
  isNew: boolean,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    if (isNew) {
      await setDoc(ref, {
        uid,
        fullName: profile.fullName.trim().slice(0, 120) || 'Graphic Designer',
        email: profile.email.trim().slice(0, 160),
        position: profile.position.trim().slice(0, 100) || DEFAULT_CONFIG.position,
        department: profile.department.trim().slice(0, 100) || DEFAULT_CONFIG.department,
        company: profile.company.trim().slice(0, 100) || DEFAULT_CONFIG.company,
        supervisorName: profile.supervisorName.trim().slice(0, 120),
        startDate: profile.startDate || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        fullName: profile.fullName.trim().slice(0, 120) || 'Graphic Designer',
        email: profile.email.trim().slice(0, 160),
        position: profile.position.trim().slice(0, 100) || DEFAULT_CONFIG.position,
        department: profile.department.trim().slice(0, 100) || DEFAULT_CONFIG.department,
        company: profile.company.trim().slice(0, 100) || DEFAULT_CONFIG.company,
        supervisorName: profile.supervisorName.trim().slice(0, 120),
        startDate: profile.startDate || '',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

// --- SETTINGS HISTORY ---

export async function fetchAllSettings(uid: string): Promise<SettingRule[]> {
  const path = 'settingsHistory';
  try {
    const q = query(collection(db, path), where('uid', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as SettingRule);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveSettingRule(
  uid: string,
  payload: {
    effectiveYear: number;
    effectiveMonth: number;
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
  },
): Promise<string> {
  const id = `cfg_${uid.slice(0, 12)}_${payload.effectiveYear}_${String(payload.effectiveMonth).padStart(2, '0')}`;
  const path = `settingsHistory/${id}`;
  try {
    const ref = doc(db, 'settingsHistory', id);
    const existing = await getDoc(ref);
    const cleanData = {
      effectiveYear: Math.round(payload.effectiveYear),
      effectiveMonth: Math.round(payload.effectiveMonth),
      company: payload.company.trim().slice(0, 100) || DEFAULT_CONFIG.company,
      designerName: payload.designerName.trim().slice(0, 120),
      supervisorName: payload.supervisorName.trim().slice(0, 120),
      monthlySalary: Math.max(1, Math.round(payload.monthlySalary)),
      monthlyTarget: Math.max(1, Math.min(500, Math.round(payload.monthlyTarget))),
      dailyTarget: Math.max(1, Math.min(50, Math.round(payload.dailyTarget))),
      workingDays: Math.max(1, Math.min(31, Math.round(payload.workingDays))),
      offDays: Math.max(0, Math.min(31, Math.round(payload.offDays))),
      cycleDays: Math.max(1, Math.min(31, Math.round(payload.cycleDays))),
      notes: payload.notes.trim().slice(0, 500),
      updatedAt: serverTimestamp(),
    };
    if (existing.exists()) {
      await updateDoc(ref, cleanData);
    } else {
      await setDoc(ref, {
        id,
        uid,
        ...cleanData,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- PROJECTS ---

export async function fetchAllProjects(uid: string): Promise<Project[]> {
  const path = 'projects';
  try {
    const q = query(collection(db, path), where('uid', '==', uid), limit(500));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Project);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchProjectStatusHistory(uid: string, projectId?: string): Promise<ProjectStatusHistory[]> {
  const path = 'projectStatusHistory';
  try {
    const q = projectId
      ? query(collection(db, path), where('uid', '==', uid), where('projectId', '==', projectId), limit(100))
      : query(collection(db, path), where('uid', '==', uid), limit(300));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ProjectStatusHistory);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createProject(
  uid: string,
  payload: {
    projectName: string;
    category: DesignCategory;
    description: string;
    currentStatus: ProjectStatus;
    dateCreated: string;
    completedAt?: string;
    revisionNotes?: string;
  },
): Promise<string> {
  const id = generateId('prj');
  const path = `projects/${id}`;
  try {
    const batch = writeBatch(db);
    const projectRef = doc(db, 'projects', id);
    batch.set(projectRef, {
      id,
      uid,
      projectName: payload.projectName.trim().slice(0, 160),
      category: payload.category,
      description: payload.description.trim().slice(0, 1000),
      currentStatus: payload.currentStatus,
      dateCreated: payload.dateCreated,
      completedAt:
        payload.currentStatus === 'Selesai'
          ? payload.completedAt || payload.dateCreated
          : '',
      revisionNotes: (payload.revisionNotes || '').trim().slice(0, 1000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const histId = generateId('hist');
    batch.set(doc(db, 'projectStatusHistory', histId), {
      id: histId,
      uid,
      projectId: id,
      previousStatus: 'Baru',
      newStatus: payload.currentStatus,
      reason: 'Project dibuat',
      timestamp: serverTimestamp(),
    });
    await batch.commit();
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProjectWithHistory(
  uid: string,
  project: Project,
  updates: {
    projectName: string;
    category: DesignCategory;
    description: string;
    currentStatus: ProjectStatus;
    dateCreated: string;
    completedAt: string;
    revisionNotes: string;
  },
  statusReason?: string,
): Promise<void> {
  const path = `projects/${project.id}`;
  try {
    const batch = writeBatch(db);
    const projectRef = doc(db, 'projects', project.id);
    const completedAt =
      updates.currentStatus === 'Selesai'
        ? updates.completedAt || project.completedAt || updates.dateCreated
        : '';

    batch.update(projectRef, {
      projectName: updates.projectName.trim().slice(0, 160),
      category: updates.category,
      description: updates.description.trim().slice(0, 1000),
      currentStatus: updates.currentStatus,
      dateCreated: updates.dateCreated,
      completedAt,
      revisionNotes: updates.revisionNotes.trim().slice(0, 1000),
      updatedAt: serverTimestamp(),
    });

    if (project.currentStatus !== updates.currentStatus) {
      const histId = generateId('hist');
      batch.set(doc(db, 'projectStatusHistory', histId), {
        id: histId,
        uid,
        projectId: project.id,
        previousStatus: project.currentStatus,
        newStatus: updates.currentStatus,
        reason: (statusReason || 'Perubahan status project').trim().slice(0, 500),
        timestamp: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProject(projectId: string): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    await deleteDoc(doc(db, 'projects', projectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- ACTIVITIES ---

export async function fetchAllActivities(uid: string): Promise<Activity[]> {
  const path = 'activities';
  try {
    const q = query(collection(db, path), where('uid', '==', uid), limit(500));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Activity);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Logs a daily activity.
 * If existingProject is supplied, updates that project's status & records history (NO duplicate project created!).
 * If existingProject is null, creates a brand new unique project + activity + initial history atomically.
 */
export async function saveDailyActivity(
  uid: string,
  payload: {
    existingProject: Project | null;
    projectName: string;
    date: string;
    category: DesignCategory;
    description: string;
    status: ProjectStatus;
    notes: string;
    incompleteReason: string;
  },
): Promise<{ activityId: string; projectId: string }> {
  const { year, month } = parseYearMonth(payload.date);
  const activityId = generateId('act');
  const projectId = payload.existingProject ? payload.existingProject.id : generateId('prj');
  const path = `activities/${activityId}`;

  try {
    const batch = writeBatch(db);

    if (!payload.existingProject) {
      batch.set(doc(db, 'projects', projectId), {
        id: projectId,
        uid,
        projectName: payload.projectName.trim().slice(0, 160),
        category: payload.category,
        description: payload.description.trim().slice(0, 1000),
        currentStatus: payload.status,
        dateCreated: payload.date,
        completedAt: payload.status === 'Selesai' ? payload.date : '',
        revisionNotes: payload.status === 'Revisi' ? payload.notes.trim().slice(0, 1000) : '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const histId = generateId('hist');
      batch.set(doc(db, 'projectStatusHistory', histId), {
        id: histId,
        uid,
        projectId,
        previousStatus: 'Baru',
        newStatus: payload.status,
        reason: (payload.incompleteReason || 'Aktivitas harian pertama dicatat').trim().slice(0, 500),
        timestamp: serverTimestamp(),
      });
    } else {
      const prev = payload.existingProject;
      const newRevisionNotes =
        payload.status === 'Revisi'
          ? (payload.notes || payload.incompleteReason || prev.revisionNotes).trim().slice(0, 1000)
          : prev.revisionNotes;
      const completedAt =
        payload.status === 'Selesai'
          ? payload.date
          : prev.currentStatus === 'Selesai' && payload.status === 'Revisi'
            ? ''
            : prev.completedAt;

      batch.update(doc(db, 'projects', projectId), {
        projectName: payload.projectName.trim().slice(0, 160),
        category: payload.category,
        description: payload.description.trim().slice(0, 1000) || prev.description,
        currentStatus: payload.status,
        dateCreated: prev.dateCreated,
        completedAt,
        revisionNotes: newRevisionNotes,
        updatedAt: serverTimestamp(),
      });

      if (prev.currentStatus !== payload.status) {
        const histId = generateId('hist');
        batch.set(doc(db, 'projectStatusHistory', histId), {
          id: histId,
          uid,
          projectId,
          previousStatus: prev.currentStatus,
          newStatus: payload.status,
          reason: (payload.incompleteReason || payload.notes || `Update aktivitas tanggal ${payload.date}`)
            .trim()
            .slice(0, 500),
          timestamp: serverTimestamp(),
        });
      }
    }

    batch.set(doc(db, 'activities', activityId), {
      id: activityId,
      uid,
      projectId,
      projectName: payload.projectName.trim().slice(0, 160),
      date: payload.date,
      month,
      year,
      description: payload.description.trim().slice(0, 1000),
      category: payload.category,
      status: payload.status,
      notes: payload.notes.trim().slice(0, 1000),
      incompleteReason: payload.incompleteReason.trim().slice(0, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return { activityId, projectId };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDailyActivity(
  uid: string,
  activity: Activity,
  linkedProject: Project | undefined,
  updates: {
    projectName: string;
    date: string;
    category: DesignCategory;
    description: string;
    status: ProjectStatus;
    notes: string;
    incompleteReason: string;
  },
): Promise<void> {
  const { year, month } = parseYearMonth(updates.date);
  const path = `activities/${activity.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'activities', activity.id), {
      projectName: updates.projectName.trim().slice(0, 160),
      date: updates.date,
      month,
      year,
      description: updates.description.trim().slice(0, 1000),
      category: updates.category,
      status: updates.status,
      notes: updates.notes.trim().slice(0, 1000),
      incompleteReason: updates.incompleteReason.trim().slice(0, 500),
      updatedAt: serverTimestamp(),
    });

    if (linkedProject) {
      const completedAt =
        updates.status === 'Selesai'
          ? updates.date
          : linkedProject.currentStatus === 'Selesai'
            ? ''
            : linkedProject.completedAt;

      batch.update(doc(db, 'projects', linkedProject.id), {
        projectName: updates.projectName.trim().slice(0, 160),
        category: updates.category,
        description: updates.description.trim().slice(0, 1000) || linkedProject.description,
        currentStatus: updates.status,
        dateCreated: linkedProject.dateCreated,
        completedAt,
        revisionNotes:
          updates.status === 'Revisi'
            ? (updates.notes || updates.incompleteReason || linkedProject.revisionNotes).trim().slice(0, 1000)
            : linkedProject.revisionNotes,
        updatedAt: serverTimestamp(),
      });

      if (linkedProject.currentStatus !== updates.status) {
        const histId = generateId('hist');
        batch.set(doc(db, 'projectStatusHistory', histId), {
          id: histId,
          uid,
          projectId: linkedProject.id,
          previousStatus: linkedProject.currentStatus,
          newStatus: updates.status,
          reason: (updates.incompleteReason || updates.notes || 'Edit aktivitas harian').trim().slice(0, 500),
          timestamp: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDailyActivity(activityId: string): Promise<void> {
  const path = `activities/${activityId}`;
  try {
    await deleteDoc(doc(db, 'activities', activityId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- OPTIONAL FEES ---

export async function fetchAllOptionalFees(uid: string): Promise<OptionalFee[]> {
  const path = 'optionalFees';
  try {
    const q = query(collection(db, path), where('uid', '==', uid), limit(300));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as OptionalFee);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveOptionalFee(
  uid: string,
  payload: {
    id?: string;
    workName: string;
    workDate: string;
    description: string;
    feeAmount: number;
    quantity: number;
    approvalStatus: OptionalFeeStatus;
    supervisorName: string;
    approvalNotes: string;
    approvedAt: string;
    paidAt: string;
  },
): Promise<string> {
  const id = payload.id || generateId('fee');
  const { year, month } = parseYearMonth(payload.workDate);
  const feeAmount = Math.max(0, Math.round(payload.feeAmount));
  const quantity = Math.max(1, Math.min(1000, Math.round(payload.quantity)));
  const totalFee = feeAmount * quantity;
  const path = `optionalFees/${id}`;

  const clean = {
    workName: payload.workName.trim().slice(0, 160),
    workDate: payload.workDate,
    month,
    year,
    description: payload.description.trim().slice(0, 1000),
    feeAmount,
    quantity,
    totalFee,
    approvalStatus: payload.approvalStatus,
    supervisorName: payload.supervisorName.trim().slice(0, 120),
    approvalNotes: payload.approvalNotes.trim().slice(0, 500),
    approvedAt:
      payload.approvalStatus === 'Disetujui' || payload.approvalStatus === 'Sudah Dibayarkan'
        ? payload.approvedAt || ''
        : '',
    paidAt: payload.approvalStatus === 'Sudah Dibayarkan' ? payload.paidAt || '' : '',
    updatedAt: serverTimestamp(),
  };

  try {
    if (payload.id) {
      await updateDoc(doc(db, 'optionalFees', id), clean);
    } else {
      await setDoc(doc(db, 'optionalFees', id), {
        id,
        uid,
        ...clean,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, payload.id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteOptionalFee(feeId: string): Promise<void> {
  const path = `optionalFees/${feeId}`;
  try {
    await deleteDoc(doc(db, 'optionalFees', feeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- WORK SCHEDULES ---

export async function fetchAllWorkSchedules(uid: string): Promise<WorkSchedule[]> {
  const path = 'workSchedules';
  try {
    const q = query(collection(db, path), where('uid', '==', uid), limit(500));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as WorkSchedule);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertWorkSchedule(
  uid: string,
  date: string,
  dayType: WorkDayType,
  notes: string,
): Promise<string> {
  const id = buildScheduleId(uid, date);
  const { year, month } = parseYearMonth(date);
  const path = `workSchedules/${id}`;
  try {
    const ref = doc(db, 'workSchedules', id);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        month,
        year,
        dayType,
        notes: notes.trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id,
        uid,
        date,
        month,
        year,
        dayType,
        notes: notes.trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteWorkSchedule(scheduleId: string): Promise<void> {
  const path = `workSchedules/${scheduleId}`;
  try {
    await deleteDoc(doc(db, 'workSchedules', scheduleId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- MONTHLY REPORTS & FINALIZATION ---

export async function fetchAllMonthlyReports(uid: string): Promise<MonthlyReport[]> {
  const path = 'monthlyReports';
  try {
    const q = query(collection(db, path), where('uid', '==', uid), limit(120));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as MonthlyReport);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchReportAuditLogs(uid: string, reportId: string): Promise<ReportAuditLog[]> {
  const path = `monthlyReports/${reportId}/auditLogs`;
  try {
    const q = query(collection(db, path), where('uid', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ReportAuditLog);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveMonthlyReportDraft(
  uid: string,
  existingReport: MonthlyReport | null,
  payload: Omit<MonthlyReport, 'id' | 'uid' | 'createdAt' | 'updatedAt' | 'reopenCount' | 'lastReopenReason' | 'lastReopenedAt'>,
): Promise<string> {
  const id = buildReportId(uid, payload.year, payload.month);
  const path = `monthlyReports/${id}`;
  const clean = {
    targetDesigns: Math.max(1, Math.round(payload.targetDesigns)),
    completedDesigns: Math.max(0, Math.round(payload.completedDesigns)),
    inProgressDesigns: Math.max(0, Math.round(payload.inProgressDesigns)),
    revisionDesigns: Math.max(0, Math.round(payload.revisionDesigns)),
    uncompletedDesigns: Math.max(0, Math.round(payload.uncompletedDesigns)),
    targetSalary: Math.max(1, Math.round(payload.targetSalary)),
    salaryPerDesign: payload.salaryPerDesign,
    regularSalary: Math.min(Math.round(payload.regularSalary), Math.round(payload.targetSalary)),
    optionalFeeTotal: Math.max(0, Math.round(payload.optionalFeeTotal)),
    paidOptionalFeeTotal: Math.max(0, Math.round(payload.paidOptionalFeeTotal)),
    totalIncome: Math.max(0, Math.round(payload.totalIncome)),
    achievementPercentage: Number(payload.achievementPercentage.toFixed(2)),
    designerName: payload.designerName.trim().slice(0, 120),
    position: payload.position.trim().slice(0, 100),
    department: payload.department.trim().slice(0, 100),
    company: payload.company.trim().slice(0, 100),
    supervisorName: payload.supervisorName.trim().slice(0, 120),
    achievements: payload.achievements.trim().slice(0, 2000),
    obstacles: payload.obstacles.trim().slice(0, 2000),
    unfinishedWork: payload.unfinishedWork.trim().slice(0, 2000),
    nextMonthPlan: payload.nextMonthPlan.trim().slice(0, 2000),
    supervisorNotes: payload.supervisorNotes.trim().slice(0, 1000),
    reportStatus: payload.reportStatus as ReportStatus,
    finalizedAt: payload.finalizedAt || '',
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    const ref = doc(db, 'monthlyReports', id);
    if (!existingReport) {
      batch.set(ref, {
        id,
        uid,
        month: payload.month,
        year: payload.year,
        ...clean,
        reopenCount: 0,
        lastReopenReason: '',
        lastReopenedAt: '',
        createdAt: serverTimestamp(),
      });
    } else {
      batch.update(ref, clean);
    }

    if (payload.reportStatus === 'Finalized' && existingReport?.reportStatus !== 'Finalized') {
      const logId = generateId('log');
      batch.set(doc(db, 'monthlyReports', id, 'auditLogs', logId), {
        id: logId,
        uid,
        action: 'FINALIZED',
        reason: 'Laporan difinalisasi setelah pemeriksaan kelengkapan data.',
        timestamp: serverTimestamp(),
      });
    }
    await batch.commit();
    return id;
  } catch (error) {
    handleFirestoreError(error, existingReport ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function markReportExported(uid: string, report: MonthlyReport): Promise<void> {
  const path = `monthlyReports/${report.id}`;
  try {
    const batch = writeBatch(db);
    if (report.reportStatus === 'Finalized' || report.reportStatus === 'Exported') {
      batch.update(doc(db, 'monthlyReports', report.id), {
        reportStatus: 'Exported',
        updatedAt: serverTimestamp(),
      });
    }
    const logId = generateId('log');
    batch.set(doc(db, 'monthlyReports', report.id, 'auditLogs', logId), {
      id: logId,
      uid,
      action: 'EXPORTED_PDF',
      reason: 'Dokumen PDF A4 diunduh.',
      timestamp: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function reopenFinalizedReport(
  uid: string,
  report: MonthlyReport,
  reason: string,
): Promise<void> {
  const cleanReason = reason.trim().slice(0, 500);
  if (cleanReason.length < 5) {
    throw new Error('Alasan pembukaan ulang laporan minimal 5 karakter.');
  }
  const path = `monthlyReports/${report.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'monthlyReports', report.id), {
      reportStatus: 'Draft',
      reopenCount: (report.reopenCount || 0) + 1,
      lastReopenReason: cleanReason,
      lastReopenedAt: new Date().toISOString(),
      updatedAt: serverTimestamp(),
    });
    const logId = generateId('log');
    batch.set(doc(db, 'monthlyReports', report.id, 'auditLogs', logId), {
      id: logId,
      uid,
      action: 'REOPENED',
      reason: cleanReason,
      timestamp: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
