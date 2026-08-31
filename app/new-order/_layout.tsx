import { Stack } from 'expo-router';
import React from 'react';

import { color } from '../../src/theme/tokens';

export default function NewOrderLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.cream } }} />
  );
}
