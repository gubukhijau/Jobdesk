import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDoc, getFirestore, setLogLevel } from 'firebase/firestore/lite';
import appletConfig from '../../firebase-applet-config.json';

function isRealEnvValue(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  return !lower.includes('secret value') && !lower.startsWith('my_') && !lower.includes('your_');
}

const isAiStudioHost =
  typeof window !== 'undefined' && window.location.hostname.endsWith('.run.app');

const envApiKey = import.meta.env.VITE_FIREBASE_API_KEY;
const envAuthDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN;
const envProjectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
const envAppId = import.meta.env.VITE_FIREBASE_APP_ID;
const envStorageBucket = import.meta.env.VITE_FIREBASE_STORAGE_BUCKET;
const envMessagingSenderId = import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID;
const envDatabaseId = import.meta.env.VITE_FIREBASE_DATABASE_ID;

const hasValidEnvConfig =
  !isAiStudioHost &&
  isRealEnvValue(envApiKey) &&
  envApiKey.startsWith('AIza') &&
  envApiKey.length >= 30 &&
  isRealEnvValue(envAuthDomain) &&
  isRealEnvValue(envProjectId) &&
  isRealEnvValue(envAppId);

const firebaseConfig = hasValidEnvConfig
  ? {
      apiKey: envApiKey.trim(),
      authDomain: envAuthDomain.trim(),
      projectId: envProjectId.trim(),
      storageBucket: isRealEnvValue(envStorageBucket)
        ? envStorageBucket.trim()
        : appletConfig.storageBucket,
      messagingSenderId: isRealEnvValue(envMessagingSenderId)
        ? envMessagingSenderId.trim()
        : appletConfig.messagingSenderId,
      appId: envAppId.trim(),
    }
  : {
      apiKey: appletConfig.apiKey,
      authDomain: appletConfig.authDomain,
      projectId: appletConfig.projectId,
      storageBucket: appletConfig.storageBucket,
      messagingSenderId: appletConfig.messagingSenderId,
      appId: appletConfig.appId,
    };

// Never let a missing or "(default)" env var override the provisioned Enterprise database ID
const resolvedDatabaseId =
  hasValidEnvConfig &&
  isRealEnvValue(envDatabaseId) &&
  (envDatabaseId.trim() !== '(default)' || firebaseConfig.projectId !== appletConfig.projectId)
    ? envDatabaseId.trim()
    : appletConfig.firestoreDatabaseId;

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
// Use Firestore Lite (stateless HTTPS REST) so reads/writes never stall on WebChannel offline errors
export const db = getFirestore(app, resolvedDatabaseId);
setLogLevel('error');

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    setLogLevel('silent');
    await getDoc(doc(db, 'test', 'connection'));
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('the client is offline') || msg.includes('Failed to fetch')) {
      console.error('Please check your Firebase configuration or network connection.');
    }
  } finally {
    setLogLevel('error');
  }
}

export function formatFriendlyFirebaseError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  try {
    const parsed = JSON.parse(raw) as {
      error?: string;
      operationType?: string;
      path?: string | null;
      authInfo?: { emailVerified?: boolean | null };
    };
    if (parsed.error) {
      if (parsed.error.includes('Missing or insufficient permissions')) {
        const ctx = [parsed.operationType, parsed.path].filter(Boolean).join(' · ');
        const ver = parsed.authInfo?.emailVerified === false ? ' (email belum terverifikasi)' : '';
        return `Akses ditolak oleh aturan keamanan Firestore${ctx ? ` [${ctx}]` : ''}${ver}. Pastikan email akun Anda sudah terverifikasi dan data valid.`;
      }
      if (parsed.error.includes('Quota exceeded')) {
        return 'Kuota harian Firestore tercapai. Kuota akan direset besok pukul 00:00 waktu Pasifik.';
      }
      if (parsed.error.includes('the client is offline') || parsed.error.includes('Failed to fetch')) {
        return 'Tidak dapat terhubung ke server Firestore. Periksa koneksi internet, VPN, atau nonaktifkan pemblokir iklan untuk firestore.googleapis.com.';
      }
      return parsed.error;
    }
  } catch {
    // not JSON
  }

  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password')) {
    return 'Email atau password tidak sesuai. Silakan periksa kembali.';
  }
  if (raw.includes('auth/user-not-found')) {
    return 'Akun dengan email tersebut belum terdaftar.';
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'Email tersebut sudah terdaftar. Silakan masuk.';
  }
  if (raw.includes('auth/weak-password')) {
    return 'Password minimal harus 6 karakter.';
  }
  if (raw.includes('auth/operation-not-allowed')) {
    return 'Metode login Email/Password belum diaktifkan di Firebase Console. Anda dapat masuk menggunakan Google, atau aktifkan Email/Password di Authentication → Sign-in method.';
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Jendela login Google ditutup sebelum selesai.';
  }
  if (raw.includes('auth/too-many-requests')) {
    return 'Terlalu banyak percobaan login. Silakan tunggu beberapa saat.';
  }
  return raw || 'Terjadi kesalahan. Silakan coba lagi.';
}
