import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, Keyboard, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from 'react-native';

import { useAuth } from '../../src/auth/AuthProvider';
import {
  DEFAULT_COUNTRY,
  digitsOf,
  formatLocal,
  initialsOf,
  isValidCountryPhone,
  toE164WithCountry,
  type Country,
} from '../../src/auth/phone';
import { getShopGarmentIndices, getShopGarmentPrice, naapOf, rs, type Customer } from '../../src/data/model';
import { addCustomer } from '../../src/data/repo';
import { useShop } from '../../src/data/ShopProvider';
import { useDerived } from '../../src/data/useDerived';
import { OrderFunnelAnalytics } from '../../src/firebase/analytics';
import { useLang } from '../../src/i18n/LangProvider';
import { useNewOrder } from '../../src/order/NewOrderProvider';
import { color, fonts, radius, shadow } from '../../src/theme/tokens';
import { adjust } from '../../src/utils/adjust';
import { CountryPhoneInput } from '../../src/ui/CountryPhoneInput';
import { Avatar, Btn, Col, EmptyState, Field, Row } from '../../src/ui/primitives';
import { Screen, TopBar } from '../../src/ui/Screen';
import { Sheet } from '../../src/ui/Sheet';
import { useToast } from '../../src/ui/Toast';
import { Cap, Txt } from '../../src/ui/Txt';

/**
 * Every way a shop might type a saved number: the raw E.164 digits, the same
 * without the dial code, and the local `0…` form printed on the card.
 */
function phoneNeedles(phone: string | null | undefined): string[] {
  const d = digitsOf(phone ?? '');
  if (!d) return [];
  const local = digitsOf(formatLocal(phone));
  return [d, local, d.replace(/^92/, '0')];
}

/** Lower is a better match — drives the search ordering. */
function rank(c: Customer, q: string, qDigits: string): number {
  const name = c.name.trim().toLowerCase();
  if (qDigits.length >= 3 && phoneNeedles(c.phone).some((n) => n.includes(qDigits))) return 3;
  if (!q) return 9;
  if (name.startsWith(q)) return 0;
  if (name.split(/\s+/).some((w) => w.startsWith(q))) return 1;
  if (name.includes(q)) return 2;
  return 99;
}

export default function StepCustomer() {
  const router = useRouter();
  const { L, isUr, textAlign, fwdArrow } = useLang();
  const { record } = useAuth();
  const { customers, orders, shop } = useShop();
  const d = useDerived();
  const { draft, patch } = useNewOrder();
  const { toast } = useToast();

  const [search, setSearch] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState<Country>(DEFAULT_COUNTRY);
  const phoneRef = useRef<TextInput>(null);

  const shopId = record?.shopId ?? '';

  React.useEffect(() => {
    void OrderFunnelAnalytics.logStepStarted(1, 'customer');
  }, []);

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    const qDigits = digitsOf(search);
    if (!q) return customers;
    return customers
      .map((c) => ({ c, r: rank(c, q, qDigits) }))
      .filter((m) => m.r < 99)
      .sort((a, b) => a.r - b.r)
      .map((m) => m.c);
  }, [customers, search]);

  /** How many open/closed orders each customer has — shown as recognition context. */
  const orderCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const o of orders) {
      if (o.cancelled) continue;
      m.set(o.cust, (m.get(o.cust) ?? 0) + 1);
    }
    return m;
  }, [orders]);

  const goToGarment = useCallback(
    (custId: string, savedNaap?: Customer['naap']) => {
      const allowed = getShopGarmentIndices(shop);
      if (allowed.length === 1) {
        // If shop only stitches 1 garment, skip the garment step directly to naap!
        const onlyGarment = allowed[0];
        const price = getShopGarmentPrice(shop, onlyGarment);
        patch(
          draft.cust === custId
            ? { cust: custId, garment: onlyGarment, price }
            : { cust: custId, naap: naapOf(savedNaap), garment: onlyGarment, price, items: [] },
        );
        void OrderFunnelAnalytics.logStepCompleted(1, 'customer', { customer_id: custId });
        router.push('/new-order/naap');
      } else {
        // Multiple garments -> go to garment selection screen
        patch(
          draft.cust === custId
            ? { cust: custId }
            : { cust: custId, naap: naapOf(savedNaap), garment: null, items: [] },
        );
        void OrderFunnelAnalytics.logStepCompleted(1, 'customer', { customer_id: custId });
        router.push('/new-order/garment');
      }
    },
    [draft.cust, patch, router, shop],
  );

  /** Opens the sheet, carrying whatever the shop already typed into the search. */
  const openSheet = useCallback(() => {
    const q = search.trim();
    const qDigits = digitsOf(q);
    if (q && qDigits.length >= 3 && qDigits.length === q.replace(/[\s-]/g, '').length) {
      setPhone(qDigits);
      setName('');
    } else {
      setName(q);
      setPhone('');
    }
    setCountry(DEFAULT_COUNTRY);
    setSheetOpen(true);
  }, [search]);

  const closeSheet = useCallback(() => {
    setSheetOpen(false);
    setName('');
    setPhone('');
    setCountry(DEFAULT_COUNTRY);
  }, []);

  const nameOk = name.trim().length >= 2;
  const phoneDigits = digitsOf(phone);
  const phoneOk = phoneDigits.length === 0 || isValidCountryPhone(phone, country);
  const canAdd = nameOk && phoneOk;

  const handleAdd = () => {
    if (!canAdd) return;
    if (!shopId) {
      toast(L.noShopLinked, 'warning');
      return;
    }
    const e164 = phoneDigits ? toE164WithCountry(phone, country) : null;
    if (phoneDigits && !e164) {
      toast(L.invalidPhone, 'warning');
      return;
    }
    if (e164) {
      // Never create a second record for a number the shop already holds —
      // surface the existing customer instead so the clerk can just tap them.
      const clash = customers.find((c) => c.phone === e164);
      if (clash) {
        toast(`${clash.name} — ${L.phoneTaken}`, 'warning');
        closeSheet();
        setSearch(clash.name);
        return;
      }
    }
    const clean = name.trim();
    const id = addCustomer(shopId, { name: clean, phone: e164 });
    toast(`${clean} ${L.toastCustomer}`, 'checkmark-circle');
    closeSheet();
    setSearch('');
    goToGarment(id);
  };

  const renderCustomer = ({ item: c }: { item: Customer }) => {
    const selected = draft.cust === c.id;
    const due = d.customerDue(c);
    const count = orderCounts.get(c.id) ?? 0;
    return (
      <Pressable
        onPress={() => goToGarment(c.id, c.naap)}
        accessibilityRole="button"
        accessibilityLabel={c.name}
        accessibilityHint={L.pickCustomerHint}
        style={({ pressed }) => [
          {
            backgroundColor: selected ? color.goldBg : color.surface,
            borderRadius: 18,
            borderWidth: selected ? 1.5 : 1,
            borderColor: selected ? color.gold : color.border,
            padding: adjust(14),
            transform: [{ scale: pressed ? 0.985 : 1 }],
          },
          shadow.card,
        ]}>
        <Row gap={adjust(12)} align="center">
          <Avatar initials={initialsOf(c.name)} size={46} />

          <Col style={{ flex: 1 }} gap={adjust(2, 'height')}>
            <Txt size={adjust(15.5)} weight="heavy" colour={color.ink} numberOfLines={1}>
              {c.name}
            </Txt>
            <Row gap={adjust(6)} align="center">
              <Txt num size={adjust(12.5)} colour={color.muted} numberOfLines={1}>
                {formatLocal(c.phone)}
              </Txt>
              {count > 0 && (
                <>
                  <Txt num size={adjust(12.5)} colour={color.faint}>
                    ·
                  </Txt>
                  <Txt num size={adjust(12.5)} colour={color.muted}>
                    {count}
                  </Txt>
                  {/* Kept out of the `num` runs above — Karla has no Urdu glyphs. */}
                  <Txt
                    size={adjust(12.5)}
                    colour={color.muted}
                    numberOfLines={1}
                    lineHeight={isUr ? adjust(20, 'height') : adjust(16, 'height')}
                    style={{ paddingRight: 0, paddingBottom: 0 }}>
                    {L.ordersWord}
                  </Txt>
                </>
              )}
            </Row>
          </Col>

          <Row gap={adjust(8)} align="center">
            {due > 0 && (
              <Txt num size={adjust(14)} weight="heavy" colour={color.danger}>
                {rs(due)}
              </Txt>
            )}
            <Ionicons
              name={selected ? 'checkmark-circle' : fwdArrow}
              size={selected ? 20 : 18}
              color={color.gold}
            />
          </Row>
        </Row>
      </Pressable>
    );
  };

  const emptyState =
    customers.length === 0 ? (
      <Col gap={adjust(14, 'height')} style={{ paddingTop: adjust(12, 'height') }}>
        <EmptyState icon="people-outline" title={L.noCustomersYet} sub={L.noCustomersYetSub} />
        <Btn
          label={L.addCustomerTitle}
          tone="green"
          icon="person-add"
          onPress={openSheet}
          style={{ marginHorizontal: adjust(8) }}
        />
      </Col>
    ) : (
      <Col gap={adjust(14, 'height')} style={{ paddingTop: adjust(12, 'height') }}>
        <EmptyState icon="search-outline" title={L.noCustomerMatch} />
        <Btn
          label={L.addAsNewCustomer.replace('{name}', search.trim())}
          tone="green"
          icon="person-add"
          onPress={openSheet}
          style={{ marginHorizontal: adjust(8) }}
        />
      </Col>
    );

  return (
    <Screen>
      <TopBar
        caption={L.step0Cap}
        title={L.step0Title}
        progress={0.25}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/(owner)/orders'))}
        right={
          <Pressable
            onPress={openSheet}
            accessibilityRole="button"
            accessibilityLabel={L.addCustomerTitle}
            hitSlop={6}
            style={({ pressed }) => ({
              flexDirection: isUr ? 'row-reverse' : 'row',
              alignItems: 'center',
              gap: adjust(5),
              backgroundColor: color.gold,
              borderRadius: 16,
              paddingHorizontal: adjust(12),
              paddingTop: isUr ? adjust(4, 'height') : adjust(7, 'height'),
              paddingBottom: isUr ? adjust(6, 'height') : adjust(7, 'height'),
              shadowColor: color.gold,
              shadowOpacity: 0.3,
              shadowOffset: { width: 0, height: 4 },
              shadowRadius: 8,
              elevation: 4,
              transform: [{ scale: pressed ? 0.985 : 1 }],
            })}>
            <Ionicons name="person-add" size={14} color="#FFFFFF" />
            <Txt size={adjust(12.5)} weight="heavy" colour="#FFFFFF" lineHeight={isUr ? adjust(22, 'height') : adjust(16, 'height')}>
              {L.addCustomerTitle}
            </Txt>
          </Pressable>
        }
      />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {/* Search stays pinned so it is reachable however long the list gets. */}
        <Col gap={adjust(8, 'height')} style={{ paddingHorizontal: adjust(18), paddingTop: adjust(14, 'height'), paddingBottom: adjust(8, 'height') }}>
          <Row
            gap={adjust(10)}
            align="center"
            style={[
              {
                backgroundColor: color.surface,
                borderRadius: radius.lg,
                borderWidth: 1,
                borderColor: search ? color.goldBorderMid : color.border,
                minHeight: isUr ? adjust(58, 'height') : adjust(54, 'height'),
                paddingHorizontal: adjust(16),
              },
              shadow.card,
            ]}>
            <Ionicons name="search" size={18} color={color.faint} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={L.searchCustomer}
              placeholderTextColor={color.faint}
              autoCorrect={false}
              autoCapitalize="words"
              returnKeyType="search"
              onSubmitEditing={() => {
                if (matches.length === 1) goToGarment(matches[0].id, matches[0].naap);
                else Keyboard.dismiss();
              }}
              accessibilityLabel={L.searchCustomer}
              style={{
                flex: 1,
                fontSize: isUr ? adjust(17) : adjust(15.5),
                fontFamily: isUr ? fonts.urduMedium : fonts.body,
                color: color.ink,
                textAlign,
                writingDirection: isUr ? 'rtl' : 'ltr',
                paddingTop: isUr ? adjust(6, 'height') : 0,
                paddingBottom: isUr ? adjust(8, 'height') : 0,
                includeFontPadding: false,
              }}
            />
            {search.length > 0 && (
              <Pressable
                onPress={() => setSearch('')}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel={L.cancelWord}>
                <Ionicons name="close-circle" size={19} color={color.muted} />
              </Pressable>
            )}
          </Row>

          <Row gap={adjust(6)} align="center" style={{ paddingHorizontal: adjust(4) }}>
            {search.trim().length > 0 ? (
              <>
                <Txt num size={adjust(12.5)} weight="heavy" colour={color.goldDeep}>
                  {matches.length}
                </Txt>
                <Txt size={adjust(12.5)} colour={color.muted} lineHeight={isUr ? adjust(22, 'height') : adjust(16, 'height')}>
                  {L.customers}
                </Txt>
              </>
            ) : (
              <Txt size={adjust(12.5)} colour={color.muted} lineHeight={isUr ? adjust(22, 'height') : adjust(16, 'height')}>
                {L.pickCustomerHint}
              </Txt>
            )}
          </Row>
        </Col>

        <FlatList
          data={matches}
          keyExtractor={(c) => c.id}
          renderItem={renderCustomer}
          ItemSeparatorComponent={() => <View style={{ height: adjust(10, 'height') }} />}
          ListEmptyComponent={emptyState}
          contentContainerStyle={{
            paddingHorizontal: adjust(18),
            paddingTop: adjust(4, 'height'),
            paddingBottom: adjust(40, 'height'),
            flexGrow: 1,
          }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        />
      </KeyboardAvoidingView>

      <Sheet visible={sheetOpen} onClose={closeSheet} title={L.addCustomerTitle}>
        <Col gap={adjust(14, 'height')} style={{ paddingTop: adjust(4, 'height') }}>
          <Col gap={adjust(6, 'height')}>
            <Cap colour={color.muted}>{L.customerNameCap}</Cap>
            <Field
              value={name}
              onChangeText={setName}
              placeholder={L.namePlaceholder}
              autoFocus
              autoCapitalize="words"
              returnKeyType="next"
              onSubmitEditing={() => phoneRef.current?.focus()}
            />
          </Col>

          <Col gap={adjust(6, 'height')}>
            <Cap colour={color.muted}>{L.phoneOptionalCap}</Cap>
            <CountryPhoneInput
              inputRef={phoneRef}
              country={country}
              onSelectCountry={setCountry}
              value={phone}
              onChangeText={setPhone}
              returnKeyType="done"
              onSubmitEditing={handleAdd}
            />
            {phoneDigits.length > 0 && !phoneOk && (
              <Txt size={adjust(12.5)} colour={color.danger}>
                {L.phoneIncomplete}
              </Txt>
            )}
          </Col>

          <Row gap={adjust(10)} style={{ marginTop: adjust(4, 'height') }}>
            <Btn label={L.cancelWord} tone="outline" onPress={closeSheet} style={{ flex: 1 }} />
            <Btn
              label={L.addCustomerCta}
              tone="green"
              icon="checkmark-circle"
              onPress={handleAdd}
              disabled={!canAdd}
              style={{ flex: 1.6 }}
            />
          </Row>
        </Col>
      </Sheet>
    </Screen>
  );
}
