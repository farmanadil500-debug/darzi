import NetInfo from '@react-native-community/netinfo';
import { disableNetwork, enableNetwork } from '@react-native-firebase/firestore';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { db } from './index';

type SyncValue = {
  /** Device has a usable internet connection */
  online: boolean;
  /** Local writes exist that the server has not acknowledged yet */
  pending: boolean;
  /** User deliberately switched the app to offline mode (More → Offline) */
  forcedOffline: boolean;
  toggleForcedOffline: () => void;
  setPending: (v: boolean) => void;
};

const Ctx = createContext<SyncValue | null>(null);

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState(false);
  const [forcedOffline, setForcedOffline] = useState(false);

  useEffect(() => {
    return NetInfo.addEventListener((state) => {
      // `isInternetReachable` is null while probing — treat that as connected so
      // the banner doesn't flicker on every app resume.
      setOnline(!!state.isConnected && state.isInternetReachable !== false);
    });
  }, []);

  const toggleForcedOffline = useCallback(() => {
    setForcedOffline((prev) => {
      const next = !prev;
      // Firestore keeps serving from the local cache either way; this just stops
      // it from burning data on a metered connection.
      void (next ? disableNetwork(db) : enableNetwork(db));
      return next;
    });
  }, []);

  const value = useMemo<SyncValue>(
    () => ({
      online: online && !forcedOffline,
      pending,
      forcedOffline,
      toggleForcedOffline,
      setPending,
    }),
    [online, pending, forcedOffline, toggleForcedOffline],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSync() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSync must be used inside <SyncProvider>');
  return v;
}
