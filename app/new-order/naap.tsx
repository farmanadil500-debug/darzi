import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { useAuth } from '../../src/auth/AuthProvider';
import { NAAP_KEYS, type NaapKey } from '../../src/data/model';
import { saveCustomerNaapAndStyle, updateOrder } from '../../src/data/repo';
import { useDerived } from '../../src/data/useDerived';
import { useLang } from '../../src/i18n/LangProvider';
import { useNewOrder } from '../../src/order/NewOrderProvider';
import { BusinessAnalytics, OrderFunnelAnalytics } from '../../src/firebase/analytics';
import { color, shadow } from '../../src/theme/tokens';
import { adjust } from '../../src/utils/adjust';
import { NaapIcon } from '../../src/ui/NaapIcon';
import { StyleIcon } from '../../src/ui/StyleIcon';
import { KeyboardAwareScrollView } from '../../src/ui/KeyboardAwareScrollView';
import { Col, Row, SectionHeader } from '../../src/ui/primitives';
import { Screen, TopBar } from '../../src/ui/Screen';
import { useToast } from '../../src/ui/Toast';
import { Cap, Txt } from '../../src/ui/Txt';

export default function StepNaap() {
  const router = useRouter();
  const { L, isUr, fwdArrow } = useLang();
  const { record } = useAuth();
  const d = useDerived();
  const { draft, patch } = useNewOrder();
  const { toast } = useToast();

  /** Which measurement row is open for direct typing (null = steppers only) */
  const [typing, setTyping] = React.useState<NaapKey | null>(null);
  const [typed, setTyped] = React.useState('');

  const shopId = record?.shopId ?? '';
  const editing = draft.editingOrder;
  const isEditingCustomer = !!draft.editingCustomer;
  const custName = draft.cust ? d.custName(draft.cust) : 'Ahmed Raza';

  React.useEffect(() => {
    void OrderFunnelAnalytics.logStepStarted(3, 'naap');
  }, []);

  /** Inches typed into a row → quarter-inches, or null if it isn't a usable number */
  const quartersFromTyped = (text: string) => {
    const inches = parseFloat(text.replace(',', '.'));
    return Number.isFinite(inches) && inches > 0 ? Math.round(inches * 4) : null;
  };

  const bump = (key: NaapKey, delta: number) => {
    // Tapping ± blurs an open input first; step from what was typed, not the stale draft.
    const pending = typing === key ? quartersFromTyped(typed) : null;
    if (typing === key) {
      setTyping(null);
      setTyped('');
    }
    patch({ naap: { ...draft.naap, [key]: Math.max(4, (pending ?? draft.naap[key]) + delta) } });
  };

  const formatQuarterValue = (q: number) => {
    const v = q / 4;
    return Number.isInteger(v) ? String(v) : v.toFixed(1);
  };

  /** Open a row for typing, seeded with its current value */
  const openTyping = (key: NaapKey) => {
    setTyping(key);
    setTyped(formatQuarterValue(draft.naap[key]));
  };

  /** Commit a typed inch value, snapped to the nearest quarter */
  const commitTyping = () => {
    if (!typing) return;
    const q = quartersFromTyped(typed);
    if (q !== null) patch({ naap: { ...draft.naap, [typing]: Math.max(4, q) } });
    setTyping(null);
    setTyped('');
  };

  /** Pockets (group 2) toggle; every other group is a single pick */
  const isStyleOn = (group: number, idx: number) =>
    group === 0
      ? draft.style.collar === idx
      : group === 1
        ? draft.style.cuff === idx
        : group === 2
          ? !!draft.style.pockets[idx]
          : (draft.style.daman ?? 0) === idx;

  const pickStyle = (group: number, idx: number) => {
    if (group === 0) patch({ style: { ...draft.style, collar: idx } });
    else if (group === 1) patch({ style: { ...draft.style, cuff: idx } });
    else if (group === 2) {
      const pockets = L.styleGroups[2].map((_, j) =>
        j === idx ? !draft.style.pockets[j] : !!draft.style.pockets[j],
      );
      patch({ style: { ...draft.style, pockets } });
    } else patch({ style: { ...draft.style, daman: idx } });
  };

  const proceed = () => {
    void OrderFunnelAnalytics.logStepCompleted(3, 'naap');
    void BusinessAnalytics.logMeasurementSaved('naap');
    if (isEditingCustomer && draft.editingCustomer) {
      saveCustomerNaapAndStyle(shopId, draft.editingCustomer, draft.naap, draft.style);
      patch({ editingCustomer: null });
      toast(isUr ? 'ناپ اور اسٹائل محفوظ ہوگیا' : 'Naap & Style saved', 'checkmark-circle');
      router.back();
      return;
    }
    if (editing) {
      updateOrder(shopId, editing, { naap: draft.naap, style: draft.style });
      if (draft.cust) saveCustomerNaapAndStyle(shopId, draft.cust, draft.naap, draft.style);
      patch({ editingOrder: null });
      toast(L.saveNaapCta ?? 'Naap saved', 'checkmark-circle');
      router.back();
      return;
    }
    router.push('/new-order/delivery');
  };

  const garmentTitle = L.garments[draft.garment ?? 0] ?? 'Shalwar Kameez';

  return (
    <Screen>
      <TopBar
        caption={
          isEditingCustomer
            ? (isUr ? 'گاہک کا ناپ اور اسٹائل' : 'CUSTOMER NAAP & STYLE')
            : editing
              ? L.editCap
              : L.step2Cap
        }
        title={`${L.naap} · ${garmentTitle}`}
        progress={isEditingCustomer || editing ? undefined : 0.75}
        onBack={() => router.back()}
      />

      <KeyboardAwareScrollView
        contentContainerStyle={{
          padding: adjust(18),
          paddingBottom: adjust(40, 'height'),
          gap: adjust(14, 'height'),
        }}>
        {/* Prefilled Banner */}
        <View
          style={{
            backgroundColor: '#EDF5F2',
            borderWidth: 1,
            borderColor: '#D3E6DF',
            borderRadius: 16,
            paddingVertical: adjust(14, 'height'),
            paddingHorizontal: adjust(16),
            flexDirection: 'row',
            alignItems: 'center',
            gap: adjust(8),
          }}>
          <Ionicons name="checkmark" size={16} color={color.green} />
          <Txt size={adjust(13.5)} weight="heavy" colour={color.green} style={{ flex: 1 }}>
            {isEditingCustomer
              ? isUr
                ? `${custName} کا محفوظ ناپ اور اسٹائل`
                : `Editing saved naap & style for ${custName}`
              : editing
                ? isUr
                  ? 'آرڈر کا ناپ اور اسٹائل'
                  : 'Editing naap & style for this order'
                : `${L.prefilled} ${custName}`}
          </Txt>
        </View>

        {/* Individual Measurement Stepper Cards (11 items) - NOW ON TOP */}
        <SectionHeader
          label={`${L.naap} · ${L.naapUnit}`}
          right={
            <Txt size={adjust(11.5)} colour={color.faint}>
              {isUr ? 'نمبر پر ٹیپ کر کے لکھیں' : 'Tap a number to type it'}
            </Txt>
          }
        />
        <Col gap={adjust(10, 'height')}>
          {NAAP_KEYS.map((key, i) => (
            <View
              key={key}
              style={[
                {
                  backgroundColor: color.surface,
                  borderRadius: 20,
                  borderWidth: 1,
                  borderColor: color.border,
                  paddingVertical: adjust(11, 'height'),
                  paddingHorizontal: adjust(13),
                  flexDirection: isUr ? 'row-reverse' : 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: adjust(8),
                },
                shadow.card,
              ]}>
              {/* Left/Right Label & Large Tailor Diagram Icon */}
              <Row gap={adjust(10)} align="center" style={{ flex: 1 }}>
                <NaapIcon name={key} size={48} />
                <Txt
                  size={adjust(15.5)}
                  weight="heavy"
                  colour={color.ink}
                  style={{ flex: 1 }}
                  lineHeight={isUr ? adjust(24, 'height') : undefined}
                  numberOfLines={1}>
                  {L.naapFields[i]}
                </Txt>
              </Row>

              {/* Steppers & Value Box */}
              <Row gap={adjust(6)} align="center">
                {/* Minus button — hold to step a full inch */}
                <Pressable
                  onPress={() => bump(key, -1)}
                  onLongPress={() => bump(key, -4)}
                  accessibilityLabel={`${L.naapFields[i]} −`}
                  style={({ pressed }) => ({
                    width: adjust(38),
                    height: adjust(38, 'height'),
                    borderRadius: 11,
                    backgroundColor: '#F5EFE6',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: pressed ? 0.7 : 1,
                  })}>
                  <Ionicons name="remove" size={18} color={color.ink} />
                </Pressable>

                {/* Number box — tap to type the value instead of stepping to it */}
                {typing === key ? (
                  <TextInput
                    value={typed}
                    onChangeText={setTyped}
                    onBlur={commitTyping}
                    onSubmitEditing={commitTyping}
                    keyboardType="decimal-pad"
                    returnKeyType="done"
                    selectTextOnFocus
                    autoFocus
                    style={{
                      height: adjust(38, 'height'),
                      minWidth: adjust(56),
                      paddingHorizontal: adjust(8),
                      borderRadius: 11,
                      borderWidth: 1.5,
                      borderColor: color.gold,
                      backgroundColor: '#FFFDF5',
                      textAlign: 'center',
                      fontSize: adjust(16),
                      fontWeight: '700',
                      color: color.green,
                    }}
                  />
                ) : (
                  <Pressable
                    onPress={() => openTyping(key)}
                    accessibilityLabel={`${L.naapFields[i]} ${formatQuarterValue(draft.naap[key])} ${L.naapUnit}`}
                    style={({ pressed }) => ({
                      height: adjust(38, 'height'),
                      minWidth: adjust(56),
                      paddingHorizontal: adjust(8),
                      borderRadius: 11,
                      borderWidth: 1,
                      borderColor: color.border,
                      backgroundColor: pressed ? '#F5EFE6' : '#FAF7F2',
                      alignItems: 'center',
                      justifyContent: 'center',
                    })}>
                    <Txt num size={adjust(16)} weight="heavy" colour={color.green}>
                      {formatQuarterValue(draft.naap[key])}
                    </Txt>
                  </Pressable>
                )}

                {/* Plus button — hold to step a full inch */}
                <Pressable
                  onPress={() => bump(key, 1)}
                  onLongPress={() => bump(key, 4)}
                  accessibilityLabel={`${L.naapFields[i]} +`}
                  style={({ pressed }) => ({
                    width: adjust(38),
                    height: adjust(38, 'height'),
                    borderRadius: 11,
                    backgroundColor: color.green,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: pressed ? 0.7 : 1,
                  })}>
                  <Ionicons name="add" size={18} color={color.gold} />
                </Pressable>
              </Row>
            </View>
          ))}
        </Col>

        {/* Section: STYLE - VISUAL GARMENT OPTIONS */}
        <SectionHeader label={L.styleCap} />

        <View
          style={[
            {
              backgroundColor: '#FFFFFF',
              borderRadius: 24,
              borderWidth: 1,
              borderColor: '#E5E7EB',
              paddingHorizontal: adjust(18),
              paddingVertical: adjust(22, 'height'),
              gap: adjust(22, 'height'),
            },
            shadow.card,
          ]}>
          {L.styleGroupNames.map((groupName, gi) => (
            <React.Fragment key={groupName}>
              {gi > 0 && <View style={{ height: 1, backgroundColor: '#F0F0EE', marginVertical: adjust(4, 'height') }} />}
              <Col gap={adjust(12, 'height')}>
                <Row justify="space-between" align="center">
                  <Cap colour={color.muted} style={{ letterSpacing: 1.2, fontWeight: '700' }}>
                    {groupName}
                  </Cap>
                  {gi === 2 && (
                    <Txt size={adjust(11.5)} colour={color.faint}>
                      {isUr ? 'ایک سے زیادہ چن سکتے ہیں' : 'Multi-select'}
                    </Txt>
                  )}
                </Row>

                {/* Visual Grid of Style Cards */}
                <View
                  style={{
                    flexDirection: isUr ? 'row-reverse' : 'row',
                    flexWrap: 'wrap',
                    rowGap: adjust(14, 'height'),
                    columnGap: adjust(10),
                  }}>
                  {L.styleGroups[gi].map((label, idx) => {
                    const on = isStyleOn(gi, idx);
                    const count = L.styleGroups[gi].length;
                    const isTwoCol = count === 2 || count === 4;

                    return (
                      <Pressable
                        key={label}
                        accessibilityRole={gi === 2 ? 'checkbox' : 'radio'}
                        accessibilityState={{ checked: on, selected: on }}
                        accessibilityLabel={`${groupName}: ${label}`}
                        hitSlop={4}
                        onPress={() => pickStyle(gi, idx)}
                        style={({ pressed }) => ({
                          flex: isTwoCol ? 1 : 1,
                          minWidth: isTwoCol ? '47%' : '30%',
                          minHeight: adjust(124, 'height'),
                          backgroundColor: on ? '#2d6355' : '#FFFFFF',
                          borderWidth: 1.5,
                          borderColor: on ? color.gold : '#E5E7EB',
                          borderRadius: 20,
                          paddingVertical: adjust(18, 'height'),
                          paddingHorizontal: adjust(10),
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: adjust(10, 'height'),
                          position: 'relative',
                          opacity: pressed ? 0.85 : 1,
                          transform: [{ scale: pressed ? 0.98 : 1 }],
                        })}>
                        {/* Selection checkmark badge */}
                        {on && (
                          <View
                            style={{
                              position: 'absolute',
                              top: adjust(7, 'height'),
                              right: isUr ? undefined : adjust(7),
                              left: isUr ? adjust(7) : undefined,
                              width: adjust(22),
                              height: adjust(22, 'height'),
                              borderRadius: adjust(11),
                              backgroundColor: color.gold,
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}>
                            <Ionicons name="checkmark" size={14} color="#0F3D33" />
                          </View>
                        )}

                        {/* Garment Style Line-Art Diagram Icon */}
                        <StyleIcon group={gi} index={idx} size={44} selected={on} />

                        {/* Style Label */}
                        <Txt
                          size={adjust(13)}
                          weight={on ? 'heavy' : 'bold'}
                          center
                          lineHeight={isUr ? adjust(22, 'height') : adjust(18, 'height')}
                          colour={on ? '#FFFFFF' : color.ink}
                          numberOfLines={2}>
                          {label}
                        </Txt>
                      </Pressable>
                    );
                  })}
                </View>
              </Col>
            </React.Fragment>
          ))}
        </View>

        {/* Bottom CTA Button: Naap done → */}
        <Pressable
          onPress={proceed}
          style={({ pressed }) => [
            {
              backgroundColor: color.green,
              borderWidth: 1,
              borderColor: color.gold,
              borderRadius: 18,
              paddingVertical: adjust(16, 'height'),
              alignItems: 'center',
              justifyContent: 'center',
              marginTop: adjust(6, 'height'),
              opacity: pressed ? 0.85 : 1,
            },
            shadow.card,
          ]}>
          <Row gap={adjust(8)} align="center">
            <Txt size={adjust(16)} weight="heavy" colour={color.cream}>
              {isEditingCustomer || editing
                ? isUr
                  ? 'ناپ اور اسٹائل محفوظ کریں'
                  : 'Save naap & style'
                : L.naapDone}
            </Txt>
            <Ionicons
              name={isEditingCustomer || editing ? 'checkmark-circle' : fwdArrow}
              size={17}
              color={color.gold}
            />
          </Row>
        </Pressable>
      </KeyboardAwareScrollView>
    </Screen>
  );
}
