import Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '../../src/auth/AuthProvider';
import { DEFAULT_COUNTRY, toE164WithCountry, type Country } from '../../src/auth/phone';
import { createShop } from '../../src/data/repo';
import { AuthAnalytics } from '../../src/firebase/analytics';
import { useSync } from '../../src/firebase/sync';
import { useLang } from '../../src/i18n/LangProvider';
import { color, radius } from '../../src/theme/tokens';
import { adjust } from '../../src/utils/adjust';
import { CountryPhoneInput } from '../../src/ui/CountryPhoneInput';
import { Col, Field, Row } from '../../src/ui/primitives';
import { Screen } from '../../src/ui/Screen';
import { KeyboardAwareScrollView } from '../../src/ui/KeyboardAwareScrollView';
import { useToast } from '../../src/ui/Toast';
import { Cap, Txt } from '../../src/ui/Txt';

const GARMENT_OPTIONS = [
  { id: 'shalwar_kameez', name: 'Shalwar Kameez', urName: 'شلوار قمیض', icon: '🧵' },
  { id: 'ladies_suit', name: 'Ladies Suit', urName: 'لیڈیز سوٹ', icon: '👗' },
  { id: 'waistcoat', name: 'Waistcoat', urName: 'واسکوٹ', icon: '🦺' },
  { id: 'uniform', name: 'Uniform', urName: 'یونیفارم', icon: '🎓' },
  { id: 'pant_shirt', name: 'Pant-Shirt', urName: 'پینٹ شرٹ', icon: '👔' },
  { id: 'alteration', name: 'Alteration', urName: 'الٹریشن', icon: '✂️' },
];

export default function Setup() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { L, isUr, fwdArrow } = useLang();
  const { user, status, signInWithGoogle, claimByEmailOrPhone, busy, error, signOut } = useAuth();
  const { online } = useSync();
  const { toast } = useToast();

  // Wizard Step (1 to 5)
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);

  // Form Fields
  const [ownerName, setOwnerName] = useState(user?.displayName || '');
  const [shopName, setShopName] = useState('');
  const [selectedGarments, setSelectedGarments] = useState<string[]>(['Shalwar Kameez']);
  const [rates, setRates] = useState<Record<string, number>>({
    'Shalwar Kameez': 1100,
    'Ladies Suit': 1200,
    'Waistcoat': 1500,
    'Uniform': 1000,
    'Pant-Shirt': 1300,
    'Alteration': 400,
  });
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState<Country>(DEFAULT_COUNTRY);
  const [creating, setCreating] = useState(false);

  // Auto-redirect if already ready
  useEffect(() => {
    if (status === 'ready') {
      router.replace('/');
    }
  }, [status, router]);

  // Pre-fill owner name if user signs in
  useEffect(() => {
    if (user?.displayName && !ownerName) {
      setOwnerName(user.displayName);
    }
  }, [user?.displayName, ownerName]);

  const toggleGarment = (name: string) => {
    setSelectedGarments((prev) => {
      if (prev.includes(name)) {
        if (prev.length === 1) return prev; // keep at least 1
        return prev.filter((g) => g !== name);
      }
      return [...prev, name];
    });
  };

  const handleBack = () => {
    if (step > 1) {
      setStep((cur) => (cur - 1) as 1 | 2 | 3 | 4 | 5);
    } else {
      if (user && status === 'unclaimed') void signOut();
      router.replace('/(auth)/login');
    }
  };

  const canProceed =
    step === 1
      ? ownerName.trim().length > 1
      : step === 2
        ? shopName.trim().length > 1
        : step === 3
          ? selectedGarments.length > 0
          : step === 4
            ? true
            : true;

  const handleNext = () => {
    if (!canProceed) return;
    setStep((cur) => (cur + 1) as 1 | 2 | 3 | 4 | 5);
  };

  const handleCreateShop = async () => {
    if (!shopName.trim() || creating || busy) return;

    if (!online) {
      toast(L.networkNeeded, 'warning');
      return;
    }

    if (!user) {
      const ok = await signInWithGoogle();
      if (!ok) return;
    }

    setCreating(true);
    try {
      const phoneE164 = phone.trim() ? toE164WithCountry(phone.trim(), country) || '' : '';
      const { shopId, branchId } = await createShop({
        uid: user!.uid,
        phone: phoneE164,
        email: user?.email || '',
        name: shopName.trim(),
        garments: selectedGarments,
        rates,
      });
      void AuthAnalytics.logSetupCompleted('owner', shopName.trim());

      // Save branch immediately so active branch is guaranteed to be the new shop's branch
      if (branchId) {
        await AsyncStorage.setItem('darzi.branch', branchId);
      }

      const userRec = {
        uid: user!.uid,
        phone: phoneE164,
        email: user?.email || '',
        shopId,
        role: 'owner' as const,
        refId: null,
      };
      await AsyncStorage.setItem('darzi.userRecord', JSON.stringify(userRec));

      const initials =
        shopName
          .trim()
          .split(' ')
          .map((w) => w[0])
          .slice(0, 2)
          .join('')
          .toUpperCase() || 'DZ';

      const info = {
        name: shopName.trim(),
        email: user?.email || '',
        role: isUr ? 'دکان مالک' : 'Shop owner',
        initials,
      };
      await AsyncStorage.setItem('darzi.lastAccount', JSON.stringify(info));

      toast(`${shopName.trim()} — ${L.shopCreated}`, 'storefront');
      router.replace('/');
    } catch (err) {
      console.error('[Setup] createShop error:', err);
      void AuthAnalytics.logAuthFailed('create_shop', String(err));
      toast(L.authFailed, 'warning');
    } finally {
      setCreating(false);
    }
  };
  return (
    <Screen dark>
        {/* Top Header & Progress Bar */}
        <Row
          align="center"
          justify="space-between"
          style={{ paddingHorizontal: adjust(20), paddingTop: adjust(14, 'height'), paddingBottom: adjust(16, 'height') }}>
          {/* Back Arrow */}
          <Pressable onPress={handleBack} hitSlop={12}>
            <Ionicons name={isUr ? 'arrow-forward' : 'arrow-back'} size={24} color={color.gold} />
          </Pressable>

          {/* 5-Step Indicator Segments */}
          <Row gap={adjust(6)} align="center" style={{ flex: 1, marginHorizontal: adjust(16) }}>
            {[1, 2, 3, 4, 5].map((s) => (
              <View
                key={s}
                style={{
                  flex: 1,
                  height: adjust(3.5, 'height'),
                  borderRadius: 2,
                  backgroundColor: s <= step ? color.gold : 'rgba(255, 255, 255, 0.15)',
                }}
              />
            ))}
          </Row>

          {/* Step Number */}
          <Txt num size={adjust(13.5)} weight="bold" colour={color.gold}>
            {step}/5
          </Txt>
        </Row>

        <KeyboardAwareScrollView
          contentContainerStyle={{
            flexGrow: 1,
            paddingHorizontal: adjust(22),
            paddingTop: adjust(10, 'height'),
            paddingBottom: Math.max(insets.bottom, adjust(36, 'height')) + adjust(20, 'height'),
          }}>
          {/* STEP 1: What should we call you? */}
          {step === 1 && (
            <Col gap={adjust(20, 'height')}>
              <Col gap={adjust(6, 'height')}>
                <Txt head size={adjust(27)} weight="heavy" colour={color.cream} lineHeight={isUr ? adjust(40, 'height') : undefined}>
                  {isUr ? 'ہم آپ کو کیا کہہ کر بلائیں؟' : 'What should we call you?'}
                </Txt>
                <Txt size={adjust(14)} colour={color.onGreenMuted} lineHeight={isUr ? adjust(24, 'height') : undefined}>
                  {isUr
                    ? 'آپ کا نام، تاکہ کاریگر اور گاہک جان سکیں کہ مالک کون ہے۔'
                    : "Your name, so your workers and customers know who's in charge."}
                </Txt>
              </Col>

              <Field
                value={ownerName}
                onChangeText={setOwnerName}
                placeholder={isUr ? 'آپ کا نام' : 'Your name'}
                onDark
                autoFocus
              />

              {/* Scroll-down Next Button */}
              <Pressable
                onPress={handleNext}
                disabled={!canProceed}
                style={({ pressed }) => ({
                  backgroundColor: canProceed ? color.gold : 'rgba(193, 154, 63, 0.4)',
                  borderRadius: radius.md,
                  paddingVertical: adjust(16, 'height'),
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginTop: adjust(20, 'height'),
                  opacity: pressed ? 0.85 : 1,
                })}>
                <Txt size={adjust(16.5)} weight="heavy" colour={color.green}>
                  {isUr ? 'اگلا قدم →' : 'Next →'}
                </Txt>
              </Pressable>
            </Col>
          )}

          {/* STEP 2: What is your shop called? */}
          {step === 2 && (
            <Col gap={adjust(20, 'height')}>
              <Col gap={adjust(6, 'height')}>
                <Txt head size={adjust(27)} weight="heavy" colour={color.cream} lineHeight={isUr ? adjust(40, 'height') : undefined}>
                  {isUr ? 'آپ کی دکان کا نام کیا ہے؟' : 'What is your shop called?'}
                </Txt>
                <Txt size={adjust(14)} colour={color.onGreenMuted} lineHeight={isUr ? adjust(24, 'height') : undefined}>
                  {isUr
                    ? 'یہ گاہکوں کی رسیدوں اور واٹس ایپ پیغامات پر نظر آئے گا۔'
                    : 'This will show on customer receipts and WhatsApp updates.'}
                </Txt>
              </Col>

              <Field
                value={shopName}
                onChangeText={setShopName}
                placeholder={isUr ? 'دکان کا نام (مثلاً فارمان ٹیلر)' : 'Shop name (e.g. Farman Tailor)'}
                onDark
                autoFocus
              />

              {/* Scroll-down Next Button */}
              <Pressable
                onPress={handleNext}
                disabled={!canProceed}
                style={({ pressed }) => ({
                  backgroundColor: canProceed ? color.gold : 'rgba(193, 154, 63, 0.4)',
                  borderRadius: radius.md,
                  paddingVertical: adjust(16, 'height'),
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginTop: adjust(20, 'height'),
                  opacity: pressed ? 0.85 : 1,
                })}>
                <Txt size={adjust(16.5)} weight="heavy" colour={color.green}>
                  {isUr ? 'اگلا قدم →' : 'Next →'}
                </Txt>
              </Pressable>
            </Col>
          )}

          {/* STEP 3: What does your shop make? */}
          {step === 3 && (
            <Col gap={adjust(20, 'height')}>
              <Col gap={adjust(6, 'height')}>
                <Txt head size={adjust(27)} weight="heavy" colour={color.cream} lineHeight={isUr ? adjust(40, 'height') : undefined}>
                  {isUr ? 'آپ کی دکان میں کیا تیار ہوتا ہے؟' : 'What does your shop make?'}
                </Txt>
                <Txt size={adjust(14)} colour={color.onGreenMuted} lineHeight={isUr ? adjust(24, 'height') : undefined}>
                  {isUr ? 'جو بھی آپ سلائی کرتے ہیں وہ منتخب کریں۔' : 'Pick every kind you stitch.'}
                </Txt>
              </Col>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: adjust(10), marginTop: adjust(6, 'height') }}>
                {GARMENT_OPTIONS.map((g) => {
                  const isSelected = selectedGarments.includes(g.name);
                  return (
                    <Pressable
                      key={g.id}
                      onPress={() => toggleGarment(g.name)}
                      style={({ pressed }) => ({
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: adjust(8),
                        paddingVertical: adjust(12, 'height'),
                        paddingHorizontal: adjust(16),
                        borderRadius: 24,
                        borderWidth: 1.5,
                        borderColor: isSelected ? color.gold : 'rgba(255, 255, 255, 0.15)',
                        backgroundColor: isSelected ? 'rgba(193, 154, 63, 0.18)' : 'rgba(255, 255, 255, 0.06)',
                        opacity: pressed ? 0.8 : 1,
                      })}>
                      <Txt size={adjust(18)}>{g.icon}</Txt>
                      <Txt
                        size={adjust(14.5)}
                        weight="bold"
                        colour={isSelected ? color.gold : color.cream}>
                        {isUr ? g.urName : g.name}
                      </Txt>
                      {isSelected && (
                        <Ionicons name="checkmark" size={16} color={color.gold} />
                      )}
                    </Pressable>
                  );
                })}
              </View>

              <Txt size={adjust(12.5)} colour={color.gold} style={{ opacity: 0.9, marginTop: adjust(4, 'height') }}>
                {isUr
                  ? 'صرف ایک منتخب کرنے پر نئے آرڈر میں کپڑوں کا انتخاب خودبخود طے ہوگا۔'
                  : 'One kind only — new orders will skip the garment step.'}
              </Txt>

              {/* Scroll-down Next Button */}
              <Pressable
                onPress={handleNext}
                disabled={!canProceed}
                style={({ pressed }) => ({
                  backgroundColor: canProceed ? color.gold : 'rgba(193, 154, 63, 0.4)',
                  borderRadius: radius.md,
                  paddingVertical: adjust(16, 'height'),
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginTop: adjust(16, 'height'),
                  opacity: pressed ? 0.85 : 1,
                })}>
                <Txt size={adjust(16.5)} weight="heavy" colour={color.green}>
                  {isUr ? 'اگلا قدم →' : 'Next →'}
                </Txt>
              </Pressable>
            </Col>
          )}

          {/* STEP 4: Your stitching rates */}
          {step === 4 && (
            <Col gap={adjust(20, 'height')}>
              <Col gap={adjust(6, 'height')}>
                <Txt head size={adjust(27)} weight="heavy" colour={color.cream} lineHeight={isUr ? adjust(40, 'height') : undefined}>
                  {isUr ? 'آپ کی سلائی کے ریٹ' : 'Your stitching rates'}
                </Txt>
                <Txt size={adjust(14)} colour={color.onGreenMuted} lineHeight={isUr ? adjust(24, 'height') : undefined}>
                  {isUr
                    ? 'نئے آرڈر پر یہ قیمت خود بخود درج ہوگی۔ آپ ہر آرڈر پر اسے بدل سکتے ہیں۔'
                    : 'The price filled in by default on a new order. You can change it per order.'}
                </Txt>
              </Col>

              <Col gap={adjust(12, 'height')} style={{ marginTop: adjust(6, 'height') }}>
                {selectedGarments.map((garment) => {
                  const currentRate = rates[garment] ?? 1100;
                  return (
                    <View
                      key={garment}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        backgroundColor: 'rgba(255, 255, 255, 0.05)',
                        borderWidth: 1,
                        borderColor: color.goldBorderSoft,
                        borderRadius: 16,
                        paddingVertical: adjust(14, 'height'),
                        paddingHorizontal: adjust(16),
                      }}>
                      <Txt size={adjust(15.5)} weight="bold" colour={color.cream}>
                        {garment}
                      </Txt>

                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          backgroundColor: '#0E3326',
                          borderWidth: 1,
                          borderColor: color.goldBorderSoft,
                          borderRadius: 12,
                          paddingHorizontal: adjust(14),
                          paddingVertical: adjust(8, 'height'),
                          gap: adjust(8),
                        }}>
                        <Txt size={adjust(13.5)} weight="bold" colour={color.onGreenMuted}>
                          Rs
                        </Txt>
                        <TextInput
                          value={String(currentRate)}
                          onChangeText={(val) => {
                            const num = parseInt(val.replace(/[^0-9]/g, ''), 10) || 0;
                            setRates((prev) => ({ ...prev, [garment]: num }));
                          }}
                          keyboardType="number-pad"
                          style={{
                            color: color.cream,
                            fontSize: adjust(16),
                            fontWeight: 'bold',
                            minWidth: adjust(50),
                            textAlign: 'right',
                          }}
                        />
                      </View>
                    </View>
                  );
                })}
              </Col>

              {/* Scroll-down Next Button */}
              <Pressable
                onPress={handleNext}
                disabled={!canProceed}
                style={({ pressed }) => ({
                  backgroundColor: canProceed ? color.gold : 'rgba(193, 154, 63, 0.4)',
                  borderRadius: radius.md,
                  paddingVertical: adjust(16, 'height'),
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginTop: adjust(16, 'height'),
                  opacity: pressed ? 0.85 : 1,
                })}>
                <Txt size={adjust(16.5)} weight="heavy" colour={color.green}>
                  {isUr ? 'اگلا قدم →' : 'Next →'}
                </Txt>
              </Pressable>
            </Col>
          )}

          {/* STEP 5: Your mobile number */}
          {step === 5 && (
            <Col gap={adjust(20, 'height')}>
              <Col gap={adjust(6, 'height')}>
                <Txt head size={adjust(27)} weight="heavy" colour={color.cream} lineHeight={isUr ? adjust(40, 'height') : undefined}>
                  {isUr ? 'آپ کا موبائل نمبر' : 'Your mobile number'}
                </Txt>
                <Txt size={adjust(14)} colour={color.onGreenMuted} lineHeight={isUr ? adjust(24, 'height') : undefined}>
                  {isUr
                    ? 'واٹس ایپ پر آرڈر اپ ڈیٹس بھیجنے کے لیے استعمال ہوتا ہے۔ آپ اسے چھوڑ بھی سکتے ہیں۔'
                    : 'Used for order updates you send on WhatsApp. You can skip this.'}
                </Txt>
              </Col>

              {/* Phone Input with Country Selector */}
              <CountryPhoneInput
                country={country}
                onSelectCountry={setCountry}
                value={phone}
                onChangeText={setPhone}
                placeholder={country.placeholder}
              />

              {/* Summary Card */}
              <View
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                  borderWidth: 1,
                  borderColor: color.goldBorderSoft,
                  borderRadius: 16,
                  padding: adjust(18),
                  gap: adjust(12, 'height'),
                  marginTop: adjust(6, 'height'),
                }}>
                <Cap colour={color.gold} style={{ letterSpacing: 1.2 }}>
                  {isUr ? 'آپ کی دکان کی تفصیلات' : 'YOUR SHOP'}
                </Cap>

                <Row justify="space-between" align="center">
                  <Txt size={adjust(12.5)} colour={color.onGreenMuted}>
                    {isUr ? 'آپ کا نام' : 'YOUR NAME'}
                  </Txt>
                  <Txt size={adjust(14)} weight="bold" colour={color.cream}>
                    {ownerName}
                  </Txt>
                </Row>

                <Row justify="space-between" align="center">
                  <Txt size={adjust(12.5)} colour={color.onGreenMuted}>
                    {isUr ? 'دکان کا نام' : 'SHOP NAME'}
                  </Txt>
                  <Txt size={adjust(14)} weight="bold" colour={color.cream}>
                    {shopName}
                  </Txt>
                </Row>

                <Row justify="space-between" align="center">
                  <Txt size={adjust(12.5)} colour={color.onGreenMuted}>
                    {isUr ? 'تیار ہونے والی اشیاء' : 'WHAT DOES YOUR SHOP MAKE?'}
                  </Txt>
                  <Txt size={adjust(14)} weight="bold" colour={color.gold}>
                    {selectedGarments.join(', ')}
                  </Txt>
                </Row>
              </View>

              {/* Scroll-down Create Shop Button */}
              <Pressable
                onPress={handleCreateShop}
                disabled={!canProceed || creating}
                style={({ pressed }) => ({
                  backgroundColor: canProceed ? color.gold : 'rgba(193, 154, 63, 0.4)',
                  borderRadius: radius.md,
                  paddingVertical: adjust(16, 'height'),
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginTop: adjust(14, 'height'),
                  opacity: pressed ? 0.85 : 1,
                })}>
                {creating ? (
                  <ActivityIndicator color={color.green} />
                ) : (
                  <Txt size={adjust(16.5)} weight="heavy" colour={color.green}>
                    {isUr ? 'دکان بنائیں →' : 'Create shop →'}
                  </Txt>
                )}
              </Pressable>
            </Col>
          )}
        </KeyboardAwareScrollView>
    </Screen>
  );
}
