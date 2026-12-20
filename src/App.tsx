import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { auth, formatFriendlyFirebaseError, testConnection } from './lib/firebase';
import {
  fetchAllActivities,
  fetchAllMonthlyReports,
  fetchAllOptionalFees,
  fetchAllProjects,
  fetchAllSettings,
  fetchAllWorkSchedules,
  fetchProjectStatusHistory,
  fetchUserProfile,
  saveUserProfile,
} from './lib/firestoreService';
import {
  Activity,
  AppRoute,
  DEFAULT_CONFIG,
  MonthlyReport,
  OptionalFee,
  Project,
  ProjectStatusHistory,
  SettingRule,
  UserProfile,
  WorkSchedule,
} from './types';
import { buildReportId, computeMonthlyMetrics } from './utils/calculations';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthScreen } from './components/AuthScreen';
import { AppShell } from './components/AppShell';
import { DashboardPage } from './pages/DashboardPage';
import { ActivityInputPage } from './pages/ActivityInputPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { CalendarPage } from './pages/CalendarPage';
import { MonthlyReportPage } from './pages/MonthlyReportPage';
import { IncomePage } from './pages/IncomePage';
import { ProfilePage } from './pages/ProfilePage';

function BelmaApp() {
  const now = new Date();
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [verifiedTick, setVerifiedTick] = useState(0);

  const [route, setRoute] = useState<AppRoute>('dashboard');
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [focusDate, setFocusDate] = useState<string | undefined>(undefined);

  const [loadingData, setLoadingData] = useState(false);
  const [globalError, setGlobalError] = useState('');

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<SettingRule[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [statusHistory, setStatusHistory] = useState<ProjectStatusHistory[]>([]);
  const [optionalFees, setOptionalFees] = useState<OptionalFee[]>([]);
  const [schedules, setSchedules] = useState<WorkSchedule[]>([]);
  const [reports, setReports] = useState<MonthlyReport[]>([]);

  // Initial Firestore connectivity validation
  useEffect(() => {
    void testConnection();
  }, []);

  // Auth readiness gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (!currentUser) {
        setProfile(null);
        setSettings([]);
        setProjects([]);
        setActivities([]);
        setStatusHistory([]);
        setOptionalFees([]);
        setSchedules([]);
        setReports([]);
      }
    });
    return unsub;
  }, [verifiedTick]);

  const uid = user?.emailVerified ? user.uid : undefined;

  const loadAllData = useCallback(async () => {
    if (!uid || !user) return;
    setLoadingData(true);
    setGlobalError('');
    try {
      await auth.authStateReady();
      await user.getIdToken(false);
      let userProfile = await fetchUserProfile(uid);
      if (!userProfile) {
        const defaultProfile = {
          fullName: user.displayName || user.email?.split('@')[0] || 'Graphic Designer',
          email: user.email || '',
          position: DEFAULT_CONFIG.position,
          department: DEFAULT_CONFIG.department,
          company: DEFAULT_CONFIG.company,
          supervisorName: '',
          startDate: '',
        };
        await saveUserProfile(uid, defaultProfile, true);
        userProfile = { uid, ...defaultProfile };
      }

      const [
        fetchedSettings,
        fetchedProjects,
        fetchedActivities,
        fetchedHistory,
        fetchedFees,
        fetchedSchedules,
        fetchedReports,
      ] = await Promise.all([
        fetchAllSettings(uid),
        fetchAllProjects(uid),
        fetchAllActivities(uid),
        fetchProjectStatusHistory(uid),
        fetchAllOptionalFees(uid),
        fetchAllWorkSchedules(uid),
        fetchAllMonthlyReports(uid),
      ]);

      setProfile(userProfile);
      setSettings(fetchedSettings);
      setProjects(fetchedProjects);
      setActivities(fetchedActivities);
      setStatusHistory(fetchedHistory);
      setOptionalFees(fetchedFees);
      setSchedules(fetchedSchedules);
      setReports(fetchedReports);
    } catch (err) {
      setGlobalError(formatFriendlyFirebaseError(err));
    } finally {
      setLoadingData(false);
    }
  }, [uid, user]);

  useEffect(() => {
    if (uid) {
      void loadAllData();
    }
  }, [uid, loadAllData]);

  const savedReport = useMemo(() => {
    if (!uid) return null;
    const id = buildReportId(uid, year, month);
    return reports.find((r) => r.id === id) || null;
  }, [reports, uid, year, month]);

  const metrics = useMemo(() => {
    return computeMonthlyMetrics({
      uid: uid || 'guest',
      year,
      month,
      projects,
      activities,
      optionalFees,
      schedules,
      settings,
      company: profile?.company,
      designerName: profile?.fullName,
      supervisorName: profile?.supervisorName,
      frozenReport:
        savedReport &&
        (savedReport.reportStatus === 'Finalized' || savedReport.reportStatus === 'Exported')
          ? {
              targetDesigns: savedReport.targetDesigns,
              targetSalary: savedReport.targetSalary,
              regularSalary: savedReport.regularSalary,
            }
          : null,
    });
  }, [uid, year, month, projects, activities, optionalFees, schedules, settings, profile, savedReport]);

  const handleNavigate = (nextRoute: AppRoute, dateStr?: string) => {
    setFocusDate(dateStr);
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleLogout = async () => {
    await signOut(auth);
    setRoute('dashboard');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center">
        <div className="text-center space-y-2">
          <p className="font-display text-2xl font-semibold text-[#2C2623]">Belma Beauty</p>
          <p className="text-xs text-[#70645D]">Menyiapkan ruang kerja...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  if (!user.emailVerified) {
    return (
      <AuthScreen
        unverifiedUser={user}
        onVerified={() => setVerifiedTick((v) => v + 1)}
      />
    );
  }

  return (
    <AppShell
      route={route}
      onNavigate={(r) => handleNavigate(r)}
      month={month}
      year={year}
      onPeriodChange={(m, y) => {
        setMonth(m);
        setYear(y);
      }}
      profile={profile}
      onLogout={handleLogout}
    >
      {globalError && (
        <div className="mb-5 p-4 rounded-xl bg-[#FCEAEA] border border-[#EBBFBF] text-xs text-[#992C2C] flex items-center justify-between gap-4">
          <span>{globalError}</span>
          <button
            onClick={() => void loadAllData()}
            className="font-semibold underline shrink-0 cursor-pointer"
          >
            Coba lagi
          </button>
        </div>
      )}

      {route === 'dashboard' && (
        <DashboardPage
          metrics={metrics}
          activities={activities}
          schedules={schedules}
          designerName={profile?.fullName || user.displayName || 'Designer'}
          loading={loadingData}
          onNavigate={handleNavigate}
        />
      )}

      {route === 'input' && (
        <ActivityInputPage
          uid={user.uid}
          month={month}
          year={year}
          initialDate={focusDate}
          projects={projects}
          activities={activities}
          statusHistory={statusHistory}
          onRefresh={loadAllData}
        />
      )}

      {route === 'projects' && (
        <ProjectsPage
          uid={user.uid}
          projects={projects}
          activities={activities}
          statusHistory={statusHistory}
          onRefresh={loadAllData}
        />
      )}

      {route === 'calendar' && (
        <CalendarPage
          uid={user.uid}
          month={month}
          year={year}
          initialSelectedDate={focusDate}
          activities={activities}
          schedules={schedules}
          onRefresh={loadAllData}
          onAddActivityForDate={(d) => handleNavigate('input', d)}
        />
      )}

      {route === 'report' && (
        <MonthlyReportPage
          uid={user.uid}
          profile={profile}
          metrics={metrics}
          activities={activities}
          optionalFees={optionalFees}
          schedules={schedules}
          savedReport={savedReport}
          onRefresh={loadAllData}
        />
      )}

      {route === 'income' && (
        <IncomePage
          uid={user.uid}
          metrics={metrics}
          optionalFees={optionalFees}
          defaultSupervisorName={profile?.supervisorName || ''}
          onRefresh={loadAllData}
        />
      )}

      {route === 'profile' && (
        <ProfilePage
          uid={user.uid}
          email={user.email || ''}
          profile={profile}
          settings={settings}
          selectedMonth={month}
          selectedYear={year}
          onRefresh={loadAllData}
          onLogout={handleLogout}
        />
      )}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BelmaApp />
    </ErrorBoundary>
  );
}
