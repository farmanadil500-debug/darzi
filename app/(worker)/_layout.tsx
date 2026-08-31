import { Redirect, Tabs } from 'expo-router';
import React from 'react';

import { useAuth, useEffectiveIdentity } from '../../src/auth/AuthProvider';
import { makeTabBar } from '../../src/ui/TabBar';

const TabBar = makeTabBar(['shirt-outline', 'cash-outline'], (L) => L.navWorker);

export default function WorkerLayout() {
  const { status } = useAuth();
  const { role } = useEffectiveIdentity();

  if (status === 'signedOut') return <Redirect href="/(auth)/login" />;
  if (status === 'unclaimed') return <Redirect href="/(auth)/setup" />;
  if (status === 'ready' && role !== 'worker') return <Redirect href="/" />;

  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="karigar" />
      <Tabs.Screen name="wages" />
    </Tabs>
  );
}
