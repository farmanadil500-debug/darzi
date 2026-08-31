import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  View,
} from 'react-native';

import { useAuth } from '../../src/auth/AuthProvider';
import { AuthAnalytics } from '../../src/firebase/analytics';
import { useSync } from '../../src/firebase/sync';
import { useLang } from '../../src/i18n/LangProvider';
import { color, radius } from '../../src/theme/tokens';
import { adjust } from '../../src/utils/adjust';
import { LanguageSheet } from '../../src/ui/LanguageSheet';
import { Col, Row } from '../../src/ui/primitives';
import { Screen } from '../../src/ui/Screen';
import { useToast } from '../../src/ui/Toast';
import { Txt } from '../../src/ui/Txt';
import { openWhatsAppSupport } from '../../src/utils/support';

export default function Login() {
  const router = useRouter();
  const { L, lang, isUr, toggleLang } = useLang();
  const {
    status,
    signInWithGoogle,
    busy,
    error,
    clearError,
  } = useAuth();
  const { online } = useSync();
  const { toast } = useToast();

  // Auto-redirect if authenticated and profile is ready
  useEffect(() => {
    if (status === 'ready') {
      router.replace('/');
    }
  }, [status, router]);

  // Auto-redirect unclaimed new users to 5-step setup wizard
  useEffect(() => {
    if (status === 'unclaimed') {
      router.replace('/(auth)/setup');
    }
  }, [status, router]);

  // Google Sign-In trigger
  const handleGoogleSignIn = async () => {
    if (busy) return;
    clearError();
    void AuthAnalytics.logLoginAttempt('google');
    const ok = await signInWithGoogle({ silent: false });
    if (!ok) {
      void AuthAnalytics.logAuthFailed('google', 'Sign-in failed');
    }
  };

  const isOffline = !online || error === 'network';
  const errorTitle = isOffline
    ? L.networkTitle
    : error === 'tooManyRequests'
      ? L.tooManyRequestsTitle
      : error === 'googleFailed'
        ? L.googleFailedTitle
        : error
          ? L.authFailedTitle
          : null;

  const errorText = isOffline
    ? L.networkNeeded
    : error === 'tooManyRequests'
      ? L.tooManyRequests
      : error === 'googleFailed'
        ? L.googleFailed
        : error
          ? L.authFailed
          : null;

  return (
    <Screen dark>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            paddingHorizontal: adjust(24),
            paddingTop: adjust(16, 'height'),
            paddingBottom: adjust(28, 'height'),
            justifyContent: 'space-between',
          }}
          keyboardShouldPersistTaps="handled">
          {/* Top Row: Language Switcher - Instant 1-Click Toggle */}
          <Row justify="flex-end">
            <Pressable
              onPress={toggleLang}
              style={({ pressed }) => ({
                borderWidth: 1.5,
                borderColor: color.gold,
                borderRadius: radius.chip,
                paddingVertical: adjust(6, 'height'),
                paddingHorizontal: adjust(14),
                backgroundColor: color.goldWash,
                flexDirection: 'row',
                alignItems: 'center',
                gap: adjust(6),
                opacity: pressed ? 0.75 : 1,
              })}>
              <Ionicons name="language" size={15} color={color.gold} />
              <Txt num size={adjust(13)} weight="heavy" colour={color.gold}>
                {lang === 'ur' ? 'English' : 'اردو'}
              </Txt>
            </Pressable>
          </Row>

          {/* Center Main Content: App Branding & Sign-In */}
          <Col gap={adjust(24, 'height')} style={{ alignItems: 'center', marginVertical: adjust(16, 'height') }}>
            {/* App Branding */}
            <Col gap={adjust(12, 'height')} style={{ alignItems: 'center' }}>
              <View
                style={{
                  width: adjust(88),
                  height: adjust(88, 'height'),
                  borderRadius: adjust(88) / 2,
                  backgroundColor: 'rgba(255, 255, 255, 0.08)',
                  borderWidth: 2,
                  borderColor: color.goldBorderSoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                  shadowColor: color.gold,
                  shadowOpacity: 0.2,
                  shadowRadius: 14,
                }}>
                <Ionicons name="cut" size={40} color="#E07A5F" />
              </View>
              <Txt head size={adjust(32)} weight="heavy" colour={color.cream} center>
                Darzi
              </Txt>
              <Txt size={adjust(14)} colour={color.onGreenMuted} center style={{ paddingHorizontal: adjust(20) }}>
                {L.signInTag}
              </Txt>
            </Col>

            {/* Error Banner */}
            {!!errorText && (
              <Col
                gap={adjust(6, 'height')}
                style={{
                  width: '100%',
                  backgroundColor: 'rgba(166,61,42,0.22)',
                  borderWidth: 1,
                  borderColor: 'rgba(232,201,192,0.45)',
                  borderRadius: radius.md,
                  padding: adjust(14),
                }}>
                <Row gap={adjust(6)} align="center">
                  <Ionicons name="warning" size={16} color={color.cream} />
                  <Txt size={adjust(14)} weight="heavy" colour={color.cream}>
                    {errorTitle}
                  </Txt>
                </Row>
                <Txt size={adjust(12.5)} colour={color.onGreenBody}>
                  {errorText}
                </Txt>
              </Col>
            )}

            {/* GOOGLE SIGN-IN BUTTON */}
            <Col gap={adjust(12, 'height')} style={{ width: '100%' }}>
              <Pressable
                onPress={handleGoogleSignIn}
                disabled={busy}
                style={({ pressed }) => ({
                  backgroundColor: color.gold,
                  borderRadius: radius.md,
                  paddingTop: isUr ? adjust(17, 'height') : adjust(15, 'height'),
                  paddingBottom: isUr ? adjust(15, 'height') : adjust(15, 'height'),
                  paddingHorizontal: adjust(20),
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: adjust(12),
                  opacity: pressed || busy ? 0.82 : 1,
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: 0.15,
                  shadowRadius: 4,
                })}>
                {busy ? (
                  <ActivityIndicator color={color.green} />
                ) : (
                  <>
                    <Ionicons name="logo-google" size={20} color={color.green} />
                    <Txt size={adjust(16.5)} weight="bold" colour={color.green}>
                      {L.googleSignIn}
                    </Txt>
                  </>
                )}
              </Pressable>

              <Txt size={adjust(12.5)} colour={color.onGreenMuted} center>
                {isUr
                  ? 'دکان مالک، کاریگر اور گاہکوں کے لیے ایک ہی گوگل لاگ اِن'
                  : 'One Google sign-in for Shop Owners, Karigars & Customers'}
              </Txt>
            </Col>
          </Col>

          {/* Elevated WhatsApp Support Card */}
          <Pressable
            onPress={() => openWhatsAppSupport()}
            style={({ pressed }) => ({
              paddingVertical: adjust(12, 'height'),
              paddingHorizontal: adjust(16),
              borderRadius: 18,
              backgroundColor: 'rgba(255, 255, 255, 0.08)',
              borderWidth: 1,
              borderColor: 'rgba(193, 154, 63, 0.35)',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: adjust(10),
              opacity: pressed ? 0.75 : 1,
            })}>
            <Ionicons name="logo-whatsapp" size={20} color="#25D366" />
            <Col gap={adjust(2, 'height')} style={{ alignItems: 'center' }}>
              <Txt size={adjust(12.5)} colour={color.cream} center>
                {L.needHelp}
              </Txt>
              <Txt num size={adjust(14.5)} weight="heavy" colour={color.gold}>
                03491089456
              </Txt>
            </Col>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
