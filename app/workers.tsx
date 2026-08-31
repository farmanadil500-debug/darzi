import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  View,
} from 'react-native';

import { useAuth } from '../src/auth/AuthProvider';
import {
  DEFAULT_COUNTRY,
  formatLocal,
  isValidCountryPhone,
  toE164WithCountry,
  type Country,
} from '../src/auth/phone';
import { rs, WORKER_ROLES, type Worker, type WorkerRole } from '../src/data/model';
import { addWorker, deleteWorker, payWages, restoreWorker, updateWorker } from '../src/data/repo';
import { DeletionAnalytics } from '../src/firebase/analytics';
import { useShop } from '../src/data/ShopProvider';
import { useDerived } from '../src/data/useDerived';
import { useLang } from '../src/i18n/LangProvider';
import { color, radius, shadow } from '../src/theme/tokens';
import { adjust } from '../src/utils/adjust';
import { AmountSheet } from '../src/ui/AmountSheet';
import { CountryPhoneInput } from '../src/ui/CountryPhoneInput';
import { Avatar, Btn, Card, Col, EmptyState, Field, Row, Stepper } from '../src/ui/primitives';
import { Screen } from '../src/ui/Screen';
import { KeyboardAwareScrollView } from '../src/ui/KeyboardAwareScrollView';
import { Sheet } from '../src/ui/Sheet';
import { SyncBanner } from '../src/ui/SyncBanner';
import { useToast } from '../src/ui/Toast';
import { Cap, Txt } from '../src/ui/Txt';

export default function Workers() {
  const router = useRouter();
  const { L, isUr } = useLang();
  const { record } = useAuth();
  const { shop, workers, branch, customers } = useShop();
  const d = useDerived();
  const { toast } = useToast();

  // Add Worker Form state
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState<Country>(DEFAULT_COUNTRY);
  const [role, setRole] = useState<WorkerRole>('stitch');
  const [rate, setRate] = useState(500);

  // Edit Worker Form state
  const [editingWorker, setEditingWorker] = useState<Worker | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editCountry, setEditCountry] = useState<Country>(DEFAULT_COUNTRY);
  const [editRole, setEditRole] = useState<WorkerRole>('stitch');
  const [editRate, setEditRate] = useState(500);

  // Payment state
  const [paying, setPaying] = useState<Worker | null>(null);
  const [payMethod, setPayMethod] = useState(0);

  const shopId = record?.shopId ?? '';

  const canAdd = name.trim().length > 1 && isValidCountryPhone(phone, country);

  const phoneTaken = (e164: string, exceptId?: string) =>
    workers.some((w) => w.id !== exceptId && w.phone === e164) ||
    customers.some((c) => c.phone === e164);

  const handleAddWorker = () => {
    if (!canAdd) {
      toast(L.workerNeedPhone, 'warning');
      return;
    }
    const e164 = toE164WithCountry(phone, country);
    if (!e164) {
      toast(isUr ? 'فون نمبر درست نہیں ہے' : 'Please enter a valid phone number', 'warning');
      return;
    }
    if (phoneTaken(e164)) {
      toast(L.phoneTaken, 'warning');
      return;
    }
    addWorker(shopId, {
      name: name.trim(),
      phone: e164,
      role,
      rate,
    });
    toast(`${name.trim()} ${L.toastWorker}`, 'checkmark-circle');
    setName('');
    setPhone('');
    setCountry(DEFAULT_COUNTRY);
    setRole('stitch');
    setRate(500);
  };

  const openEditWorker = (w: Worker) => {
    setEditingWorker(w);
    setEditName(w.name);
    setEditPhone(w.phone ? formatLocal(w.phone) : '');
    setEditCountry(DEFAULT_COUNTRY);
    setEditRole(w.role);
    setEditRate(w.rate);
  };

  const handleSaveEdit = () => {
    if (!editingWorker) return;
    if (editName.trim().length < 2) {
      toast(isUr ? 'براہ کرم کاریگر کا نام لکھیں' : 'Please enter a valid worker name', 'warning');
      return;
    }
    const e164 = editPhone ? toE164WithCountry(editPhone, editCountry) || '' : '';
    if (e164 && phoneTaken(e164, editingWorker.id)) {
      toast(L.phoneTaken, 'warning');
      return;
    }

    updateWorker(
      shopId,
      editingWorker.id,
      {
        name: editName.trim(),
        phone: e164,
        role: editRole,
        rate: editRate,
      },
      editingWorker.phone,
    );
    toast(isUr ? 'کاریگر کا ریکارڈ اپ ڈیٹ ہو گیا' : 'Worker profile updated', 'checkmark-circle');
    setEditingWorker(null);
  };

  const handleDeleteWorker = (w: Worker) => {
    Alert.alert(
      isUr ? 'کاریگر ہٹائیں؟' : 'Remove Worker?',
      isUr
        ? `کیا آپ واقعی ${w.name} کو دکان سے ہٹانا چاہتے ہیں؟`
        : `Are you sure you want to remove ${w.name} from the shop?`,
      [
        { text: isUr ? 'منسوخ' : 'Cancel', style: 'cancel' },
        {
          text: isUr ? 'ہٹائیں' : 'Remove',
          style: 'destructive',
          onPress: () => {
            deleteWorker(shopId, w);
            void DeletionAnalytics.logWorkerDeleted(w.id, w.name);
            toast(`${w.name} ${isUr ? 'ہٹا دیا گیا' : 'removed'}`, 'trash-outline');
          },
        },
      ],
    );
  };

  const handleConfirmPayment = (amount: number) => {
    if (!paying) return;
    const workerName = paying.name;
    const workerId = paying.id;
    payWages(shopId, { workerId, amt: amount, branch });
    toast(`Rs ${amount.toLocaleString('en-US')} paid to ${workerName}`, 'checkmark-circle');
    setPaying(null);
  };

  return (
    <Screen>
      {/* Top Header in Dark Green */}
      <View
        style={{
          backgroundColor: color.green,
          paddingHorizontal: adjust(20),
          paddingTop: adjust(12, 'height'),
          paddingBottom: adjust(16, 'height'),
        }}>
        <Row gap={adjust(12)} align="center">
          <Pressable
            onPress={() => router.replace('/(owner)/more')}
            hitSlop={10}
            style={({ pressed }) => ({
              width: adjust(38),
              height: adjust(38, 'height'),
              borderRadius: adjust(38) / 2,
              backgroundColor: pressed ? 'rgba(193, 154, 63, 0.25)' : 'rgba(255, 255, 255, 0.1)',
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1,
              borderColor: color.goldBorderSoft,
            })}>
            <Ionicons
              name={isUr ? 'chevron-forward' : 'chevron-back'}
              size={20}
              color={color.gold}
            />
          </Pressable>

          <Col style={{ flex: 1 }}>
            <Cap colour={color.gold} style={{ letterSpacing: 1.5 }}>
              {(shop?.name ?? 'Darzi').toUpperCase()}
            </Cap>
            <Txt head size={adjust(24)} weight="heavy" colour={color.cream} lineHeight={isUr ? adjust(36, 'height') : undefined}>
              {L.workersWages}
            </Txt>
          </Col>
        </Row>
      </View>

      <SyncBanner />

      <KeyboardAwareScrollView
        contentContainerStyle={{
          paddingHorizontal: adjust(18),
          paddingTop: adjust(14, 'height'),
          paddingBottom: adjust(60, 'height'),
          gap: adjust(14, 'height'),
        }}>
          {/* Workers List Cards */}
          <Col gap={adjust(12)}>
            {workers.length === 0 ? (
              <EmptyState icon="cut-outline" title={isUr ? 'کوئی کاریگر نہیں' : 'No Workers Yet'} />
            ) : (
              workers.map((w) => {
                const due = d.workerDue(w);
                const roleLabel = L.workerRoles[w.role] ?? w.role;
                return (
                  <Card
                    key={w.id}
                    style={[
                      {
                        backgroundColor: color.surface,
                        borderRadius: 18,
                        padding: adjust(16),
                        gap: adjust(12, 'height'),
                      },
                      shadow.card,
                    ]}>
                    {/* Top Row: Avatar + Name & Subtitle + Wage & Pay Button */}
                    <Row align="center" gap={adjust(12)}>
                      {/* Avatar */}
                      <Avatar initials={d.workerInitials(w.id)} size={44} />

                      {/* Name & Role/Rate */}
                      <Col style={{ flex: 1 }} gap={adjust(2)}>
                        <Txt size={adjust(15.5)} weight="heavy" colour={color.ink} numberOfLines={1}>
                          {w.name}
                        </Txt>
                        <Txt size={adjust(12.5)} colour={color.muted} numberOfLines={1}>
                          {roleLabel} · {rs(w.rate)} {L.perPiece}
                        </Txt>
                      </Col>

                      {/* Wage Balance & Pay Button */}
                      <Col align="flex-end" gap={adjust(4)}>
                        <Txt num size={adjust(15.5)} weight="heavy" colour={color.green}>
                          {rs(due)}
                        </Txt>
                        <Pressable
                          onPress={() => setPaying(w)}
                          style={({ pressed }) => ({
                            backgroundColor: color.goldBg,
                            borderRadius: radius.chip,
                            borderWidth: 1,
                            borderColor: color.gold,
                            paddingVertical: adjust(5, 'height'),
                            paddingHorizontal: adjust(12),
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: adjust(5),
                            opacity: pressed ? 0.8 : 1,
                          })}>
                          <Txt size={adjust(12)}>💵</Txt>
                          <Txt size={adjust(12.5)} weight="heavy" colour={color.goldDeep}>
                            {L.payWages}
                          </Txt>
                        </Pressable>
                      </Col>
                    </Row>

                    {/* Divider */}
                    <View style={{ height: adjust(1, 'height'), backgroundColor: color.border }} />

                    {/* Bottom Row: Phone on left, Edit & Delete buttons on right */}
                    <Row align="center" justify="space-between">
                      {/* Phone */}
                      <Pressable
                        onPress={() => {
                          if (w.phone) void Linking.openURL(`tel:${w.phone}`);
                        }}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: adjust(6) }}>
                        <Ionicons name="phone-portrait-outline" size={14} color={color.muted} />
                        <Txt num size={adjust(13)} weight="bold" colour={color.ink}>
                          {formatLocal(w.phone)}
                        </Txt>
                      </Pressable>

                      {/* Actions: Edit & Delete */}
                      <Row gap={adjust(8)} align="center">
                        {/* Edit Button */}
                        <Pressable
                          onPress={() => openEditWorker(w)}
                          style={({ pressed }) => ({
                            width: adjust(36),
                            height: adjust(36, 'height'),
                            borderRadius: adjust(36) / 2,
                            backgroundColor: color.neutralBg,
                            borderWidth: 1,
                            borderColor: color.border,
                            alignItems: 'center',
                            justifyContent: 'center',
                            opacity: pressed ? 0.75 : 1,
                          })}>
                          <Ionicons name="swap-horizontal" size={16} color={color.ink} />
                        </Pressable>

                        {/* Delete Button */}
                        <Pressable
                          onPress={() => handleDeleteWorker(w)}
                          style={({ pressed }) => ({
                            width: adjust(36),
                            height: adjust(36, 'height'),
                            borderRadius: adjust(36) / 2,
                            backgroundColor: color.dangerBg,
                            borderWidth: 1,
                            borderColor: color.dangerBorder,
                            alignItems: 'center',
                            justifyContent: 'center',
                            opacity: pressed ? 0.75 : 1,
                          })}>
                          <Ionicons name="trash-outline" size={16} color={color.danger} />
                        </Pressable>
                      </Row>
                    </Row>
                  </Card>
                );
              })
            )}
          </Col>

          {/* Inline Add New Worker Section */}
          <Card
            style={[
              {
                backgroundColor: color.surface,
                borderRadius: 20,
                padding: adjust(16),
                gap: adjust(12, 'height'),
                marginTop: adjust(6, 'height'),
              },
              shadow.card,
            ]}>
            <Cap colour={color.gold}>{L.newWorkerCap}</Cap>

            {/* Worker Name Input */}
            <Field
              value={name}
              onChangeText={setName}
              placeholder={L.workerNamePlaceholder}
            />

            {/* Phone Number Input */}
            <CountryPhoneInput
              country={country}
              onSelectCountry={setCountry}
              value={phone}
              onChangeText={setPhone}
              placeholder={country.placeholder}
            />

            <Txt size={adjust(12)} colour={color.muted}>
              {L.workerPhoneHint}
            </Txt>

            {/* Role Selection Chips (Stitching, Ladies suits, Cutting, Helper) */}
            <Col gap={adjust(6)}>
              <Txt size={adjust(12.5)} weight="bold" colour={color.muted}>
                {L.roleCap}
              </Txt>
              <Row gap={adjust(8)} style={{ flexWrap: 'wrap' }}>
                {WORKER_ROLES.map((r) => {
                  const isSelected = role === r;
                  return (
                    <Pressable
                      key={r}
                      onPress={() => setRole(r)}
                      style={({ pressed }) => ({
                        backgroundColor: isSelected ? color.green : color.surface,
                        borderWidth: 1,
                        borderColor: isSelected ? color.green : color.border,
                        borderRadius: radius.chip,
                        paddingVertical: isUr ? adjust(6, 'height') : adjust(8, 'height'),
                        paddingHorizontal: adjust(14),
                        alignItems: 'center',
                        justifyContent: 'center',
                        opacity: pressed ? 0.85 : 1,
                      })}>
                      <Txt
                        size={adjust(13)}
                        weight="bold"
                        lineHeight={isUr ? adjust(26, 'height') : undefined}
                        colour={isSelected ? '#FFFFFF' : color.ink}>
                        {L.workerRoles[r]}
                      </Txt>
                    </Pressable>
                  );
                })}
              </Row>
            </Col>

            {/* Rate / piece Stepper */}
            <Row align="center" justify="space-between" style={{ paddingTop: adjust(4, 'height') }}>
              <Txt size={adjust(14)} weight="bold" colour={color.ink}>
                {L.ratePerPiece}
              </Txt>
              <Stepper
                value={rs(rate)}
                onDec={() => setRate((cur) => Math.max(50, cur - 50))}
                onInc={() => setRate((cur) => cur + 50)}
                width={80}
              />
            </Row>

            {/* + Add Worker Button */}
            <Pressable
              onPress={handleAddWorker}
              disabled={!canAdd}
              style={({ pressed }) => ({
                backgroundColor: canAdd ? color.green : '#EAE5DB',
                borderRadius: radius.md,
                paddingVertical: adjust(14, 'height'),
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: 1,
                borderColor: canAdd ? color.green : color.border,
                marginTop: adjust(4, 'height'),
                opacity: pressed ? 0.85 : 1,
              })}>
              <Row gap={adjust(6)} align="center">
                <Ionicons
                  name="add"
                  size={18}
                  color={canAdd ? color.gold : color.muted}
                />
                <Txt
                  size={adjust(15)}
                  weight="heavy"
                  colour={canAdd ? color.gold : color.muted}
                  lineHeight={isUr ? adjust(28, 'height') : undefined}>
                  {L.addWorkerCta}
                </Txt>
              </Row>
            </Pressable>
          </Card>
      </KeyboardAwareScrollView>

      {/* Edit Worker Sheet */}
      <Sheet
        visible={!!editingWorker}
        onClose={() => setEditingWorker(null)}
        title={isUr ? 'کاریگر کی تفصیلات تبدیل کریں' : 'Edit Worker'}>
        <Col gap={adjust(12)}>
          <Field
            value={editName}
            onChangeText={setEditName}
            placeholder={L.workerNamePlaceholder}
          />
          <CountryPhoneInput
            country={editCountry}
            onSelectCountry={setEditCountry}
            value={editPhone}
            onChangeText={setEditPhone}
            placeholder={editCountry.placeholder}
          />

          <Col gap={adjust(6)}>
            <Txt size={adjust(12.5)} weight="bold" colour={color.muted}>
              {L.roleCap}
            </Txt>
            <Row gap={adjust(8)} style={{ flexWrap: 'wrap' }}>
              {WORKER_ROLES.map((r) => {
                const isSelected = editRole === r;
                return (
                  <Pressable
                    key={r}
                    onPress={() => setEditRole(r)}
                    style={({ pressed }) => ({
                      backgroundColor: isSelected ? color.green : color.surface,
                      borderWidth: 1,
                      borderColor: isSelected ? color.green : color.border,
                      borderRadius: radius.chip,
                      paddingVertical: isUr ? adjust(6, 'height') : adjust(8, 'height'),
                      paddingHorizontal: adjust(14),
                      opacity: pressed ? 0.85 : 1,
                    })}>
                    <Txt
                      size={adjust(13)}
                      weight="bold"
                      lineHeight={isUr ? adjust(26, 'height') : undefined}
                      colour={isSelected ? '#FFFFFF' : color.ink}>
                      {L.workerRoles[r]}
                    </Txt>
                  </Pressable>
                );
              })}
            </Row>
          </Col>

          <Row align="center" justify="space-between" style={{ paddingTop: adjust(4, 'height') }}>
            <Txt size={adjust(14)} weight="bold" colour={color.ink}>
              {L.ratePerPiece}
            </Txt>
            <Stepper
              value={rs(editRate)}
              onDec={() => setEditRate((cur) => Math.max(50, cur - 50))}
              onInc={() => setEditRate((cur) => cur + 50)}
              width={80}
            />
          </Row>

          <Btn
            label={L.saveWord}
            tone="green"
            onPress={handleSaveEdit}
          />
        </Col>
      </Sheet>

      {/* Wage Pay Sheet */}
      <AmountSheet
        visible={!!paying}
        onClose={() => setPaying(null)}
        target={
          paying
            ? {
                name: paying.name,
                initials: d.workerInitials(paying.id),
                sub: `${L.workerRoles[paying.role] ?? paying.role} · ${rs(paying.rate)} ${L.perPiece}`,
                due: d.workerDue(paying),
              }
            : null
        }
        title={L.payWagesTitle}
        dueLabel={L.workerDueCap}
        amountCap={L.payAmountCap}
        ctaWord={L.payWages}
        afterLabel={L.afterThis}
        onConfirm={handleConfirmPayment}
        methods={L.payNames}
        method={payMethod}
        onMethod={setPayMethod}
      />
    </Screen>
  );
}
