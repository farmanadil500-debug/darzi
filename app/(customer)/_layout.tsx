import { Redirect, Tabs } from 'expo-router';
import React from 'react';

import { useAuth, useEffectiveIdentity } from '../../src/auth/AuthProvider';
import { makeTabBar } from '../../src/ui/TabBar';

const TabBar = makeTabBar(['cube-outline', 'body-outline'], (L) => L.navCustomer);

export default function CustomerLayout() {
  const { status } = useAuth();
  const { role } = useEffectiveIdentity();

  if (status === 'signedOut') return <Redirect href="/(auth)/login" />;
  if (status === 'unclaimed') return <Redirect href="/(auth)/setup" />;
  if (status === 'ready' && role !== 'customer') return <Redirect href="/" />;

  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="track" />
      <Tabs.Screen name="mynaap" />
    </Tabs>
  );
}
