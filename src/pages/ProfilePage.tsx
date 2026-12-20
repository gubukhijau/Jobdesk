import React, { useEffect, useState } from 'react';
import { CheckCircle2, LogOut, Save } from 'lucide-react';
import {
  DEFAULT_CONFIG,
  MONTH_NAMES_ID,
  SettingRule,
  UserProfile,
} from '../types';
import { saveSettingRule, saveUserProfile } from '../lib/firestoreService';
import { formatFriendlyFirebaseError } from '../lib/firebase';
import { formatRupiah, formatRupiahDecimal } from '../utils/calculations';

interface ProfilePageProps {
  uid: string;
  email: string;
  profile: UserProfile | null;
  settings: SettingRule[];
  selectedMonth: number;
  selectedYear: number;
  onRefresh: () => Promise<void>;
  onLogout: () => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  uid,
  email,
  profile,
  settings,
  selectedMonth,
  selectedYear,
  onRefresh,
  onLogout,
}) => {
  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [position, setPosition] = useState(profile?.position || DEFAULT_CONFIG.position);
  const [department, setDepartment] = useState(profile?.department || DEFAULT_CONFIG.department);
  const [company, setCompany] = useState(profile?.company || DEFAULT_CONFIG.company);
  const [supervisorName, setSupervisorName] = useState(profile?.supervisorName || '');
  const [startDate, setStartDate] = useState(profile?.startDate || '');

  // Effective-dated working system / salary rules
  const [effectiveMonth, setEffectiveMonth] = useState(selectedMonth);
  const [effectiveYear, setEffectiveYear] = useState(selectedYear);
  const [monthlySalary, setMonthlySalary] = useState(DEFAULT_CONFIG.monthlySalary);
  const [monthlyTarget, setMonthlyTarget] = useState(DEFAULT_CONFIG.monthlyTarget);
  const [dailyTarget, setDailyTarget] = useState(DEFAULT_CONFIG.dailyTarget);
  const [workingDays, setWorkingDays] = useState(DEFAULT_CONFIG.workingDays);
  const [offDays, setOffDays] = useState(DEFAULT_CONFIG.offDays);
  const [cycleDays, setCycleDays] = useState(DEFAULT_CONFIG.cycleDays);
  const [settingNotes, setSettingNotes] = useState('');

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingRule, setSavingRule] = useState(false);
  const [msgProfile, setMsgProfile] = useState('');
  const [msgRule, setMsgRule] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    setFullName(profile?.fullName || '');
    setPosition(profile?.position || DEFAULT_CONFIG.position);
    setDepartment(profile?.department || DEFAULT_CONFIG.department);
    setCompany(profile?.company || DEFAULT_CONFIG.company);
    setSupervisorName(profile?.supervisorName || '');
    setStartDate(profile?.startDate || '');
  }, [profile]);

  useEffect(() => {
    const sorted = [...settings].sort(
      (a, b) => b.effectiveYear * 100 + b.effectiveMonth - (a.effectiveYear * 100 + a.effectiveMonth),
    );
    const latest = sorted[0];
    if (latest) {
      setMonthlySalary(latest.monthlySalary);
      setMonthlyTarget(latest.monthlyTarget);
      setDailyTarget(latest.dailyTarget);
      setWorkingDays(latest.workingDays);
      setOffDays(latest.offDays);
      setCycleDays(latest.cycleDays);
    }
  }, [settings]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsgProfile('');
    setSavingProfile(true);
    try {
      await saveUserProfile(
        uid,
        {
          fullName,
          email: email || profile?.email || '',
          position,
          department,
          company,
          supervisorName,
          startDate,
        },
        !profile,
      );
      await onRefresh();
      setMsgProfile('Profil dan identitas laporan berhasil disimpan.');
    } catch (error) {
      setErr(formatFriendlyFirebaseError(error));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsgRule('');
    setSavingRule(true);
    try {
      await saveSettingRule(uid, {
        effectiveYear,
        effectiveMonth,
        company,
        designerName: fullName,
        supervisorName,
        monthlySalary: Number(monthlySalary),
        monthlyTarget: Number(monthlyTarget),
        dailyTarget: Number(dailyTarget),
        workingDays: Number(workingDays),
        offDays: Number(offDays),
        cycleDays: Number(cycleDays),
        notes: settingNotes,
      });
      await onRefresh();
      setSettingNotes('');
      setMsgRule(
        `Pengaturan target & gaji berhasil disimpan efektif mulai ${MONTH_NAMES_ID[effectiveMonth - 1]} ${effectiveYear}. Laporan bulan sebelumnya tetap tidak berubah.`,
      );
    } catch (error) {
      setErr(formatFriendlyFirebaseError(error));
    } finally {
      setSavingRule(false);
    }
  };

  const previewRate = monthlyTarget > 0 ? monthlySalary / monthlyTarget : 0;
  const sortedRules = [...settings].sort(
    (a, b) => b.effectiveYear * 100 + b.effectiveMonth - (a.effectiveYear * 100 + a.effectiveMonth),
  );
  const currentYear = new Date().getFullYear();
  const years = [currentYear - 2, currentYear - 1, currentYear, currentYear + 1, currentYear + 2];

  return (
    <div className="space-y-6 max-w-4xl">
      {err && (
        <div className="p-3.5 rounded-xl bg-[#FCEAEA] border border-[#EBBFBF] text-xs text-[#992C2C]">
          {err}
        </div>
      )}

      {/* Employee Profile Form */}
      <form onSubmit={handleSaveProfile} className="belma-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFE7DE] pb-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#2C2623]">
              Profil Karyawan & Identitas Laporan
            </h2>
            <p className="text-xs text-[#70645D] mt-0.5">
              Data ini ditampilkan pada header halaman laporan bulanan dan dokumen PDF A4.
            </p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E6DDD3] text-xs font-medium text-[#70645D] hover:text-[#992C2C] hover:border-[#EBBFBF] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar
          </button>
        </div>

        {msgProfile && (
          <div className="p-3 rounded-xl bg-[#E9F5EE] border border-[#BFE0CD] text-xs text-[#1F6A4A] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {msgProfile}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#2C2623] mb-1.5">
              Nama Lengkap
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Nama lengkap designer"
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2C2623] mb-1.5">
              Email Akun
            </label>
            <input
              type="email"
              value={email || profile?.email || ''}
              disabled
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#F7F2EC] border border-[#E6DDD3] text-sm text-[#70645D]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2C2623] mb-1.5">
              Jabatan
            </label>
            <input
              type="text"
              required
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2C2623] mb-1.5">
              Departemen
            </label>
            <input
              type="text"
              required
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2C2623] mb-1.5">
              Nama Perusahaan
            </label>
            <input
              type="text"
              required
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2C2623] mb-1.5">
              Nama Atasan Langsung
            </label>
            <input
              type="text"
              value={supervisorName}
              onChange={(e) => setSupervisorName(e.target.value)}
              placeholder="Untuk kolom tanda tangan & persetujuan"
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2C2623] mb-1.5">
              Tanggal Mulai Bekerja
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#B97D7E] text-white text-sm font-medium hover:bg-[#9B6163] transition-colors cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {savingProfile ? 'Menyimpan...' : 'Simpan Profil'}
          </button>
        </div>
      </form>

      {/* Effective-Dated Working System & Salary Settings */}
      <form onSubmit={handleSaveRule} className="belma-card p-6 space-y-5">
        <div className="border-b border-[#EFE7DE] pb-4">
          <h2 className="font-display text-xl font-semibold text-[#2C2623]">
            Pengaturan Sistem Kerja & Tarif Gaji
          </h2>
          <p className="text-xs text-[#70645D] mt-0.5 leading-relaxed">
            Perubahan aturan gaji disimpan berdasarkan periode efektif agar perhitungan laporan bulan-bulan sebelumnya tidak ikut berubah.
          </p>
        </div>

        {msgRule && (
          <div className="p-3 rounded-xl bg-[#E9F5EE] border border-[#BFE0CD] text-xs text-[#1F6A4A] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {msgRule}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#2C2623] mb-1.5">
              Efektif Bulan
            </label>
            <select
              value={effectiveMonth}
              onChange={(e) => setEffectiveMonth(Number(e.target.value))}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
            >
              {MONTH_NAMES_ID.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2C2623] mb-1.5">
              Efektif Tahun
            </label>
            <select
              value={effectiveYear}
              onChange={(e) => setEffectiveYear(Number(e.target.value))}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white border border-[#E6DDD3] text-sm tabular-nums focus:border-[#B97D7E] focus:outline-none"
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2C2623] mb-1.5">
              Gaji Target Bulanan (Rp)
            </label>
            <input
              type="number"
              required
              min={1000}
              value={monthlySalary}
              onChange={(e) => setMonthlySalary(Number(e.target.value))}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#E6DDD3] text-sm font-mono tabular-nums focus:border-[#B97D7E] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2C2623] mb-1.5">
              Target Desain Harian
            </label>
            <input
              type="number"
              required
              min={1}
              max={50}
              value={dailyTarget}
              onChange={(e) => {
                const val = Number(e.target.value);
                setDailyTarget(val);
                setMonthlyTarget(val * workingDays);
              }}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#E6DDD3] text-sm font-mono tabular-nums focus:border-[#B97D7E] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2C2623] mb-1.5">
              Hari Kerja (Siklus)
            </label>
            <input
              type="number"
              required
              min={1}
              max={31}
              value={workingDays}
              onChange={(e) => {
                const val = Number(e.target.value);
                setWorkingDays(val);
                setMonthlyTarget(val * dailyTarget);
              }}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#E6DDD3] text-sm font-mono tabular-nums focus:border-[#B97D7E] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2C2623] mb-1.5">
              Target Desain Bulanan
            </label>
            <input
              type="number"
              required
              min={1}
              max={500}
              value={monthlyTarget}
              onChange={(e) => setMonthlyTarget(Number(e.target.value))}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#E6DDD3] text-sm font-mono tabular-nums focus:border-[#B97D7E] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2C2623] mb-1.5">
              Hari Libur (Siklus)
            </label>
            <input
              type="number"
              required
              min={0}
              max={31}
              value={offDays}
              onChange={(e) => setOffDays(Number(e.target.value))}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#E6DDD3] text-sm font-mono tabular-nums focus:border-[#B97D7E] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2C2623] mb-1.5">
              Total Hari Siklus
            </label>
            <input
              type="number"
              required
              min={1}
              max={31}
              value={cycleDays}
              onChange={(e) => setCycleDays(Number(e.target.value))}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#E6DDD3] text-sm font-mono tabular-nums focus:border-[#B97D7E] focus:outline-none"
            />
          </div>

          <div className="belma-surface p-3 flex flex-col justify-center">
            <span className="text-[11px] text-[#70645D]">Fee Dasar per Desain</span>
            <span className="font-mono text-base font-semibold text-[#9B6163] tabular-nums">
              {formatRupiahDecimal(previewRate, 2)}
            </span>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#2C2623] mb-1.5">
            Catatan Perubahan Kebijakan (Opsional)
          </label>
          <input
            type="text"
            value={settingNotes}
            onChange={(e) => setSettingNotes(e.target.value)}
            placeholder="Contoh: Penyesuaian target desain semester II"
            className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#E6DDD3] text-sm focus:border-[#B97D7E] focus:outline-none"
          />
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={savingRule}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#8C6D59] text-white text-sm font-medium hover:bg-[#685041] transition-colors cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {savingRule ? 'Menyimpan...' : 'Simpan Aturan Efektif'}
          </button>
        </div>

        {/* History Table */}
        {sortedRules.length > 0 && (
          <div className="pt-4 border-t border-[#EFE7DE]">
            <h3 className="text-sm font-semibold text-[#2C2623] mb-3">
              Riwayat Periode Tarif Efektif
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-[#EFE7DE] text-[#70645D]">
                    <th className="py-2 pr-4 font-medium">Periode Mulai</th>
                    <th className="py-2 pr-4 font-medium text-right">Gaji Target</th>
                    <th className="py-2 pr-4 font-medium text-right">Target Desain</th>
                    <th className="py-2 pr-4 font-medium text-right">Fee / Desain</th>
                    <th className="py-2 font-medium">Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE7DE] tabular-nums">
                  {sortedRules.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 pr-4 font-medium text-[#2C2623]">
                        {MONTH_NAMES_ID[r.effectiveMonth - 1]} {r.effectiveYear}
                      </td>
                      <td className="py-2.5 pr-4 text-right font-mono">{formatRupiah(r.monthlySalary)}</td>
                      <td className="py-2.5 pr-4 text-right font-mono">{r.monthlyTarget}</td>
                      <td className="py-2.5 pr-4 text-right font-mono">
                        {formatRupiahDecimal(r.monthlySalary / r.monthlyTarget, 2)}
                      </td>
                      <td className="py-2.5 text-[#70645D]">{r.notes || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </form>
    </div>
  );
};
