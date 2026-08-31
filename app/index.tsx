import { Redirect } from 'expo-router';
import React from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useAuth, useEffectiveIdentity } from '../src/auth/AuthProvider';
import { color } from '../src/theme/tokens';

/** Sends the user to the right role home, or to sign-in. */
export default function Index() {
  const { status } = useAuth();
  const { role } = useEffectiveIdentity();

  if (status === 'loading') {
    return (
      <View style={{ flex: 1, backgroundColor: color.green, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={color.gold} size="large" />
      </View>
    );
  }

  if (status === 'signedOut' || status === 'unclaimed') return <Redirect href="/(auth)/login" />;

  if (role === 'worker') return <Redirect href="/(worker)/karigar" />;
  if (role === 'customer') return <Redirect href="/(customer)/track" />;
  return <Redirect href="/(owner)/orders" />;
}
