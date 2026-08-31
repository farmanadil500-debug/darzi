import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';

import { useAuth } from '../src/auth/AuthProvider';
import { addBranch } from '../src/data/repo';
import { useShop } from '../src/data/ShopProvider';
import { useLang } from '../src/i18n/LangProvider';
import { color, shadow } from '../src/theme/tokens';
import { adjust } from '../src/utils/adjust';
import { Col, Field, Row } from '../src/ui/primitives';
import { Screen, TopBar } from '../src/ui/Screen';
import { KeyboardAwareScrollView } from '../src/ui/KeyboardAwareScrollView';
import { useToast } from '../src/ui/Toast';
import { Cap, Txt } from '../src/ui/Txt';

export default function Branches() {
  const router = useRouter();
  const { L, isUr } = useLang();
  const { record } = useAuth();
  const { branches, shop, branch, setBranch } = useShop();
  const { toast } = useToast();

  const [name, setName] = useState('');
  const shopId = record?.shopId ?? '';

  // Use real branches from Firestore
  const displayBranches =
    branches && branches.length > 0
      ? branches
      : [{ id: 'main', name: shop?.name || 'Main Branch', sub: 'Primary location' }];

  const currentBranchId = branch || displayBranches[0]?.id;

  const selectAndOpenBranch = (branchId: string, branchName: string) => {
    setBranch(branchId);
    toast(`${branchName} ${isUr ? 'منتخب ہو گئی' : 'Activated'}`, 'storefront');
    router.replace('/(owner)/orders');
  };

  const handleAdd = () => {
    const trimmed = name.trim();
    if (trimmed.length < 2) return;
    const newId = addBranch(shopId, trimmed);
    setBranch(newId);
    setName('');
    toast(`${trimmed} ${isUr ? 'برانچ شامل اور منتخب ہو گئی' : 'Branch added & opened'}`, 'storefront');
    router.replace('/(owner)/orders');
  };

  return (
    <Screen>
      <TopBar
        caption={(shop?.name ?? 'DARZI').toUpperCase()}
        title={L.branches ?? 'Branches'}
        onBack={() => router.back()}
      />

      <KeyboardAwareScrollView
        contentContainerStyle={{
          padding: adjust(20),
          paddingBottom: adjust(60, 'height'),
          gap: adjust(14, 'height'),
        }}>
          {/* Header Hint */}
          <Cap colour={color.muted} style={{ letterSpacing: 1.2, fontWeight: '700' }}>
            {isUr ? 'برانچ منتخب کریں یا نئی برانچ بنائیں' : 'SELECT OR ADD A BRANCH'}
          </Cap>

          {/* Branches List */}
          {displayBranches.map((b) => {
            const active = b.id === currentBranchId;
            return (
              <Pressable
                key={b.id}
                onPress={() => selectAndOpenBranch(b.id, b.name)}
                style={({ pressed }) => [
                  {
                    backgroundColor: active ? '#F9F5EC' : color.surface,
                    borderWidth: active ? 1.5 : 1,
                    borderColor: active ? color.gold : color.border,
                    borderRadius: 22,
                    paddingVertical: adjust(18, 'height'),
                    paddingHorizontal: adjust(16),
                    transform: [{ scale: pressed ? 0.98 : 1 }],
                  },
                  shadow.card,
                ]}>
                <Row gap={adjust(14)} align="center">
                  {/* Storefront Icon inside Warm Beige Box */}
                  <View
                    style={{
                      width: adjust(52),
                      height: adjust(52, 'height'),
                      borderRadius: 16,
                      backgroundColor: active ? '#EDF5F2' : '#F5EFE6',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                    <Txt size={adjust(26)} center style={{ paddingRight: 0 }}>
                      🏪
                    </Txt>
                  </View>

                  {/* Branch Information */}
                  <Col style={{ flex: 1, gap: adjust(2) }}>
                    <Txt size={adjust(16.5)} weight="heavy" colour={active ? color.green : color.ink}>
                      {b.name}
                    </Txt>
                    <Txt size={adjust(13)} colour={color.muted}>
                      {b.sub || (active ? (isUr ? 'فعال برانچ' : 'Active branch') : (isUr ? 'ٹیپ کر کے اوپن کریں' : 'Tap to open'))}
                    </Txt>
                  </Col>

                  {/* Active Badge or Open Action */}
                  {active ? (
                    <View
                      style={{
                        backgroundColor: color.green,
                        borderRadius: 999,
                        paddingHorizontal: adjust(14),
                        paddingVertical: adjust(6, 'height'),
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: adjust(4),
                      }}>
                      <Txt size={adjust(12.5)} weight="heavy" colour={color.gold}>
                        ✓ {L.active ?? 'Active'}
                      </Txt>
                    </View>
                  ) : (
                    <View
                      style={{
                        backgroundColor: '#F5EFE6',
                        borderRadius: 999,
                        paddingHorizontal: adjust(12),
                        paddingVertical: adjust(6, 'height'),
                      }}>
                      <Txt size={adjust(12)} weight="bold" colour={color.goldDeep}>
                        {isUr ? 'اوپن کریں →' : 'Open →'}
                      </Txt>
                    </View>
                  )}
                </Row>
              </Pressable>
            );
          })}

          {/* Add Branch Input & Action Button */}
          <Row gap={adjust(8)} align="center" style={{ marginTop: adjust(8, 'height') }}>
            <View style={{ flex: 1 }}>
              <Field
                value={name}
                onChangeText={setName}
                placeholder={L.branchNamePlaceholder ?? 'Branch name (e.g. MS Khan)'}
              />
            </View>
            <Pressable
              onPress={handleAdd}
              disabled={name.trim().length < 2}
              style={({ pressed }) => [
                {
                  backgroundColor: color.green,
                  borderRadius: 16,
                  height: adjust(56, 'height'),
                  paddingHorizontal: adjust(18),
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: name.trim().length < 2 ? 0.5 : pressed ? 0.8 : 1,
                },
                shadow.card,
              ]}>
              <Txt size={adjust(14)} weight="heavy" colour={color.gold}>
                + {L.addBranch ?? 'Add branch'}
              </Txt>
            </Pressable>
          </Row>
        </KeyboardAwareScrollView>
    </Screen>
  );
}
