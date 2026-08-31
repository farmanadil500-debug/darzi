import { Redirect, Tabs } from 'expo-router';
import React from 'react';

import { useAuth, useEffectiveIdentity } from '../../src/auth/AuthProvider';
import { makeTabBar } from '../../src/ui/TabBar';

const TabBar = makeTabBar(['reorder-three-outline', '₹', 'ellipsis-horizontal'], (L) => L.navOwner);

export default function OwnerLayout() {
  const { status } = useAuth();
  const { role } = useEffectiveIdentity();

  if (status === 'signedOut') return <Redirect href="/(auth)/login" />;
  if (status === 'unclaimed') return <Redirect href="/(auth)/setup" />;
  // A karigar or customer must never land on the owner tabs, even by deep link.
  if (status === 'ready' && role !== 'owner') return <Redirect href="/" />;

  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="orders" />
      <Tabs.Screen name="khaata" />
      <Tabs.Screen name="more" />
    </Tabs>
  );
}
