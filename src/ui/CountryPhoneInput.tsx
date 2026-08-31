import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  COUNTRIES,
  DEFAULT_COUNTRY,
  digitsOf,
  getRequiredDigitsCount,
  isCountryPhoneComplete,
  type Country,
} from '../auth/phone';
import { useLang } from '../i18n/LangProvider';
import { color, fonts, radius, shadow } from '../theme/tokens';
import { adjust } from '../utils/adjust';
import { Col, Row } from './primitives';
import { Txt } from './Txt';

export type CountryPhoneInputProps = {
  country: Country;
  onSelectCountry: (country: Country) => void;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
  disabled?: boolean;
  onDark?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Lets a preceding field hand focus over on "next" */
  inputRef?: React.Ref<TextInput>;
  returnKeyType?: TextInputProps['returnKeyType'];
  onSubmitEditing?: TextInputProps['onSubmitEditing'];
};

export function CountryPhoneInput({
  country,
  onSelectCountry,
  value,
  onChangeText,
  placeholder,
  autoFocus = false,
  disabled = false,
  onDark = false,
  style,
  inputRef,
  returnKeyType,
  onSubmitEditing,
}: CountryPhoneInputProps) {
  const { isUr } = useLang();
  const insets = useSafeAreaInsets();
  const [modalVisible, setModalVisible] = useState(false);
  const [search, setSearch] = useState('');

  const activeCountry = country || DEFAULT_COUNTRY;
  const rawDigits = digitsOf(value);

  // Dynamic max allowed length
  const requiredCount = getRequiredDigitsCount(rawDigits, activeCountry);
  const isComplete = isCountryPhoneComplete(rawDigits, activeCountry);

  const filteredCountries = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return COUNTRIES;
    return COUNTRIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.nameUr && c.nameUr.includes(q)) ||
        c.dialCode.includes(q) ||
        c.code.toLowerCase().includes(q),
    );
  }, [search]);

  const handleSelect = (c: Country) => {
    onSelectCountry(c);
    setModalVisible(false);
    setSearch('');
    // Truncate or adjust existing digits if switching country
    if (value) {
      const d = digitsOf(value);
      const newMax = d.startsWith('0') ? c.fullLengthWithZero : c.fullLengthWithoutZero;
      onChangeText(d.slice(0, newMax));
    }
  };

  const handleTextChange = (text: string) => {
    // Only allow numeric digits
    const digitsOnly = text.replace(/[^0-9]/g, '');
    const maxAllowed = digitsOnly.startsWith('0')
      ? activeCountry.fullLengthWithZero
      : activeCountry.fullLengthWithoutZero;

    if (digitsOnly.length <= maxAllowed) {
      onChangeText(digitsOnly);
    } else {
      onChangeText(digitsOnly.slice(0, maxAllowed));
    }
  };

  const dynamicPlaceholder =
    placeholder ||
    (activeCountry.code === 'PK'
      ? '03xx-xxxxxxx (11 digits)'
      : `${activeCountry.placeholder} (${requiredCount} digits)`);

  return (
    <View style={[{ width: '100%' }, style]}>
      <Row gap={adjust(8)} align="center" style={{ width: '100%', flexDirection: isUr ? 'row-reverse' : 'row' }}>
        {/* Country Selector Button */}
        <Pressable
          onPress={() => !disabled && setModalVisible(true)}
          disabled={disabled}
          style={({ pressed }) => [
            {
              backgroundColor: onDark ? color.overlayLight : color.surface,
              borderWidth: 1,
              borderColor: onDark ? color.goldBorderMid : color.border,
              borderRadius: radius.md,
              minHeight: adjust(56, 'height'),
              paddingHorizontal: adjust(12),
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: adjust(6),
              opacity: pressed ? 0.75 : 1,
            },
          ]}>
          <Txt size={adjust(20)} style={{ includeFontPadding: false }}>
            {activeCountry.flag}
          </Txt>
          <Txt
            num
            size={adjust(15)}
            weight="bold"
            colour={onDark ? color.cream : color.ink}
            style={{ includeFontPadding: false }}>
            {activeCountry.dialCode}
          </Txt>
          <Ionicons
            name="chevron-down"
            size={14}
            color={onDark ? color.onGreenFaint : color.muted}
          />
        </Pressable>

        {/* Phone Input Box */}
        <View
          style={{
            flex: 1,
            backgroundColor: onDark ? color.overlayLight : color.surface,
            borderWidth: 1,
            borderColor: isComplete
              ? color.green
              : onDark
                ? color.goldBorderMid
                : color.border,
            borderRadius: radius.md,
            minHeight: adjust(56, 'height'),
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: adjust(14),
          }}>
          <TextInput
            ref={inputRef}
            value={value}
            onChangeText={handleTextChange}
            placeholder={dynamicPlaceholder}
            placeholderTextColor={onDark ? color.onGreenFaint : color.faint}
            keyboardType="phone-pad"
            returnKeyType={returnKeyType}
            onSubmitEditing={onSubmitEditing}
            maxLength={
              rawDigits.startsWith('0')
                ? activeCountry.fullLengthWithZero
                : activeCountry.fullLengthWithoutZero
            }
            editable={!disabled}
            autoFocus={autoFocus}
            style={{
              flex: 1,
              fontSize: adjust(16),
              fontFamily: fonts.body,
              color: onDark ? color.cream : color.ink,
              textAlign: isUr ? 'right' : 'left',
              paddingVertical: 0,
              margin: 0,
              includeFontPadding: false,
            }}
          />

          {/* Digit counter & check / clear indicator */}
          {rawDigits.length > 0 && (
            <Row gap={adjust(6)} align="center">
              {isComplete ? (
                <Ionicons name="checkmark-circle" size={18} color={color.green} />
              ) : (
                <Txt
                  num
                  size={adjust(11.5)}
                  weight="bold"
                  colour={color.muted}
                  style={{ includeFontPadding: false }}>
                  {`${rawDigits.length}/${requiredCount}`}
                </Txt>
              )}
              <Pressable
                onPress={() => handleTextChange('')}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Clear phone"
                style={({ pressed }) => ({ opacity: pressed ? 0.6 : 0.85 })}>
                <Ionicons name="close-circle" size={18} color={onDark ? color.gold : color.muted} />
              </Pressable>
            </Row>
          )}
        </View>
      </Row>

      {/* Country Selection Modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}>
          <Pressable
            onPress={() => setModalVisible(false)}
            style={{
              flex: 1,
              backgroundColor: 'rgba(28,27,23,0.45)',
              justifyContent: 'flex-end',
            }}>
            <Pressable
              onPress={(e) => e.stopPropagation()}
              style={[
                {
                  backgroundColor: color.cream,
                  borderTopLeftRadius: radius.sheet,
                  borderTopRightRadius: radius.sheet,
                  paddingHorizontal: adjust(20),
                  paddingTop: adjust(14, 'height'),
                  paddingBottom: Math.max(insets.bottom, adjust(16, 'height')),
                  maxHeight: '85%',
                  gap: adjust(12, 'height'),
                },
                shadow.sheet,
              ]}>
              {/* Sheet Drag Indicator */}
              <View
                style={{
                  alignSelf: 'center',
                  width: adjust(44),
                  height: adjust(4, 'height'),
                  borderRadius: 2,
                  backgroundColor: color.border,
                }}
              />

              {/* Header */}
              <Row justify="space-between" align="center">
                <Txt head size={adjust(19)} weight="bold">
                  {isUr ? 'ملک منتخب کریں' : 'Select Country'}
                </Txt>
                <Pressable
                  onPress={() => setModalVisible(false)}
                  hitSlop={8}
                  style={({ pressed }) => ({
                    padding: adjust(4),
                    opacity: pressed ? 0.6 : 1,
                  })}>
                  <Ionicons name="close-circle" size={24} color={color.muted} />
                </Pressable>
              </Row>

              {/* Search Box */}
              <View
                style={{
                  flexDirection: isUr ? 'row-reverse' : 'row',
                  alignItems: 'center',
                  backgroundColor: color.surface,
                  borderWidth: 1,
                  borderColor: color.border,
                  borderRadius: radius.md,
                  paddingHorizontal: adjust(12),
                  height: adjust(48, 'height'),
                  gap: adjust(8),
                }}>
                <Ionicons name="search" size={18} color={color.muted} />
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder={isUr ? 'ملک یا کوڈ تلاش کریں…' : 'Search country or code…'}
                  placeholderTextColor={color.faint}
                  autoCapitalize="none"
                  style={{
                    flex: 1,
                    fontSize: adjust(15),
                    fontFamily: fonts.body,
                    color: color.ink,
                    textAlign: isUr ? 'right' : 'left',
                    paddingVertical: 0,
                  }}
                />
                {search.length > 0 && (
                  <Pressable onPress={() => setSearch('')} hitSlop={6}>
                    <Ionicons name="close" size={16} color={color.muted} />
                  </Pressable>
                )}
              </View>

              {/* Country List */}
              <ScrollView
                showsVerticalScrollIndicator={true}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ paddingBottom: adjust(20, 'height') }}>
                {filteredCountries.length === 0 ? (
                  <Col style={{ paddingVertical: adjust(32, 'height'), alignItems: 'center' }}>
                    <Txt size={adjust(14)} colour={color.muted}>
                      {isUr ? 'کوئی ملک نہیں ملا' : 'No countries found'}
                    </Txt>
                  </Col>
                ) : (
                  filteredCountries.map((item) => {
                    const isSelected = item.code === activeCountry.code;
                    const countLabel = `${item.fullLengthWithZero} digits`;
                    return (
                      <Pressable
                        key={item.code}
                        onPress={() => handleSelect(item)}
                        style={({ pressed }) => ({
                          flexDirection: isUr ? 'row-reverse' : 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          paddingVertical: adjust(13, 'height'),
                          paddingHorizontal: adjust(12),
                          borderRadius: radius.sm,
                          backgroundColor: isSelected
                            ? color.goldBg
                            : pressed
                              ? color.sand
                              : 'transparent',
                          marginBottom: adjust(4, 'height'),
                        })}>
                        <Row
                          gap={adjust(12)}
                          align="center"
                          style={{
                            flex: 1,
                            flexDirection: isUr ? 'row-reverse' : 'row',
                          }}>
                          <Txt size={adjust(24)}>{item.flag}</Txt>
                          <Col style={{ flex: 1 }}>
                            <Txt size={adjust(15)} weight={isSelected ? 'bold' : 'regular'}>
                              {item.name}
                            </Txt>
                            <Txt size={adjust(12)} colour={color.muted}>
                              {item.nameUr ? `${item.nameUr} · ` : ''}
                              {countLabel}
                            </Txt>
                          </Col>
                        </Row>
                        <Row gap={adjust(8)} align="center">
                          <Txt num size={adjust(14.5)} weight="bold" colour={color.goldDeep}>
                            {item.dialCode}
                          </Txt>
                          {isSelected && (
                            <Ionicons name="checkmark-circle" size={18} color={color.green} />
                          )}
                        </Row>
                      </Pressable>
                    );
                  })
                )}
              </ScrollView>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}
