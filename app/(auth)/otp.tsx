import { Redirect } from 'expo-router';
import React from 'react';

export default function Otp() {
  return <Redirect href="/(auth)/login" />;
}
