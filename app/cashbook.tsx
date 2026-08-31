import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { useAuth } from '../src/auth/AuthProvider';
import { rs } from '../src/data/model';
import { addExpense, deleteExpense } from '../src/data/repo';
import { DeletionAnalytics } from '../src/firebase/analytics';
import { useShop } from '../src/data/ShopProvider';
import { useDerived } from '../src/data/useDerived';
import { useLang } from '../src/i18n/LangProvider';
import { color, shadow } from '../src/theme/tokens';
import { adjust } from '../src/utils/adjust';
import { Col, Row, SectionHeader } from '../src/ui/primitives';
import { Screen, TopBar } from '../src/ui/Screen';
import { KeyboardAwareScrollView } from '../src/ui/KeyboardAwareScrollView';
import { useToast } from '../src/ui/Toast';
import { Txt } from '../src/ui/Txt';

const PRESET_EXPENSES = [
  { key: 'thread', label: 'Thread 450', name: 'Thread', amt: 450, emoji: '🧵' },
  { key: 'needle', label: 'Needles 150', name: 'Needles', amt: 150, emoji: '🟢' },
  { key: 'button', label: 'Buttons 120', name: 'Buttons', amt: 120, emoji: '🔴' },
  { key: 'zip', label: 'Zip 180', name: 'Zip', amt: 180, emoji: '🤐' },
  { key: 'lining', label: 'Lining cloth 600', name: 'Lining cloth', amt: 600, emoji: '📦' },
  { key: 'press', label: 'Press / iron 300', name: 'Press / iron', amt: 300, emoji: '🪣' },
  { key: 'chai', label: 'Chai 200', name: 'Chai', amt: 200, emoji: '☕' },
  { key: 'transport', label: 'Transport 250', name: 'Transport', amt: 250, emoji: '🛺' },
  { key: 'machine', label: 'Machine repair 800', name: 'Machine repair', amt: 800, emoji: '⚒️' },
  { key: 'bijli', label: 'Bijli bill 1,500', name: 'Bijli bill', amt: 1500, emoji: '💡' },
  { key: 'rent', label: 'Rent 3,000', name: 'Rent', amt: 3000, emoji: '🏠' },
];

export default function CashBook() {
  const router = useRouter();
  const { L, isUr } = useLang();
  const { record } = useAuth();
  const { branch } = useShop();
  const d = useDerived();
  const { toast } = useToast();

  const [label, setLabel] = useState('');
  const [amount, setAmount] = useState('');

  const shopId = record?.shopId ?? '';

  // Formatted date caption for top bar
  const dateCaption = useMemo(() => {
    const now = new Date();
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const months = [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December',
    ];
    const urDays = ['اتوار', 'پیر', 'منگل', 'بدھ', 'جمعرات', 'جمعہ', 'ہفتہ'];
    const urMonths = [
      'جنوری',
      'فروری',
      'مارچ',
      'اپریل',
      'مئی',
      'جون',
      'جولائی',
      'اگست',
      'ستمبر',
      'اکتوبر',
      'نومبر',
      'دسمبر',
    ];

    if (isUr) {
      return `${urDays[now.getDay()]} · ${now.getDate()} ${urMonths[now.getMonth()]} ${now.getFullYear()}`;
    }
    return `${days[now.getDay()]} · ${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;
  }, [isUr]);

  const incomeVal = d.collectedToday;
  const expenseVal = d.expenseTotal;
  const netVal = incomeVal - expenseVal;

  const expenseLabel = (key: string) => {
    if (key.startsWith('custom:')) return key.slice(7);
    if (key === 'wages') return L.wagesExpense ?? 'Wages';
    const found = PRESET_EXPENSES.find((p) => p.key === key);
    if (found) return isUr ? L.expenseNames[key as keyof typeof L.expenseNames] ?? found.name : found.name;
    return L.expenseNames[key as keyof typeof L.expenseNames] ?? key;
  };

  const handleAddPreset = (item: (typeof PRESET_EXPENSES)[number]) => {
    addExpense(shopId, item.key, item.amt, branch);
    toast(`− ${rs(item.amt)} · ${item.name}`, 'receipt-outline');
  };

  const addCustom = () => {
    const amt = parseInt(amount, 10);
    if (!amt || !label.trim()) return;
    addExpense(shopId, `custom:${label.trim()}`, amt, branch);
    toast(`− ${rs(amt)} · ${label.trim()}`, 'receipt-outline');
    setLabel('');
    setAmount('');
  };

  return (
    <Screen>
      <TopBar
        caption={dateCaption}
        title={L.cashbook}
        onBack={() => router.replace('/(owner)/more')}
      />

      <KeyboardAwareScrollView
        contentContainerStyle={{
          padding: adjust(20),
          paddingBottom: adjust(40, 'height'),
          gap: adjust(16, 'height'),
        }}>
        {/* Top Summary Card (3 Columns: Income | Kharcha | Net) */}
        <View
          style={[
            {
              backgroundColor: color.surface,
              borderRadius: 24,
              borderWidth: 1,
              borderColor: color.border,
              paddingVertical: adjust(18, 'height'),
              paddingHorizontal: adjust(12),
            },
            shadow.card,
          ]}>
          <Row align="center" justify="space-between">
            {/* Income */}
            <Col align="center" style={{ flex: 1, gap: adjust(3, 'height') }}>
              <Txt size={adjust(13)} weight="bold" colour={color.muted}>
                {L.income}
              </Txt>
              <Txt size={adjust(15)} weight="heavy" colour={color.green}>
                Rs
              </Txt>
              <Txt num size={adjust(22)} weight="heavy" colour={color.green}>
                {incomeVal.toLocaleString()}
              </Txt>
            </Col>

            <View style={{ width: adjust(1), height: adjust(50, 'height'), backgroundColor: color.border }} />

            {/* Kharcha */}
            <Col align="center" style={{ flex: 1, gap: adjust(3, 'height') }}>
              <Txt size={adjust(13)} weight="bold" colour={color.muted}>
                {L.expenses}
              </Txt>
              <Txt size={adjust(15)} weight="heavy" colour={color.danger}>
                Rs
              </Txt>
              <Txt num size={adjust(22)} weight="heavy" colour={color.danger}>
                {expenseVal.toLocaleString()}
              </Txt>
            </Col>

            <View style={{ width: adjust(1), height: adjust(50, 'height'), backgroundColor: color.border }} />

            {/* Net */}
            <Col align="center" style={{ flex: 1, gap: adjust(3, 'height') }}>
              <Txt size={adjust(13)} weight="bold" colour={color.muted}>
                {L.net}
              </Txt>
              <Txt size={adjust(15)} weight="heavy" colour={color.goldDeep}>
                Rs
              </Txt>
              <Txt num size={adjust(22)} weight="heavy" colour={color.goldDeep}>
                {netVal.toLocaleString()}
              </Txt>
            </Col>
          </Row>
        </View>

        {/* Section: ADD KHARCHA — TAP with Price button */}
        <Col gap={adjust(12)}>
          <SectionHeader
            label={L.addExpense ?? 'ADD KHARCHA — TAP'}
            right={
              <Pressable
                onPress={() => toast('Preset rates are editable in Settings', 'construct-outline')}
                style={({ pressed }) => [
                  {
                    flexDirection: 'row',
                    alignItems: 'center',
                    backgroundColor: color.surface,
                    borderWidth: 1,
                    borderColor: color.border,
                    borderRadius: 999,
                    paddingHorizontal: adjust(10),
                    paddingVertical: adjust(4, 'height'),
                    gap: adjust(4),
                    opacity: pressed ? 0.7 : 1,
                  },
                  shadow.card,
                ]}>
                <Txt size={adjust(11)} weight="heavy" colour={color.ink}>
                  ✏️ Price
                </Txt>
              </Pressable>
            }
          />

          {/* Preset Expense Pills */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: adjust(8) }}>
            {PRESET_EXPENSES.map((item) => (
              <Pressable
                key={item.key}
                onPress={() => handleAddPreset(item)}
                style={({ pressed }) => [
                  {
                    backgroundColor: color.surface,
                    borderWidth: 1,
                    borderColor: color.border,
                    borderRadius: 999,
                    paddingVertical: adjust(9, 'height'),
                    paddingHorizontal: adjust(14),
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: adjust(6),
                    transform: [{ scale: pressed ? 0.95 : 1 }],
                  },
                  shadow.card,
                ]}>
                <Txt size={adjust(14)}>{item.emoji}</Txt>
                <Txt size={adjust(13)} weight="bold" colour={color.ink}>
                  {isUr ? L.expenseTypes[item.key as keyof typeof L.expenseTypes] ?? item.label : item.label}
                </Txt>
              </Pressable>
            ))}
          </View>

          {/* Custom Expense Input Row */}
          <Row gap={adjust(8)} align="center" style={{ marginTop: adjust(4, 'height') }}>
            <TextInput
              value={label}
              onChangeText={setLabel}
              placeholder={L.customExpPh ?? 'Kharcha on what?'}
              placeholderTextColor={color.muted}
              style={{
                flex: 2,
                backgroundColor: color.surface,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: color.border,
                paddingHorizontal: adjust(14),
                height: adjust(48, 'height'),
                fontSize: adjust(14),
                color: color.ink,
              }}
            />
            <TextInput
              value={amount}
              onChangeText={(v) => setAmount(v.replace(/[^\d]/g, ''))}
              placeholder={L.amountPh ?? 'Rs'}
              placeholderTextColor={color.muted}
              keyboardType="number-pad"
              style={{
                flex: 1,
                backgroundColor: color.surface,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: color.border,
                paddingHorizontal: adjust(14),
                height: adjust(48, 'height'),
                fontSize: adjust(14),
                color: color.ink,
                textAlign: 'center',
              }}
            />
            <Pressable
              onPress={addCustom}
              disabled={!label.trim() || !amount}
              style={({ pressed }) => [
                {
                  width: adjust(48),
                  height: adjust(48, 'height'),
                  borderRadius: 14,
                  backgroundColor: color.green,
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: !label.trim() || !amount ? 0.5 : pressed ? 0.8 : 1,
                },
                shadow.card,
              ]}>
              <Ionicons name="add" size={24} color={color.gold} />
            </Pressable>
          </Row>
        </Col>

        {/* Section: TODAY'S ENTRIES */}
        <Col gap={adjust(10)} style={{ marginTop: adjust(6, 'height') }}>
          <SectionHeader label={L.todayEntries ?? "TODAY'S ENTRIES"} />

          {/* Item 1: Collected from customers */}
          <View
            style={[
              {
                backgroundColor: color.surface,
                borderRadius: 18,
                borderWidth: 1,
                borderColor: color.border,
                paddingVertical: adjust(14, 'height'),
                paddingHorizontal: adjust(16),
              },
              shadow.card,
            ]}>
            <Row gap={adjust(12)} align="center">
              <Txt size={adjust(18)}>💰</Txt>
              <Txt size={adjust(14.5)} weight="heavy" colour={color.ink} style={{ flex: 1 }}>
                {L.collectedEntry ?? 'Collected from customers'}
              </Txt>
              <Txt num size={adjust(15)} weight="heavy" colour={color.green}>
                +{rs(incomeVal)}
              </Txt>
            </Row>
          </View>

          {d.todayExpenses.length > 0 ? (
            d.todayExpenses.map((e) => (
              <View
                key={e.id}
                style={[
                  {
                    backgroundColor: color.surface,
                    borderRadius: 18,
                    borderWidth: 1,
                    borderColor: color.border,
                    paddingVertical: adjust(14, 'height'),
                    paddingHorizontal: adjust(16),
                  },
                  shadow.card,
                ]}>
                <Row gap={adjust(12)} align="center">
                  <Txt size={adjust(18)}>🧾</Txt>
                  <Txt size={adjust(14.5)} weight="heavy" colour={color.ink} style={{ flex: 1 }} numberOfLines={1}>
                    {expenseLabel(e.key)}
                  </Txt>
                  <Txt num size={adjust(15)} weight="heavy" colour={color.danger}>
                    −{rs(e.amt)}
                  </Txt>
                  <Pressable
                    onPress={() => {
                      deleteExpense(shopId, e.id);
                      void DeletionAnalytics.logExpenseDeleted(e.id);
                    }}
                    hitSlop={12}
                    accessibilityLabel={L.toastRemoved ?? 'Remove'}>
                    <Ionicons name="close-circle-outline" size={18} color={color.muted} />
                  </Pressable>
                </Row>
              </View>
            ))
          ) : (
            <View
              style={[
                {
                  backgroundColor: color.surface,
                  borderRadius: 18,
                  borderWidth: 1,
                  borderColor: color.border,
                  paddingVertical: adjust(16, 'height'),
                  paddingHorizontal: adjust(16),
                  alignItems: 'center',
                  justifyContent: 'center',
                },
                shadow.card,
              ]}>
              <Txt size={adjust(13)} colour={color.muted} center>
                {isUr ? 'آج کا کوئی خرچہ درج نہیں کیا گیا' : 'No expenses recorded for today'}
              </Txt>
            </View>
          )}
        </Col>
      </KeyboardAwareScrollView>
    </Screen>
  );
}
