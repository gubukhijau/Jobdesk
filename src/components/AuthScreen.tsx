import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Mail, RefreshCw } from 'lucide-react';
import { auth, formatFriendlyFirebaseError, googleProvider } from '../lib/firebase';

const HERO_IMAGE = '/src/assets/images/belma_auth_hero_1797745718987.jpg';

type AuthMode = 'login' | 'register' | 'forgot';

interface AuthScreenProps {
  unverifiedUser?: User | null;
  onVerified?: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ unverifiedUser, onVerified }) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else if (mode === 'register') {
        const cleanName = fullName.trim();
        if (!cleanName) {
          setError('Nama lengkap wajib diisi.');
          setLoading(false);
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: cleanName });
        await sendEmailVerification(cred.user);
        setInfo('Akun berhasil dibuat. Tautan verifikasi telah dikirim ke email Anda.');
      } else {
        await sendPasswordResetEmail(auth, email.trim());
        setInfo('Tautan reset password telah dikirim ke email Anda. Silakan periksa inbox atau folder spam.');
      }
    } catch (err) {
      setError(formatFriendlyFirebaseError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setInfo('');
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError(formatFriendlyFirebaseError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!unverifiedUser) return;
    setError('');
    setInfo('');
    setLoading(true);
    try {
      await sendEmailVerification(unverifiedUser);
      setInfo('Email verifikasi ulang telah dikirim. Periksa kotak masuk atau spam Anda.');
    } catch (err) {
      setError(formatFriendlyFirebaseError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleCheckVerified = async () => {
    if (!unverifiedUser) return;
    setError('');
    setLoading(true);
    try {
      await reload(unverifiedUser);
      if (unverifiedUser.emailVerified) {
        await unverifiedUser.getIdToken(true);
        onVerified?.();
      } else {
        setError('Email belum terverifikasi. Klik tautan di inbox email Anda terlebih dahulu.');
      }
    } catch (err) {
      setError(formatFriendlyFirebaseError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleLogoutUnverified = async () => {
    await signOut(auth);
  };

  if (unverifiedUser) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
        <div className="belma-card max-w-md w-full p-8">
          <div className="w-12 h-12 rounded-full bg-[#F4E7E7] flex items-center justify-center mb-5">
            <Mail className="w-5 h-5 text-[#9B6163]" />
          </div>
          <p className="text-xs font-medium tracking-wider uppercase text-[#8C6D59] mb-1">
            Belma Beauty
          </p>
          <h1 className="font-display text-2xl font-semibold text-[#2C2623] mb-2">
            Verifikasi Email Anda
          </h1>
          <p className="text-sm text-[#70645D] leading-relaxed mb-5">
            Untuk melindungi data laporan pekerjaan pribadi Anda, silakan verifikasi alamat email{' '}
            <span className="font-medium text-[#2C2623]">{unverifiedUser.email}</span> melalui tautan yang kami kirim.
          </p>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-[#FCEAEA] border border-[#EBBFBF] text-xs text-[#992C2C]">
              {error}
            </div>
          )}
          {info && (
            <div className="mb-4 p-3 rounded-xl bg-[#E9F5EE] border border-[#BFE0CD] text-xs text-[#1F6A4A] flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{info}</span>
            </div>
          )}

          <div className="space-y-3">
            <button
              onClick={handleCheckVerified}
              disabled={loading}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#B97D7E] text-white text-sm font-medium hover:bg-[#9B6163] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Saya Sudah Verifikasi — Lanjutkan
            </button>
            <button
              onClick={handleResendVerification}
              disabled={loading}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[#E6DDD3] bg-white text-[#2C2623] text-sm font-medium hover:bg-[#F7F2EC] transition-colors cursor-pointer disabled:opacity-60"
            >
              Kirim Ulang Email Verifikasi
            </button>
            <button
              onClick={handleLogoutUnverified}
              className="w-full py-2 text-xs text-[#70645D] hover:text-[#2C2623] transition-colors cursor-pointer"
            >
              Keluar dan ganti akun
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] grid lg:grid-cols-12 items-stretch">
      {/* Left editorial photography panel */}
      <div className="hidden lg:flex lg:col-span-6 relative overflow-hidden bg-[#E8D9CA]">
        {!imgFailed ? (
          <img
            src={HERO_IMAGE}
            alt="Belma Beauty minimalist studio"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#E8D9CA] via-[#F3EAE1] to-[#E6CFCB]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#2C2623]/75 via-[#2C2623]/20 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-12 text-white">
          <p className="text-xs font-medium tracking-[0.2em] uppercase text-[#F3EAE1] mb-3">
            Belma Beauty
          </p>
          <h2 className="font-display text-4xl font-semibold leading-tight text-balance mb-3">
            Designer Monthly Report
          </h2>
          <p className="text-sm text-[#F3EAE1]/90 max-w-md leading-relaxed">
            Ruang kerja pelaporan pribadi Graphic Designer untuk mencatat aktivitas harian, progres project, kalender bulanan, kalkulasi gaji proporsional, serta laporan PDF profesional.
          </p>
        </div>
      </div>

      {/* Right authentication form panel */}
      <div className="lg:col-span-6 flex flex-col justify-center items-center px-6 py-10 sm:px-12">
        <div className="w-full max-w-md">
          <div className="mb-8">
            <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#B97D7E] mb-2">
              Belma Beauty
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2C2623] text-balance leading-tight">
              {mode === 'login' && 'Selamat Datang Kembali'}
              {mode === 'register' && 'Buat Akun Designer'}
              {mode === 'forgot' && 'Atur Ulang Password'}
            </h1>
            <p className="text-sm text-[#70645D] mt-2 leading-relaxed">
              {mode === 'login' && 'Masuk untuk mengelola catatan aktivitas desain dan laporan bulanan Anda.'}
              {mode === 'register' && 'Daftarkan email perusahaan untuk mulai mencatat laporan pekerjaan.'}
              {mode === 'forgot' && 'Masukkan email terdaftar untuk menerima tautan pemulihan password.'}
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3.5 rounded-xl bg-[#FCEAEA] border border-[#EBBFBF] text-xs text-[#992C2C] leading-relaxed">
              {error}
            </div>
          )}
          {info && (
            <div className="mb-5 p-3.5 rounded-xl bg-[#E9F5EE] border border-[#BFE0CD] text-xs text-[#1F6A4A] leading-relaxed flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{info}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-[#2C2623] mb-1.5">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Contoh: Nadia Putri"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white border border-[#E6DDD3] text-sm text-[#2C2623] placeholder:text-[#A4978E] focus:border-[#B97D7E] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#2C2623] mb-1.5">
                Alamat Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@belmabeauty.com"
                autoComplete="email"
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white border border-[#E6DDD3] text-sm text-[#2C2623] placeholder:text-[#A4978E] focus:border-[#B97D7E] focus:outline-none"
              />
            </div>

            {mode !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-medium text-[#2C2623]">Password</label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setInfo('');
                        setMode('forgot');
                      }}
                      className="text-xs font-medium text-[#9B6163] hover:text-[#2C2623] transition-colors cursor-pointer"
                    >
                      Lupa password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    className="w-full min-h-[44px] pl-3.5 pr-11 py-2.5 rounded-xl bg-white border border-[#E6DDD3] text-sm text-[#2C2623] placeholder:text-[#A4978E] focus:border-[#B97D7E] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 text-[#70645D] hover:text-[#2C2623] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#B97D7E] text-white text-sm font-semibold hover:bg-[#9B6163] active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60"
            >
              {loading
                ? 'Memproses...'
                : mode === 'login'
                  ? 'Masuk'
                  : mode === 'register'
                    ? 'Daftar Akun'
                    : 'Kirim Tautan Reset'}
            </button>
          </form>

          {mode !== 'forgot' && (
            <>
              <div className="relative my-6 flex items-center">
                <div className="flex-grow border-t border-[#E6DDD3]" />
                <span className="px-3 text-xs text-[#8C7F76]">atau</span>
                <div className="flex-grow border-t border-[#E6DDD3]" />
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-white border border-[#E6DDD3] text-[#2C2623] text-sm font-medium hover:bg-[#F7F2EC] transition-colors flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                  />
                </svg>
                Masuk dengan Google
              </button>
            </>
          )}

          <div className="mt-6 text-center text-xs text-[#70645D]">
            {mode === 'login' && (
              <>
                Belum punya akun?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setInfo('');
                    setMode('register');
                  }}
                  className="font-semibold text-[#9B6163] hover:text-[#2C2623] cursor-pointer"
                >
                  Daftar sekarang
                </button>
              </>
            )}
            {mode === 'register' && (
              <>
                Sudah punya akun?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setInfo('');
                    setMode('login');
                  }}
                  className="font-semibold text-[#9B6163] hover:text-[#2C2623] cursor-pointer"
                >
                  Masuk
                </button>
              </>
            )}
            {mode === 'forgot' && (
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setInfo('');
                  setMode('login');
                }}
                className="inline-flex items-center gap-1 font-semibold text-[#9B6163] hover:text-[#2C2623] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Kembali ke halaman masuk
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
