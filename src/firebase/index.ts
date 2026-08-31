import { getApp } from '@react-native-firebase/app';
import { getAuth } from '@react-native-firebase/auth';
import { initializeFirestore } from '@react-native-firebase/firestore';

/**
 * Firestore's native SDK is the whole local-first story: `persistence: true`
 * gives every read, write and query a durable on-device cache, so the app is
 * fully usable with no network and syncs automatically when it returns.
 *
 * Config comes from `google-services.json` / `GoogleService-Info.plist` at
 * build time — there is nothing to put in JS.
 */

export const app = getApp();

/** Firestore's sentinel for "never evict the local cache". */
const CACHE_SIZE_UNLIMITED = -1;

export const db = initializeFirestore(app, {
  persistence: true,
  cacheSizeBytes: CACHE_SIZE_UNLIMITED,
  // Long-polling avoids the silent stalls seen on flaky mobile networks where
  // gRPC streams hang open without delivering data.
  experimentalForceLongPolling: false,
});

export const auth = getAuth(app);

if (__DEV__) {
  auth.settings.appVerificationDisabledForTesting = true;
}
