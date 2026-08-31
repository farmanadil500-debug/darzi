import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useAuth } from '../src/auth/AuthProvider';
import { rs } from '../src/data/model';
import { updateShop } from '../src/data/repo';
import { useShop } from '../src/data/ShopProvider';
import { useLang } from '../src/i18n/LangProvider';
import { color, radius, shadow } from '../src/theme/tokens';
import { adjust } from '../src/utils/adjust';
import { Btn, Card, Col, Field, Row, Stepper } from '../src/ui/primitives';
import { Screen, TopBar } from '../src/ui/Screen';
import { KeyboardAwareScrollView } from '../src/ui/KeyboardAwareScrollView';
import { useToast } from '../src/ui/Toast';
import { Cap, Txt } from '../src/ui/Txt';
import { openWhatsAppSupport } from '../src/utils/support';

const ALL_GARMENT_OPTIONS = [
  { name: 'Shalwar Kameez', urName: 'شلوار قمیض', icon: '🧵', defaultRate: 1100, iconName: 'shirt-outline' },
  { name: 'Ladies Suit', urName: 'لیڈیز سوٹ', icon: '👗', defaultRate: 1200, iconName: 'woman-outline' },
  { name: 'Waistcoat', urName: 'واسکٹ', icon: '🦺', defaultRate: 1500, iconName: 'layers-outline' },
  { name: 'Uniform', urName: 'یونیفارم', icon: '🎓', defaultRate: 1000, iconName: 'school-outline' },
  { name: 'Pant-Shirt', urName: 'پینٹ شرٹ', icon: '👔', defaultRate: 1300, iconName: 'man-outline' },
  { name: 'Alteration', urName: 'الٹریشن', icon: '✂️', defaultRate: 400, iconName: 'cut-outline' },
] as const;

export default function Settings() {
  const router = useRouter();
  const { L, isUr } = useLang();
  const { record } = useAuth();
  const { shop } = useShop();
  const { toast } = useToast();

  const [name, setName] = useState('');
  const [sms, setSms] = useState('');
  const [selectedGarments, setSelectedGarments] = useState<string[]>(['Shalwar Kameez']);
  const [rates, setRates] = useState<Record<string, number>>({
    'Shalwar Kameez': 1100,
    'Ladies Suit': 1200,
    'Waistcoat': 1500,
    'Uniform': 1000,
    'Pant-Shirt': 1300,
    'Alteration': 400,
  });

  const shopId = record?.shopId ?? '';

  useEffect(() => {
    if (shop) {
      setName(shop.name);
      setSms(shop.smsTemplate ?? L.smsPreview);
      if (shop.garments && shop.garments.length > 0) {
        setSelectedGarments(shop.garments);
      }
      if (shop.rates) {
        setRates((prev) => ({ ...prev, ...shop.rates }));
      } else if (shop.prices) {
        setRates((prev) => ({
          ...prev,
          'Shalwar Kameez': shop.prices.suit ?? 1100,
          'Waistcoat': shop.prices.waistcoat ?? 1500,
          'Alteration': shop.prices.alteration ?? 400,
        }));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shop?.id, shop?.name, shop?.smsTemplate, shop?.garments, shop?.rates]);

  const initialGarments = useMemo(
    () => (shop?.garments && shop.garments.length > 0 ? shop.garments : ['Shalwar Kameez']),
    [shop?.garments],
  );

  const initialRates = useMemo(
    () =>
      shop?.rates ?? {
        'Shalwar Kameez': shop?.prices?.suit ?? 1100,
        'Ladies Suit': 1200,
        'Waistcoat': shop?.prices?.waistcoat ?? 1500,
        'Uniform': 1000,
        'Pant-Shirt': 1300,
        'Alteration': shop?.prices?.alteration ?? 400,
      },
    [shop?.rates, shop?.prices],
  );

  const isGarmentsChanged = useMemo(() => {
    if (selectedGarments.length !== initialGarments.length) return true;
    return selectedGarments.some((g) => !initialGarments.includes(g));
  }, [selectedGarments, initialGarments]);

  const isRatesChanged = useMemo(() => {
    return selectedGarments.some((g) => (rates[g] ?? 1100) !== (initialRates[g] ?? 1100));
  }, [selectedGarments, rates, initialRates]);

  const hasGarmentUpdates = isGarmentsChanged || isRatesChanged;

  const toggleGarment = (garmentName: string) => {
    setSelectedGarments((prev) => {
      if (prev.includes(garmentName)) {
        if (prev.length === 1) {
          toast(isUr ? 'کم از کم ایک چیز کا ہونا ضروری ہے' : 'At least 1 garment must remain', 'warning');
          return prev;
        }
        return prev.filter((g) => g !== garmentName);
      }
      return [...prev, garmentName];
    });
  };

  const changeRate = (garmentName: string, delta: number) => {
    setRates((prev) => {
      const current = prev[garmentName] ?? 1100;
      return {
        ...prev,
        [garmentName]: Math.max(100, current + delta),
      };
    });
  };

  const saveGarmentsAndRates = () => {
    if (selectedGarments.length === 0) {
      toast(isUr ? 'کم از کم ایک چیز منتخب کریں' : 'Select at least 1 garment', 'warning');
      return;
    }
    updateShop(shopId, {
      garments: selectedGarments,
      rates,
      prices: {
        suit: rates['Shalwar Kameez'] ?? shop?.prices?.suit ?? 2500,
        waistcoat: rates['Waistcoat'] ?? shop?.prices?.waistcoat ?? 3500,
        alteration: rates['Alteration'] ?? shop?.prices?.alteration ?? 500,
      },
    });
    toast(isUr ? 'کپڑے اور ریٹ محفوظ ہوگئے' : 'Garments & rates saved', 'checkmark-circle');
  };

  return (
    <Screen>
      <TopBar title={L.settings} onBack={() => router.replace('/(owner)/more')} />

      <KeyboardAwareScrollView
        contentContainerStyle={{
          padding: adjust(22),
          paddingBottom: adjust(60, 'height'),
          gap: adjust(20, 'height'),
        }}>
          
          {/* Section 1: Shop Name */}
          <Col gap={adjust(9)}>
            <Cap colour={color.muted}>{L.shopNameSetting}</Cap>
            <Field value={name} onChangeText={setName} placeholder={L.shopNamePh} />
            {name.trim() !== shop?.name && name.trim().length > 1 && (
              <Btn
                label={L.saveWord}
                tone="green"
                onPress={() => {
                  updateShop(shopId, { name: name.trim() });
                  toast(name.trim(), 'checkmark-circle');
                }}
              />
            )}
          </Col>

          {/* Section 2: Garments & Stitching Rates (Add/Remove & Update Rates) */}
          <Col gap={adjust(12)}>
            <Col gap={adjust(4)}>
              <Cap colour={color.muted} style={{ letterSpacing: 1.2, fontWeight: '700' }}>
                {isUr ? 'سلائی کے کپڑے اور ریٹ' : 'GARMENTS & BASE RATES'}
              </Cap>
              <Txt size={adjust(13)} colour={color.muted}>
                {isUr
                  ? 'وہ کپڑے منتخب کریں جو آپ کی دکان پر سلے جاتے ہیں اور ان کے ریٹ سیٹ کریں۔'
                  : 'Select what your shop makes and set the default rates for new orders.'}
              </Txt>
            </Col>

            {/* Garment Toggles (Add / Remove) */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: adjust(10) }}>
              {ALL_GARMENT_OPTIONS.map((g) => {
                const isSelected = selectedGarments.includes(g.name);
                return (
                  <Pressable
                    key={g.name}
                    onPress={() => toggleGarment(g.name)}
                    style={({ pressed }) => [
                      {
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: adjust(8),
                        paddingVertical: adjust(10, 'height'),
                        paddingHorizontal: adjust(14),
                        borderRadius: 20,
                        borderWidth: 1.5,
                        borderColor: isSelected ? color.green : color.border,
                        backgroundColor: isSelected ? '#EDF5F2' : color.surface,
                        opacity: pressed ? 0.75 : 1,
                      },
                      shadow.card,
                    ]}>
                    <Txt size={adjust(16)}>{g.icon}</Txt>
                    <Txt
                      size={adjust(13.5)}
                      weight={isSelected ? 'heavy' : 'bold'}
                      colour={isSelected ? color.green : color.ink}>
                      {isUr ? g.urName : g.name}
                    </Txt>
                    {isSelected && (
                      <Ionicons name="checkmark-circle" size={16} color={color.green} />
                    )}
                  </Pressable>
                );
              })}
            </View>

            {/* Helper Info Tag */}
            <View
              style={{
                backgroundColor: selectedGarments.length === 1 ? '#FFF8E7' : '#F5F7FA',
                paddingVertical: adjust(8, 'height'),
                paddingHorizontal: adjust(12),
                borderRadius: 12,
                borderWidth: 1,
                borderColor: selectedGarments.length === 1 ? color.goldBorderSoft : color.border,
              }}>
              <Txt size={adjust(12)} colour={selectedGarments.length === 1 ? color.goldDeep : color.muted}>
                {selectedGarments.length === 1
                  ? isUr
                    ? '💡 صرف 1 کپڑا فعال ہے — نیا آرڈر شروع کرنے پر کپڑے کی اسکرین خودبخود اسکیپ ہو کر ناپ اسکرین کھلے گی۔'
                    : '💡 Only 1 garment active — New orders will automatically skip the garment screen straight to Naap.'
                  : isUr
                    ? `💡 ${selectedGarments.length} کپڑے فعال ہیں — نئے آرڈر میں یہی آپشنز نظر آئیں گے۔`
                    : `💡 ${selectedGarments.length} garments active — New orders will show these options.`}
              </Txt>
            </View>

            {/* Rate Adjuster for Selected Garments */}
            <Card padded={false}>
              {selectedGarments.map((garmentName, i) => {
                const currentRate = rates[garmentName] ?? 1100;
                const opt = ALL_GARMENT_OPTIONS.find((o) => o.name === garmentName);
                return (
                  <Row
                    key={garmentName}
                    gap={adjust(10)}
                    style={{
                      padding: adjust(14),
                      borderTopWidth: i === 0 ? 0 : 1,
                      borderTopColor: color.border,
                      alignItems: 'center',
                    }}>
                    <Txt size={adjust(18)}>{opt?.icon ?? '🧵'}</Txt>
                    <Col style={{ flex: 1 }}>
                      <Txt size={adjust(14.5)} weight="heavy" colour={color.ink}>
                        {isUr ? opt?.urName : garmentName}
                      </Txt>
                    </Col>
                    <Stepper
                      value={rs(currentRate)}
                      onDec={() => changeRate(garmentName, -100)}
                      onInc={() => changeRate(garmentName, 100)}
                    />
                  </Row>
                );
              })}
            </Card>

            {/* Save Garments & Rates Button */}
            {hasGarmentUpdates && (
              <Btn
                label={isUr ? 'کپڑے اور ریٹ محفوظ کریں' : 'Save Garments & Rates'}
                tone="green"
                onPress={saveGarmentsAndRates}
              />
            )}
          </Col>

          {/* Section 3: SMS Template */}
          <Col gap={adjust(9)}>
            <Cap colour={color.muted}>{L.smsTemplate}</Cap>
            <Field
              value={sms}
              onChangeText={setSms}
              multiline
              style={{ minHeight: adjust(96, 'height'), textAlignVertical: 'top' }}
            />
            <Txt size={adjust(12)} colour={color.muted}>
              {L.smsEditHint}
            </Txt>
            {sms !== (shop?.smsTemplate ?? L.smsPreview) && (
              <Btn
                label={L.saveWord}
                tone="green"
                onPress={() => {
                  updateShop(shopId, { smsTemplate: sms });
                  toast(L.smsTemplate, 'checkmark-circle');
                }}
              />
            )}
          </Col>

          {/* Section 4: Help and Support */}
          <Col gap={adjust(9)}>
            <Cap colour={color.muted}>{L.helpAndSupport}</Cap>
            <Card onPress={() => openWhatsAppSupport()}>
              <Col gap={adjust(12)}>
                <Row gap={adjust(12)}>
                  <Ionicons name="logo-whatsapp" size={22} color={color.green} />
                  <Col style={{ flex: 1 }}>
                    <Txt size={adjust(15)} weight="bold">
                      {L.needHelp}
                    </Txt>
                    <Txt size={adjust(12.5)} colour={color.muted}>
                      03491089456 · {L.whatsappHelpSub}
                    </Txt>
                  </Col>
                </Row>
                <Btn label={L.whatsappBtn} tone="outline" onPress={() => openWhatsAppSupport()} />
              </Col>
            </Card>
          </Col>

        </KeyboardAwareScrollView>
    </Screen>
  );
}
