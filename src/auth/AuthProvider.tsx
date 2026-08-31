import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signOut as fbSignOut,
  type ConfirmationResult,
  type User,
} from '@react-native-firebase/auth';
import { doc, getDoc, onSnapshot, runTransaction, serverTimestamp } from '@react-native-firebase/firestore';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import type { Role, UserRecord } from '../data/model';
import { auth, db } from '../firebase';
import { DeletionAnalytics, setAnalyticsUser, StuckAnalytics } from '../firebase/analytics';
import { toE164 } from './phone';

const CACHE_KEY = 'darzi.userRecord';
const WEB_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ||
  '124730858412-kjpfqa5g16q2eq5t9tj1iltekb8t2vo5.apps.googleusercontent.com';

export type AuthStatus =
  | 'loading'
  /** No Firebase user */
  | 'signedOut'
  /** Verified, but this user belongs to no shop */
  | 'unclaimed'
  /** Verified and resolved to a shop + role */
  | 'ready';

export type AuthError =
  | 'network'
  | 'invalidCode'
  | 'tooManyRequests'
  | 'invalidPhone'
  | 'failed'
  | 'googleFailed'
  | 'invalidEmail'
  | 'wrongPassword'
  | 'emailInUse'
  | 'userNotFound'
  | 'weakPassword'
  | null;

type AuthValue = {
  status: AuthStatus;
  user: User | null;
  record: UserRecord | null;
  pendingPhone: string | null;
  error: AuthError;
  busy: boolean;
  sendCode: (rawPhone: string) => Promise<boolean>;
  resendCode: () => Promise<boolean>;
  confirmCode: (code: string) => Promise<boolean>;
  signInWithGoogle: (options?: { silent?: boolean }) => Promise<boolean>;
  signInWithEmail: (email: string, pass: string) => Promise<boolean>;
  signUpWithEmail: (email: string, pass: string) => Promise<boolean>;
  resetPassword: (email: string) => Promise<boolean>;
  claimByEmailOrPhone: (identifier: string) => Promise<boolean>;
  backToPhone: () => void;
  signOut: () => Promise<void>;
  clearError: () => void;
  /** Owner-only: view the app as one of their karigars without re-authenticating */
  viewAs: { role: Role; refId: string | null } | null;
  setViewAs: (v: { role: Role; refId: string | null } | null) => void;
};

const Ctx = createContext<AuthValue | null>(null);

function mapError(code: string | undefined): AuthError {
  switch (code) {
    case 'auth/network-request-failed':
      return 'network';
    case 'auth/invalid-verification-code':
    case 'auth/invalid-verification-id':
    case 'auth/session-expired':
    case 'auth/code-expired':
      return 'invalidCode';
    case 'auth/too-many-requests':
    case 'auth/quota-exceeded':
      return 'tooManyRequests';
    case 'auth/invalid-phone-number':
      return 'invalidPhone';
    case 'auth/invalid-email':
      return 'invalidEmail';
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'wrongPassword';
    case 'auth/user-not-found':
      return 'userNotFound';
    case 'auth/email-already-in-use':
      return 'emailInUse';
    case 'auth/weak-password':
      return 'weakPassword';
    default:
      return 'failed';
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [record, setRecord] = useState<UserRecord | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [pendingPhone, setPendingPhone] = useState<string | null>(null);
  const [error, setError] = useState<AuthError>(null);
  const [busy, setBusy] = useState(false);
  const [viewAs, setViewAs] = useState<{ role: Role; refId: string | null } | null>(null);

  const confirmation = useRef<ConfirmationResult | null>(null);
  const resolving = useRef(false);

  useEffect(() => {
    try {
      GoogleSignin.configure({
        webClientId: WEB_CLIENT_ID,
        offlineAccess: false,
      });
    } catch {
      /* ignore if GoogleSignin configure throws on unsupported platforms */
    }
  }, []);

  // Warm the cached record first so a cold start with no network still renders
  // the right role instead of bouncing to the login screen.
  useEffect(() => {
    AsyncStorage.getItem(CACHE_KEY).then((raw) => {
      if (raw) {
        try {
          setRecord(JSON.parse(raw) as UserRecord);
        } catch {
          /* corrupt cache — ignore and re-resolve from Firestore */
        }
      }
    });
  }, []);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (!u) {
        setRecord(null);
        setStatus('signedOut');
        void AsyncStorage.removeItem(CACHE_KEY);
        void setAnalyticsUser({ userId: null });
      } else {
        void setAnalyticsUser({ userId: u.uid });
      }
    });
  }, []);

  // Live-follow the user's own record: role changes (e.g. the owner adds them as
  // a karigar) take effect without a re-login, and the doc is cached offline.
  // We use `includeMetadataChanges` so we can distinguish cache hits from
  // server-confirmed data and avoid trusting stale local state.
  useEffect(() => {
    if (!user) return;
    const ref = doc(db, 'users', user.uid);
    return onSnapshot(
      ref,
      { includeMetadataChanges: true },
      (snap) => {
        const fromCache = snap.metadata.fromCache;
        if (snap.exists()) {
          const rec = { uid: user.uid, ...(snap.data() as Omit<UserRecord, 'uid'>) };
          setRecord(rec);
          setStatus('ready');
          void AsyncStorage.setItem(CACHE_KEY, JSON.stringify(rec));
          void setAnalyticsUser({
            userId: user.uid,
            role: rec.role,
            shopId: rec.shopId,
          });
        } else if (!resolving.current) {
          if (!fromCache) {
            setRecord(null);
            setStatus('unclaimed');
            void AsyncStorage.removeItem(CACHE_KEY);
          } else if (!record) {
            setStatus('unclaimed');
          }
        }
      },
      () => {
        if (record) setStatus('ready');
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  /**
   * Bind a freshly verified Google/Phone account to its shop.
   * Matches via emailIndex first, then phoneIndex.
   */
  const claimIdentity = useCallback(async (u: User) => {
    const userRef = doc(db, 'users', u.uid);
    const existing = await getDoc(userRef);
    if (existing.exists()) return true;

    // 1. Try Google Email match
    const email = u.email?.toLowerCase();
    if (email) {
      const emailIndexRef = doc(db, 'emailIndex', email);
      const emailIdx = await getDoc(emailIndexRef);
      if (emailIdx.exists()) {
        const { shopId, role, refId } = emailIdx.data() as {
          shopId: string;
          role: Role;
          refId: string | null;
        };
        await runTransaction(db, async (tx) => {
          tx.set(userRef, {
            phone: u.phoneNumber || '',
            email,
            shopId,
            role,
            refId: refId ?? null,
            claimedAt: serverTimestamp(),
          });
          tx.update(emailIndexRef, { uid: u.uid });
        });
        return true;
      }
    }

    // 2. Try Phone match if available
    const phone = u.phoneNumber;
    if (phone) {
      const phoneIndexRef = doc(db, 'phoneIndex', phone);
      const phoneIdx = await getDoc(phoneIndexRef);
      if (phoneIdx.exists()) {
        const { shopId, role, refId } = phoneIdx.data() as {
          shopId: string;
          role: Role;
          refId: string | null;
        };
        await runTransaction(db, async (tx) => {
          tx.set(userRef, {
            phone,
            email: email || '',
            shopId,
            role,
            refId: refId ?? null,
            claimedAt: serverTimestamp(),
          });
          tx.update(phoneIndexRef, { uid: u.uid });
        });
        return true;
      }
    }

    return false;
  }, []);

  /**
   * Allows an unclaimed user to manually claim their worker or customer profile
   * using their registered email or phone number.
   */
  const claimByEmailOrPhone = useCallback(
    async (identifier: string): Promise<boolean> => {
      if (!user) return false;
      setBusy(true);
      setError(null);
      try {
        const clean = identifier.trim().toLowerCase();
        const userRef = doc(db, 'users', user.uid);

        // Try email index
        const emailIndexRef = doc(db, 'emailIndex', clean);
        const emailIdx = await getDoc(emailIndexRef);
        if (emailIdx.exists()) {
          const { shopId, role, refId } = emailIdx.data() as {
            shopId: string;
            role: Role;
            refId: string | null;
          };
          await runTransaction(db, async (tx) => {
            tx.set(userRef, {
              phone: user.phoneNumber || '',
              email: clean,
              shopId,
              role,
              refId: refId ?? null,
              claimedAt: serverTimestamp(),
            });
            tx.update(emailIndexRef, { uid: user.uid });
          });
          setStatus('ready');
          return true;
        }

        // Try phone index
        const e164 = toE164(identifier);
        if (e164) {
          const phoneIndexRef = doc(db, 'phoneIndex', e164);
          const phoneIdx = await getDoc(phoneIndexRef);
          if (phoneIdx.exists()) {
            const { shopId, role, refId } = phoneIdx.data() as {
              shopId: string;
              role: Role;
              refId: string | null;
            };
            await runTransaction(db, async (tx) => {
              tx.set(userRef, {
                phone: e164,
                email: user.email?.toLowerCase() || '',
                shopId,
                role,
                refId: refId ?? null,
                claimedAt: serverTimestamp(),
              });
              tx.update(phoneIndexRef, { uid: user.uid });
            });
            setStatus('ready');
            return true;
          }
        }
        return false;
      } catch (e) {
        console.error('[Auth] claimByEmailOrPhone failed:', e);
        setError('failed');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [user],
  );

  const sendCode = useCallback(async (rawPhone: string) => {
    const e164 = toE164(rawPhone);
    if (!e164) {
      setError('invalidPhone');
      return false;
    }
    setBusy(true);
    setError(null);
    try {
      confirmation.current = await signInWithPhoneNumber(auth, e164);
      setPendingPhone(e164);
      return true;
    } catch (e) {
      console.error('[Auth] sendCode failed:', e);
      const mapped = mapError((e as { code?: string }).code);
      setError(mapped);
      void StuckAnalytics.logUserStuck('auth', 'send_phone_code', mapped || 'unknown', { phone: e164 });
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const resendCode = useCallback(async () => {
    if (!pendingPhone) return false;
    return sendCode(pendingPhone);
  }, [pendingPhone, sendCode]);

  const confirmCode = useCallback(
    async (code: string) => {
      if (!confirmation.current) return false;
      setBusy(true);
      setError(null);
      resolving.current = true;
      try {
        const cred = await confirmation.current.confirm(code);
        const u = cred?.user;
        if (!u) {
          setError('failed');
          void StuckAnalytics.logUserStuck('auth', 'confirm_otp', 'no_user');
          return false;
        }
        const claimed = await claimIdentity(u);
        setStatus(claimed ? 'ready' : 'unclaimed');
        confirmation.current = null;
        return true;
      } catch (e) {
        console.error('[Auth] confirmCode failed:', e);
        const mapped = mapError((e as { code?: string }).code);
        setError(mapped);
        void StuckAnalytics.logUserStuck('auth', 'confirm_otp', mapped || 'unknown');
        return false;
      } finally {
        resolving.current = false;
        setBusy(false);
      }
    },
    [claimIdentity],
  );

  const signInWithGoogle = useCallback(
    async (options?: { silent?: boolean }) => {
      setBusy(true);
      setError(null);
      resolving.current = true;
      try {
        console.log('[Auth] Starting Google Sign-In flow, silent:', !!options?.silent);
        await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });

        let res;
        if (options?.silent) {
          try {
            console.log('[Auth] Attempting GoogleSignin.signInSilently()...');
            res = await GoogleSignin.signInSilently();
            console.log('[Auth] signInSilently succeeded:', JSON.stringify(res));
          } catch (silentErr) {
            console.warn('[Auth] signInSilently failed, falling back to signIn:', silentErr);
            res = await GoogleSignin.signIn();
          }
        } else {
          try {
            await GoogleSignin.signOut();
          } catch {
            /* ignore */
          }
          res = await GoogleSignin.signIn();
        }

        let idToken =
          res?.data?.idToken ||
          (res as unknown as { idToken?: string })?.idToken ||
          (res as unknown as { tokens?: { idToken?: string } })?.tokens?.idToken;

        if (!idToken) {
          try {
            console.log('[Auth] idToken absent in signIn response, attempting GoogleSignin.getTokens()');
            const tokens = await GoogleSignin.getTokens();
            idToken = tokens.idToken;
          } catch (tokenErr) {
            console.error('[Auth] GoogleSignin.getTokens() failed:', tokenErr);
          }
        }

        if (!idToken) {
          console.error('[Auth] Google Sign-In missing idToken. Response payload:', JSON.stringify(res));
          setError('failed');
          void StuckAnalytics.logUserStuck('auth', 'google_signin', 'missing_id_token');
          return false;
        }

        console.log('[Auth] Creating Firebase Google credential...');
        const credential = GoogleAuthProvider.credential(idToken);
        const userCred = await signInWithCredential(auth, credential);
        console.log('[Auth] Firebase signInWithCredential success. User UID:', userCred.user?.uid);

        if (userCred.user) {
          const claimed = await claimIdentity(userCred.user);
          console.log('[Auth] Identity claim result for UID:', userCred.user.uid, 'claimed:', claimed);
          setStatus(claimed ? 'ready' : 'unclaimed');
        }
        return true;
      } catch (e: unknown) {
        const err = e as { code?: string; message?: string };
        if (err.code === statusCodes.SIGN_IN_CANCELLED) {
          console.log('[Auth] Google Sign-In cancelled by user');
          setError(null);
          void StuckAnalytics.logUserStuck('auth', 'google_signin', 'cancelled_by_user');
          return false;
        }
        console.error(
          '[Auth] signInWithGoogle failed. Code:',
          err.code,
          'Message:',
          err.message,
          'Full Error:',
          JSON.stringify(e, Object.getOwnPropertyNames(e as object)),
        );
        const mapped = err.code === 'auth/network-request-failed' ? 'network' : 'googleFailed';
        setError(mapped);
        void StuckAnalytics.logUserStuck('auth', 'google_signin', mapped, { native_code: err.code || 'unknown' });
        return false;
      } finally {
        resolving.current = false;
        setBusy(false);
      }
    },
    [claimIdentity],
  );

  const signInWithEmail = useCallback(
    async (email: string, pass: string) => {
      if (!email.trim() || !pass.trim()) return false;
      setBusy(true);
      setError(null);
      resolving.current = true;
      try {
        const cred = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), pass);
        if (cred.user) {
          const claimed = await claimIdentity(cred.user);
          setStatus(claimed ? 'ready' : 'unclaimed');
        }
        return true;
      } catch (e: unknown) {
        const err = e as { code?: string };
        console.error('[Auth] signInWithEmail failed:', err);
        setError(mapError(err.code));
        return false;
      } finally {
        resolving.current = false;
        setBusy(false);
      }
    },
    [claimIdentity],
  );

  const signUpWithEmail = useCallback(
    async (email: string, pass: string) => {
      if (!email.trim() || !pass.trim()) return false;
      setBusy(true);
      setError(null);
      resolving.current = true;
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), pass);
        if (cred.user) {
          const claimed = await claimIdentity(cred.user);
          setStatus(claimed ? 'ready' : 'unclaimed');
        }
        return true;
      } catch (e: unknown) {
        const err = e as { code?: string };
        console.error('[Auth] signUpWithEmail failed:', err);
        setError(mapError(err.code));
        return false;
      } finally {
        resolving.current = false;
        setBusy(false);
      }
    },
    [claimIdentity],
  );

  const resetPassword = useCallback(async (email: string) => {
    if (!email.trim()) return false;
    setBusy(true);
    setError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim().toLowerCase());
      return true;
    } catch (e: unknown) {
      const err = e as { code?: string };
      console.error('[Auth] resetPassword failed:', err);
      setError(mapError(err.code));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const backToPhone = useCallback(() => {
    confirmation.current = null;
    setPendingPhone(null);
    setError(null);
    setStatus(user ? 'unclaimed' : 'signedOut');
  }, [user]);

  const signOut = useCallback(async () => {
    void DeletionAnalytics.logSignOut();
    confirmation.current = null;
    setViewAs(null);
    setPendingPhone(null);
    resolving.current = false;
    await AsyncStorage.removeItem(CACHE_KEY);
    try {
      await fbSignOut(auth);
    } catch {
      /* ignore */
    }
    setUser(null);
    setRecord(null);
    setStatus('signedOut');
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      status,
      user,
      record,
      pendingPhone,
      error,
      busy,
      sendCode,
      resendCode,
      confirmCode,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      resetPassword,
      claimByEmailOrPhone,
      backToPhone,
      signOut,
      clearError: () => setError(null),
      viewAs,
      setViewAs,
    }),
    [
      status,
      user,
      record,
      pendingPhone,
      error,
      busy,
      sendCode,
      resendCode,
      confirmCode,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      resetPassword,
      claimByEmailOrPhone,
      backToPhone,
      signOut,
      viewAs,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

const DEFAULT_AUTH_VALUE: AuthValue = {
  status: 'loading',
  user: null,
  record: null,
  pendingPhone: null,
  error: null,
  busy: false,
  sendCode: async () => false,
  resendCode: async () => false,
  confirmCode: async () => false,
  signInWithGoogle: async () => false,
  signInWithEmail: async () => false,
  signUpWithEmail: async () => false,
  resetPassword: async () => false,
  claimByEmailOrPhone: async () => false,
  backToPhone: () => {},
  signOut: async () => {},
  clearError: () => {},
  viewAs: null,
  setViewAs: () => {},
};

export function useAuth(): AuthValue {
  const v = useContext(Ctx);
  return v ?? DEFAULT_AUTH_VALUE;
}

/** The role actually being rendered — honours an owner's "view as karigar". */
export function useEffectiveIdentity(): { role: Role; refId: string | null; shopId: string | null } {
  const { record, viewAs } = useAuth();
  if (!record) return { role: 'customer', refId: null, shopId: null };
  if (viewAs && record.role === 'owner') {
    return { role: viewAs.role, refId: viewAs.refId, shopId: record.shopId };
  }
  return { role: record.role, refId: record.refId, shopId: record.shopId };
}
