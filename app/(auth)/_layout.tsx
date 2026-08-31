import { Stack } from 'expo-router';
import React from 'react';

import { color } from '../../src/theme/tokens';

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: color.green },
      }}
    />
  );
}
