import Ionicons from '@expo/vector-icons/Ionicons';
import { onSnapshot } from '@react-native-firebase/firestore';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, TextInput, View } from 'react-native';

import { useAuth } from '../../src/auth/AuthProvider';
import {
  DEFAULT_COUNTRY,
  formatLocal,
  parsePhoneToCountryAndDigits,
  toE164WithCountry,
  type Country,
} from '../../src/auth/phone';
import {
  DEFAULT_STYLE,
  getShopGarmentIndices,
  getShopGarmentPrice,
  NAAP_KEYS,
  naapOf,
  quarters,
  rs,
  type Customer,
  type OrderStyle,
} from '../../src/data/model';
import { deleteCustomer, restoreCustomer, sub, updateCustomer } from '../../src/data/repo';
import { DeletionAnalytics } from '../../src/firebase/analytics';
import { useShop } from '../../src/data/ShopProvider';
import { useDerived } from '../../src/data/useDerived';
import { dayMonth } from '../../src/i18n/dates';
import { useLang } from '../../src/i18n/LangProvider';
import { useNewOrder } from '../../src/order/NewOrderProvider';
import { color, radius, shadow } from '../../src/theme/tokens';
import { adjust } from '../../src/utils/adjust';
import { CountryPhoneInput } from '../../src/ui/CountryPhoneInput';
import { Btn, Card, Col, Row, StatusBadge } from '../../src/ui/primitives';
import { Screen, TopBar } from '../../src/ui/Screen';
import { KeyboardAwareScrollView } from '../../src/ui/KeyboardAwareScrollView';
import { ConfirmDialog } from '../../src/ui/Sheet';
import { useToast } from '../../src/ui/Toast';
import { Cap, Txt } from '../../src/ui/Txt';

export default function CustomerProfile() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { L, lang, isUr, backArrow, row } = useLang();
  const { record } = useAuth();
  const { customers, orders, loading, shop } = useShop();
  const d = useDerived();
  const { patch, reset } = useNewOrder();
  const { toast, toastUndo } = useToast();

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState<Country>(DEFAULT_COUNTRY);
  const [confirmDel, setConfirmDel] = useState(false);

  const shopId = record?.shopId ?? '';
  const inShopCust = customers.find((c) => c.id === id);
  const [directCust, setDirectCust] = useState<Customer | null>(null);
  const [fetchingDirect, setFetchingDirect] = useState<boolean>(false);

  useEffect(() => {
    if (inShopCust || !shopId || !id) return;
    setFetchingDirect(true);
    return onSnapshot(
      sub(shopId, 'customers', id),
      (snap) => {
        if (snap && snap.exists()) {
          setDirectCust({ id: snap.id, ...(snap.data() as object) } as Customer);
        } else {
          setDirectCust(null);
        }
        setFetchingDirect(false);
      },
      (err) => {
        console.warn('[CustomerProfile] Error fetching customer doc:', err);
        setFetchingDirect(false);
      },
    );
  }, [inShopCust, shopId, id]);

  const cust = inShopCust ?? directCust;

  if (!cust) {
    return (
      <Screen>
        <TopBar title={L.customerCap} />
        <Col style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: adjust(12) }}>
          {loading || fetchingDirect ? (
            <ActivityIndicator color={color.gold} size="large" />
          ) : (
            <Btn label={L.backHome} icon={backArrow} tone="gold" onPress={() => router.replace('/')} />
          )}
        </Col>
      </Screen>
    );
  }

  /** Newest first — the order a shop actually scans this list in. */
  const custOrders = orders
    .filter((o) => o.cust === cust.id)
    .sort((a, b) => b.createdAt - a.createdAt);
  const due = d.customerDue(cust);
  const naap = naapOf(cust.naap);
  const hasOwnNaap = !!cust.naap && Object.keys(cust.naap).length > 0;
  const currentStyle: OrderStyle = {
    collar: cust.style?.collar ?? DEFAULT_STYLE.collar,
    cuff: cust.style?.cuff ?? DEFAULT_STYLE.cuff,
    pockets: cust.style?.pockets ?? DEFAULT_STYLE.pockets,
    daman: cust.style?.daman ?? DEFAULT_STYLE.daman,
  };
  const pockets = L.styleGroups[2].filter((_, i) => currentStyle.pockets[i]);
  /** One read-only line per style group, in the same order as the naap editor. */
  const styleRows = [
    { name: L.styleGroupNames[0], value: L.styleGroups[0][currentStyle.collar] },
    { name: L.styleGroupNames[1], value: L.styleGroups[1][currentStyle.cuff] },
    { name: L.styleGroupNames[2], value: pockets.length ? pockets.join(' · ') : L.noPockets },
    { name: L.styleGroupNames[3], value: L.styleGroups[3][currentStyle.daman ?? 0] },
  ];

  const startEdit = () => {
    setName(cust.name);
    const parsed = parsePhoneToCountryAndDigits(cust.phone);
    setCountry(parsed.country);
    setPhone(parsed.digits);
    setEmail(cust.email ?? '');
    setEditing(true);
  };

  const save = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      toast(L.namePlaceholder, 'warning');
      return;
    }
    const e164 = phone ? toE164WithCountry(phone, country) : null;
    if (phone && !e164) {
      toast(L.phonePlaceholder, 'warning');
      return;
    }
    if (e164 && customers.some((c) => c.id !== cust.id && c.phone === e164)) {
      toast(L.phoneTaken, 'warning');
      return;
    }
    updateCustomer(
      shopId,
      cust.id,
      { name: trimmed, phone: e164 ?? '', email: email.trim() },
      cust.phone,
      cust.email,
    );
    setEditing(false);
    toast(trimmed, 'checkmark-circle');
  };

  /** The saved naap & style live on the customer, so both edit through step 3. */
  const openNaapEditor = () => {
    patch({
      cust: cust.id,
      garment: 0,
      naap: naapOf(cust.naap),
      style: {
        collar: currentStyle.collar,
        cuff: currentStyle.cuff,
        pockets: [...currentStyle.pockets],
        daman: currentStyle.daman,
      },
      editingOrder: null,
      editingCustomer: cust.id,
    });
    router.push('/new-order/naap');
  };

  /** Book a fresh order for this customer, prefilled with their saved naap & style. */
  const startOrder = () => {
    reset();
    const allowed = getShopGarmentIndices(shop);
    if (allowed.length === 1) {
      const onlyGarment = allowed[0];
      const price = getShopGarmentPrice(shop, onlyGarment);
      patch({
        cust: cust.id,
        garment: onlyGarment,
        price,
        naap: naapOf(cust.naap),
        style: {
          collar: currentStyle.collar,
          cuff: currentStyle.cuff,
          pockets: [...currentStyle.pockets],
          daman: currentStyle.daman,
        },
      });
      router.push('/new-order/naap');
    } else {
      patch({
        cust: cust.id,
        naap: naapOf(cust.naap),
        style: {
          collar: currentStyle.collar,
          cuff: currentStyle.cuff,
          pockets: [...currentStyle.pockets],
          daman: currentStyle.daman,
        },
      });
      router.push('/new-order/garment');
    }
  };

  const editHint = (
    <Row gap={adjust(4)} align="center">
      <Ionicons name="create-outline" size={14} color={color.goldDeep} />
      <Txt size={adjust(12.5)} weight="bold" colour={color.goldDeep}>
        {L.editNaapBtn}
      </Txt>
    </Row>
  );

  return (
    <Screen>
      <TopBar
        caption={L.customerCap}
        title={cust.name}
        right={
          editing ? undefined : (
            <Btn
              label={L.editWorker}
              tone="outline"
              onPress={startEdit}
              style={{ paddingVertical: adjust(9, 'height'), paddingHorizontal: adjust(14) }}
            />
          )
        }
      />

      <KeyboardAwareScrollView
        contentContainerStyle={{
          padding: adjust(22),
          paddingBottom: adjust(36, 'height'),
          gap: adjust(12, 'height'),
        }}>
        {/* Customer Profile / Edit Card */}
        <View
          style={[
            {
              backgroundColor: color.surface,
              borderRadius: 24,
              borderWidth: 1,
              borderColor: color.border,
              padding: adjust(18),
              gap: adjust(16, 'height'),
            },
            shadow.card,
          ]}>
          {editing ? (
            /* Full Edit Mode Form without avatar */
            <Col gap={adjust(14, 'height')}>
              <Row justify="space-between" align="center">
                <Cap colour={color.gold} style={{ letterSpacing: 1.2, fontWeight: '700' }}>
                  {isUr ? 'گاہک کی معلومات تبدیل کریں' : 'EDIT CUSTOMER PROFILE'}
                </Cap>
              </Row>

              {/* Field 1: Customer Name */}
              <Col gap={adjust(6, 'height')}>
                <Cap colour={color.muted}>{isUr ? 'گاہک کا نام' : 'CUSTOMER NAME'}</Cap>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder={L.namePlaceholder}
                  placeholderTextColor={color.muted}
                  style={{
                    backgroundColor: '#FFFDF5',
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: '#F3E9D2',
                    height: adjust(52, 'height'),
                    paddingHorizontal: adjust(16),
                    fontSize: adjust(15),
                    color: color.ink,
                    fontWeight: '600',
                    textAlign: isUr ? 'right' : 'left',
                  }}
                />
              </Col>

              {/* Field 2: Phone Number */}
              <Col gap={adjust(6, 'height')}>
                <Cap colour={color.muted}>{isUr ? 'فون نمبر' : 'PHONE NUMBER'}</Cap>
                <CountryPhoneInput
                  country={country}
                  onSelectCountry={setCountry}
                  value={phone}
                  onChangeText={setPhone}
                  placeholder={country.placeholder}
                />
              </Col>

              {/* Field 3: Gmail / Email */}
              <Col gap={adjust(6, 'height')}>
                <Cap colour={color.muted}>{isUr ? 'جی میل / ای میل' : 'GMAIL / EMAIL (OPTIONAL)'}</Cap>
                <View
                  style={{
                    backgroundColor: color.surface,
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: color.border,
                    height: adjust(52, 'height'),
                    paddingHorizontal: adjust(16),
                    flexDirection: row,
                    alignItems: 'center',
                    gap: adjust(10),
                  }}>
                  <Ionicons name="mail-outline" size={18} color={color.muted} />
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    placeholder="e.g. customer@gmail.com"
                    placeholderTextColor={color.muted}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={{
                      flex: 1,
                      fontSize: adjust(15),
                      color: color.ink,
                      textAlign: isUr ? 'right' : 'left',
                    }}
                  />
                </View>
              </Col>

              {/* Action Buttons Row */}
              <Row gap={adjust(10)} style={{ marginTop: adjust(6, 'height') }}>
                <Pressable
                  onPress={() => setEditing(false)}
                  style={({ pressed }) => ({
                    flex: 1,
                    height: adjust(50, 'height'),
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: color.border,
                    backgroundColor: color.surface,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: pressed ? 0.75 : 1,
                  })}>
                  <Txt size={adjust(14)} weight="bold" colour={color.muted}>
                    {L.cancelWord}
                  </Txt>
                </Pressable>

                <Pressable
                  onPress={save}
                  style={({ pressed }) => [
                    {
                      flex: 2,
                      height: adjust(50, 'height'),
                      borderRadius: 14,
                      backgroundColor: color.green,
                      borderWidth: 1,
                      borderColor: color.gold,
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexDirection: row,
                      gap: adjust(6),
                      opacity: pressed ? 0.85 : 1,
                    },
                    shadow.card,
                  ]}>
                  <Ionicons name="checkmark-circle" size={17} color={color.gold} />
                  <Txt size={adjust(14.5)} weight="heavy" colour={color.cream}>
                    {isUr ? 'تبدیلیاں محفوظ کریں' : 'Save Changes'}
                  </Txt>
                </Pressable>
              </Row>
            </Col>
          ) : (
            /* View Mode Profile Summary */
            <Col gap={adjust(12, 'height')}>
              <Col gap={adjust(3, 'height')}>
                <Txt size={adjust(20)} weight="heavy" colour={color.ink} numberOfLines={2}>
                  {cust.name}
                </Txt>
                <Pressable onPress={startEdit} hitSlop={6}>
                  <Row gap={adjust(6)} align="center" style={{ marginTop: adjust(2, 'height') }}>
                    <Ionicons name="call-outline" size={14} color={color.muted} />
                    <Txt num size={adjust(13.5)} colour={cust.phone ? color.muted : color.goldDeep}>
                      {formatLocal(cust.phone) || cust.phone || L.noPhone}
                    </Txt>
                  </Row>
                </Pressable>
                {!!cust.email && (
                  <Row gap={adjust(6)} align="center" style={{ marginTop: adjust(2, 'height') }}>
                    <Ionicons name="mail-outline" size={14} color={color.muted} />
                    <Txt size={adjust(13)} colour={color.muted} numberOfLines={1}>
                      {cust.email}
                    </Txt>
                  </Row>
                )}
                {!!cust.createdAt && (
                  <Row gap={adjust(6)} align="center" style={{ marginTop: adjust(2, 'height') }}>
                    <Ionicons name="time-outline" size={14} color={color.faint} />
                    <Txt size={adjust(12.5)} colour={color.faint}>
                      {`${L.memberSince} ${dayMonth(cust.createdAt, lang)}`}
                    </Txt>
                  </Row>
                )}
              </Col>

              {/* Statistics & Balance Row */}
              <Row gap={adjust(10)} style={{ marginTop: adjust(4, 'height') }} align="stretch">
                <Col
                  gap={adjust(2, 'height')}
                  style={{
                    flex: 1,
                    backgroundColor: '#F7F4EC',
                    borderRadius: 16,
                    padding: adjust(12),
                    borderWidth: 1,
                    borderColor: color.border,
                  }}>
                  <Txt num size={adjust(20)} weight="heavy" colour={color.ink}>
                    {custOrders.length}
                  </Txt>
                  <Txt size={adjust(12)} weight="bold" colour={color.muted}>
                    {L.ordersWord}
                  </Txt>
                </Col>

                <Col
                  gap={adjust(2, 'height')}
                  style={{
                    flex: 1,
                    backgroundColor: due > 0 ? '#FDF2F0' : '#EDF5F2',
                    borderRadius: 16,
                    padding: adjust(12),
                    borderWidth: 1,
                    borderColor: due > 0 ? '#F9D5CF' : '#D3E6DF',
                  }}>
                  {due > 0 ? (
                    <Txt num size={adjust(20)} weight="heavy" colour={color.danger}>
                      {rs(due)}
                    </Txt>
                  ) : (
                    <Row gap={adjust(4)} align="center">
                      <Ionicons name="checkmark-circle" size={20} color={color.green} />
                      <Txt size={adjust(15)} weight="heavy" colour={color.green}>
                        {L.paidUpWord}
                      </Txt>
                    </Row>
                  )}
                  <Txt size={adjust(12)} weight="bold" colour={due > 0 ? color.danger : color.green}>
                    {L.dueNow}
                  </Txt>
                </Col>
              </Row>

              {/* Contact actions — call is the one a shop reaches for most */}
              {!!cust.phone && (
                <Row gap={adjust(10)}>
                  <Pressable
                    onPress={() => void Linking.openURL(`tel:${cust.phone}`)}
                    accessibilityLabel={`${L.callWord} ${cust.name}`}
                    style={({ pressed }) => ({
                      width: adjust(52),
                      height: adjust(46, 'height'),
                      borderRadius: 16,
                      borderWidth: 1,
                      borderColor: color.border,
                      backgroundColor: pressed ? '#F5EFE6' : '#FAF7F2',
                      alignItems: 'center',
                      justifyContent: 'center',
                    })}>
                    <Ionicons name="call" size={18} color={color.green} />
                  </Pressable>

                  <Pressable
                    onPress={() => void Linking.openURL(`https://wa.me/${cust.phone.replace('+', '')}`)}
                    style={({ pressed }) => ({
                      flex: 1,
                      height: adjust(46, 'height'),
                      backgroundColor: '#F0FAF3',
                      borderWidth: 1,
                      borderColor: '#25D366',
                      borderRadius: 16,
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexDirection: row,
                      gap: adjust(8),
                      opacity: pressed ? 0.8 : 1,
                    })}>
                    <Ionicons name="logo-whatsapp" size={17} color="#128C7E" />
                    <Txt size={adjust(13.5)} weight="heavy" colour="#128C7E" numberOfLines={1}>
                      WhatsApp
                    </Txt>
                  </Pressable>
                </Row>
              )}
            </Col>
          )}
        </View>

        {/* Primary action — a profile is usually opened to book the next order */}
        {!editing && (
          <Pressable
            onPress={startOrder}
            style={({ pressed }) => [
              {
                backgroundColor: color.green,
                borderWidth: 1,
                borderColor: color.gold,
                borderRadius: 18,
                paddingVertical: adjust(15, 'height'),
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: row,
                gap: adjust(8),
                opacity: pressed ? 0.85 : 1,
              },
              shadow.card,
            ]}>
            <Ionicons name="add-circle" size={18} color={color.gold} />
            <Txt size={adjust(15.5)} weight="heavy" colour={color.cream}>
              {L.newOrderFor}
            </Txt>
          </Pressable>
        )}

        <Col gap={adjust(8, 'height')} style={{ marginTop: adjust(6, 'height') }}>
          <Row justify="space-between" align="center">
            <Cap colour={color.muted}>{`${L.savedNaap} · ${L.naapUnit}`}</Cap>
            <Pressable onPress={openNaapEditor} hitSlop={8} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
              {editHint}
            </Pressable>
          </Row>

          {!hasOwnNaap && (
            <Txt size={adjust(12)} colour={color.faint}>
              {L.naapDefaultHint}
            </Txt>
          )}

          <View
            style={{
              flexDirection: row,
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              rowGap: adjust(10, 'height'),
            }}>
            {NAAP_KEYS.map((key, i) => (
              <Col
                key={key}
                gap={adjust(2, 'height')}
                style={{
                  width: '32%',
                  backgroundColor: color.surface,
                  borderWidth: 1,
                  borderColor: color.border,
                  borderRadius: radius.sm,
                  padding: adjust(9),
                }}>
                <Txt size={adjust(11)} colour={color.muted} numberOfLines={1}>
                  {L.naapFields[i]}
                </Txt>
                <Txt num size={adjust(16)} weight="heavy">
                  {quarters(naap[key])}
                </Txt>
              </Col>
            ))}
            {/* Keeps the last row left-aligned with the grid above it */}
            {Array.from({ length: (3 - (NAAP_KEYS.length % 3)) % 3 }, (_, i) => (
              <View key={`pad-${i}`} style={{ width: '32%' }} />
            ))}
          </View>
        </Col>

        {/* Saved style — edited alongside the naap, so it belongs on the profile too */}
        <Col gap={adjust(8, 'height')} style={{ marginTop: adjust(6, 'height') }}>
          <Row justify="space-between" align="center">
            <Cap colour={color.muted}>{L.savedStyle}</Cap>
            <Pressable onPress={openNaapEditor} hitSlop={8} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
              {editHint}
            </Pressable>
          </Row>

          {!cust.style && (
            <Txt size={adjust(12)} colour={color.faint}>
              {L.styleDefaultHint}
            </Txt>
          )}

          <View
            style={{
              backgroundColor: color.surface,
              borderWidth: 1,
              borderColor: color.border,
              borderRadius: radius.lg,
              paddingHorizontal: adjust(14),
            }}>
            {styleRows.map((r, i) => (
              <Row
                key={r.name}
                justify="space-between"
                align="center"
                gap={adjust(12)}
                style={{
                  paddingVertical: adjust(11, 'height'),
                  borderTopWidth: i === 0 ? 0 : 1,
                  borderTopColor: color.border,
                }}>
                <Txt size={adjust(12.5)} colour={color.muted}>
                  {r.name}
                </Txt>
                <Txt
                  size={adjust(13.5)}
                  weight="bold"
                  colour={color.ink}
                  style={{ flex: 1, textAlign: isUr ? 'left' : 'right' }}>
                  {r.value}
                </Txt>
              </Row>
            ))}
          </View>
        </Col>

        <Col gap={adjust(9, 'height')} style={{ marginTop: adjust(6, 'height') }}>
          <Row justify="space-between" align="center">
            <Cap colour={color.muted}>{L.orderHistory}</Cap>
            {custOrders.length > 0 && (
              <Txt num size={adjust(12)} colour={color.faint}>
                {custOrders.length}
              </Txt>
            )}
          </Row>

          {custOrders.length === 0 ? (
            <Col
              gap={adjust(3, 'height')}
              align="center"
              style={{
                paddingVertical: adjust(22, 'height'),
                borderRadius: radius.lg,
                borderWidth: 1,
                borderStyle: 'dashed',
                borderColor: color.border,
              }}>
              <Ionicons name="receipt-outline" size={22} color={color.faint} />
              <Txt size={adjust(13)} weight="bold" colour={color.muted}>
                {L.noOrdersYet}
              </Txt>
              <Txt size={adjust(12)} colour={color.faint} center>
                {L.noOrdersYetSub}
              </Txt>
            </Col>
          ) : (
            custOrders.map((o) => (
              <Card key={o.id} onPress={() => router.push(`/order/${o.id}`)}>
                <Row gap={adjust(10)}>
                  <Col gap={adjust(2, 'height')} style={{ flex: 1 }}>
                    <Row gap={adjust(8)} align="center">
                      <Txt num size={adjust(13.5)} weight="bold">
                        {d.orderNo(o)}
                      </Txt>
                      <Txt size={adjust(11.5)} colour={color.faint}>
                        {dayMonth(o.createdAt, lang)}
                      </Txt>
                    </Row>
                    <Txt size={adjust(12.5)} colour={color.muted} numberOfLines={1}>
                      {d.describe(o)}
                    </Txt>
                  </Col>
                  <Col gap={adjust(2, 'height')} align={isUr ? 'flex-start' : 'flex-end'}>
                    <Txt num size={adjust(14)} weight="bold">
                      {rs(o.price)}
                    </Txt>
                    {o.cancelled ? (
                      <Txt size={adjust(11.5)} weight="bold" colour={color.danger}>
                        {L.cancelledWord}
                      </Txt>
                    ) : (
                      <StatusBadge label={L.statuses[o.status]} status={o.status} />
                    )}
                  </Col>
                </Row>
              </Card>
            ))
          )}
        </Col>

        {/* Destructive action, kept away from the everyday ones */}
        <View style={{ height: adjust(1), backgroundColor: color.border, marginTop: adjust(14, 'height'), marginBottom: adjust(6, 'height') }} />
        <Btn label={L.deleteCustomer} icon="trash-outline" tone="danger" onPress={() => setConfirmDel(true)} />
      </KeyboardAwareScrollView>

      <ConfirmDialog
        visible={confirmDel}
        title={L.confirmDelTitle}
        body={L.confirmDelBody}
        okLabel={L.confirmDelOk}
        cancelLabel={L.cancelWord}
        onCancel={() => setConfirmDel(false)}
        onOk={() => {
          setConfirmDel(false);
          const snapshot = cust;
          deleteCustomer(shopId, cust);
          void DeletionAnalytics.logCustomerDeleted(snapshot.id, snapshot.name);
          router.back();
          toastUndo(
            {
              label: `${snapshot.name} ${L.toastDeleted}`,
              onUndo: () => restoreCustomer(shopId, snapshot),
            },
            'trash-outline',
          );
        }}
      />
    </Screen>
  );
}
