import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  View,
} from 'react-native';

import { useAuth } from '../../src/auth/AuthProvider';
import {
  DEFAULT_COUNTRY,
  digitsOf,
  formatLocal,
  isValidCountryPhone,
  toE164WithCountry,
  type Country,
} from '../../src/auth/phone';
import { rs, type Customer } from '../../src/data/model';
import { addCustomer } from '../../src/data/repo';
import { useShop } from '../../src/data/ShopProvider';
import { useDerived } from '../../src/data/useDerived';
import { useLang } from '../../src/i18n/LangProvider';
import { color, shadow } from '../../src/theme/tokens';
import { adjust } from '../../src/utils/adjust';
import { CountryPhoneInput } from '../../src/ui/CountryPhoneInput';
import { Avatar, Card, Col, EmptyState, Field, Row, SearchField } from '../../src/ui/primitives';
import { Screen } from '../../src/ui/Screen';
import { Sheet } from '../../src/ui/Sheet';
import { SyncBanner } from '../../src/ui/SyncBanner';
import { useToast } from '../../src/ui/Toast';
import { Cap, Txt } from '../../src/ui/Txt';
import { useKeyboardHeight } from '../../src/utils/useKeyboardHeight';

/**
 * Search needles for various customer phone representations: raw digits, formatted local, local 03...
 */
function phoneNeedles(phone: string | null | undefined): string[] {
  const d = digitsOf(phone ?? '');
  if (!d) return [];
  const local = digitsOf(formatLocal(phone));
  return [d, local, d.replace(/^92/, '0')];
}

export default function Customers() {
  const router = useRouter();
  const { L, isUr, fwdArrow } = useLang();
  const { record } = useAuth();
  const { shop, orders, customers, loading } = useShop();
  const d = useDerived();
  const { toast } = useToast();
  const keyboardHeight = useKeyboardHeight();

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState<Country>(DEFAULT_COUNTRY);
  const [search, setSearch] = useState('');

  const shopId = record?.shopId ?? '';

  // Instant real-time filtered list based on query from useShop()
  const displayedCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    const qDigits = digitsOf(search);
    return customers.filter((c) => {
      const cName = (c.name || '').toLowerCase();
      const cPhone = c.phone || '';
      const cEmail = ((c as unknown as { email?: string }).email || '').toLowerCase();
      const needles = phoneNeedles(cPhone);
      return (
        cName.includes(q) ||
        cPhone.includes(q) ||
        (qDigits.length >= 3 && needles.some((n) => n.includes(qDigits))) ||
        cEmail.includes(q)
      );
    });
  }, [customers, search]);

  // Fast O(1) order count lookup for list items
  const orderCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of orders) {
      if (!o.cancelled) {
        map.set(o.cust, (map.get(o.cust) ?? 0) + 1);
      }
    }
    return map;
  }, [orders]);

  const canAdd = name.trim().length > 1 && isValidCountryPhone(phone, country);

  const add = () => {
    if (!canAdd) return;
    const e164 = toE164WithCountry(phone, country);
    if (!e164) {
      toast(isUr ? 'فون نمبر درست نہیں ہے' : 'Please enter a valid phone number', 'warning');
      return;
    }
    if (customers.some((c) => c.phone === e164)) {
      toast(L.phoneTaken, 'warning');
      return;
    }
    addCustomer(shopId, { name: name.trim(), phone: e164 });
    toast(`${name.trim()} ${L.toastCustomer}`, 'checkmark-circle');
    setName('');
    setPhone('');
    setCountry(DEFAULT_COUNTRY);
    setAddModalOpen(false);
  };

  // Header above the customer cards
  const renderHeader = useMemo(() => {
    return (
      <Col gap={adjust(12, 'height')} style={{ marginBottom: adjust(10, 'height') }}>
        {/* Search Row */}
        <Row gap={adjust(10)} align="center">
          <View style={{ flex: 1 }}>
            <SearchField
              value={search}
              onChangeText={setSearch}
              placeholder={L.searchCustomer}
            />
          </View>
        </Row>

        {/* Prominent Add Customer Banner Button */}
        <Pressable
          onPress={() => setAddModalOpen(true)}
          style={({ pressed }) => [
            {
              backgroundColor: color.gold,
              borderRadius: 16,
              paddingVertical: adjust(14, 'height'),
              paddingHorizontal: adjust(16),
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: adjust(8),
              shadowColor: color.gold,
              shadowOpacity: 0.3,
              shadowOffset: { width: 0, height: 4 },
              shadowRadius: 8,
              elevation: 4,
              transform: [{ scale: pressed ? 0.985 : 1 }],
            },
          ]}>
          <Ionicons name="person-add" size={20} color="#FFFFFF" />
          <Txt
            size={adjust(17)}
            weight="heavy"
            colour="#FFFFFF"
            lineHeight={isUr ? adjust(32, 'height') : adjust(20, 'height')}>
            {isUr ? '+ نیا گاہک شامل کریں' : '+ Add New Customer'}
          </Txt>
        </Pressable>
      </Col>
    );
  }, [search, setSearch, isUr, L]);

  // Customer item card
  const renderCustomerItem = useCallback(
    ({ item: c }: { item: Customer }) => {
      const due = d.customerDue(c);
      const count = orderCounts.get(c.id) ?? 0;

      return (
        <Card
          key={c.id}
          onPress={() => router.push(`/customers/${c.id}`)}
          style={[
            {
              backgroundColor: color.surface,
              borderRadius: 18,
              padding: adjust(14),
              marginBottom: adjust(10, 'height'),
            },
            shadow.card,
          ]}>
          <Row gap={adjust(12)} align="center">
            <Avatar initials={d.custInitials(c.id)} size={44} />

            <Col style={{ flex: 1 }} gap={adjust(2, 'height')}>
              <Txt size={adjust(15.5)} weight="heavy" colour={color.ink} numberOfLines={1}>
                {c.name}
              </Txt>
              <Txt num size={adjust(12.5)} colour={color.muted} numberOfLines={1}>
                {formatLocal(c.phone)} · {count} {L.ordersWord}
              </Txt>
            </Col>

            <Row gap={adjust(8)} align="center">
              {due > 0 && (
                <Txt num size={adjust(15)} weight="heavy" colour={color.danger}>
                  {rs(due)}
                </Txt>
              )}
              <Ionicons name={fwdArrow} size={18} color={color.gold} />
            </Row>
          </Row>
        </Card>
      );
    },
    [d, orderCounts, router, L, fwdArrow],
  );

  // Empty state when no customers are found
  const renderEmpty = useCallback(() => {
    if (loading) {
      return (
        <View style={{ paddingVertical: adjust(40, 'height'), alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color={color.gold} />
        </View>
      );
    }
    return <EmptyState icon="people-outline" title={L.noCustomersYet} />;
  }, [loading, L]);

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
            <Txt
              head
              size={adjust(24)}
              weight="heavy"
              colour={color.cream}
              lineHeight={isUr ? adjust(36, 'height') : undefined}>
              {L.customers}
            </Txt>
          </Col>

          {/* Header Right + Add Button */}
          <Pressable
            onPress={() => setAddModalOpen(true)}
            style={({ pressed }) => ({
              backgroundColor: color.gold,
              borderRadius: 16,
              paddingVertical: adjust(10, 'height'),
              paddingHorizontal: adjust(14),
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: adjust(6),
              shadowColor: color.gold,
              shadowOpacity: 0.3,
              shadowOffset: { width: 0, height: 4 },
              shadowRadius: 8,
              elevation: 4,
              transform: [{ scale: pressed ? 0.985 : 1 }],
            })}>
            <Ionicons name="person-add" size={16} color="#FFFFFF" />
            <Txt size={adjust(14)} weight="heavy" colour="#FFFFFF">
              {isUr ? 'نیا گاہک' : '+ Add'}
            </Txt>
          </Pressable>
        </Row>
      </View>

      <SyncBanner />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <FlatList<Customer>
          data={displayedCustomers}
          keyExtractor={(item) => item.id}
          renderItem={renderCustomerItem}
          ListHeaderComponent={renderHeader}
          ListEmptyComponent={renderEmpty}
          contentContainerStyle={{
            paddingHorizontal: adjust(18),
            paddingTop: adjust(14, 'height'),
            paddingBottom:
              keyboardHeight > 0 ? keyboardHeight + adjust(60, 'height') : adjust(40, 'height'),
          }}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={15}
          maxToRenderPerBatch={15}
          windowSize={10}
          removeClippedSubviews={Platform.OS === 'android'}
        />
      </KeyboardAvoidingView>

      {/* Add New Customer Modal / Sheet */}
      <Sheet
        visible={addModalOpen}
        onClose={() => {
          setAddModalOpen(false);
          setName('');
          setPhone('');
          setCountry(DEFAULT_COUNTRY);
        }}
        title={isUr ? 'نیا گاہک شامل کریں' : 'Add New Customer'}>
        <Col gap={adjust(14, 'height')} style={{ paddingTop: adjust(4, 'height') }}>
          {/* Customer Name */}
          <Col gap={adjust(6, 'height')}>
            <Cap colour={color.muted}>{isUr ? 'گاہک کا نام' : 'CUSTOMER NAME'}</Cap>
            <Field
              value={name}
              onChangeText={setName}
              placeholder={L.namePlaceholder}
              autoFocus
            />
          </Col>

          {/* Phone Number */}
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

          {/* Submit Add Button */}
          <Pressable
            onPress={add}
            disabled={!canAdd}
            style={({ pressed }) => [
              {
                backgroundColor: canAdd ? color.green : '#E5DFD5',
                borderRadius: 16,
                borderWidth: 1,
                borderColor: canAdd ? color.gold : color.border,
                paddingVertical: adjust(15, 'height'),
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: 'row',
                gap: adjust(8),
                marginTop: adjust(8, 'height'),
                opacity: !canAdd ? 0.6 : pressed ? 0.85 : 1,
              },
              shadow.card,
            ]}>
            <Ionicons name="checkmark-circle" size={18} color={canAdd ? color.gold : color.muted} />
            <Txt size={adjust(15.5)} weight="heavy" colour={canAdd ? color.cream : color.muted}>
              {isUr ? 'گاہک شامل کریں' : '+ Add Customer'}
            </Txt>
          </Pressable>
        </Col>
      </Sheet>
    </Screen>
  );
}
