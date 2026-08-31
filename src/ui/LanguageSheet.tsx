import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLang } from '../i18n/LangProvider';
import { color, fonts, radius, shadow } from '../theme/tokens';
import { adjust } from '../utils/adjust';
import { Card, Col, Row } from './primitives';
import { Txt } from './Txt';

export function LanguageSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { lang, setLang, isUr } = useLang();

  const handleSelect = (selectedLang: 'en' | 'ur') => {
    setLang(selectedLang);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}>
      <Pressable
        onPress={onClose}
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
              paddingBottom: Math.max(insets.bottom, adjust(20, 'height')),
              gap: adjust(14, 'height'),
            },
            shadow.sheet,
          ]}>
          {/* Drag Handle */}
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
            <Col gap={adjust(2)}>
              <Txt head size={adjust(19)} weight="bold">
                {isUr ? 'زبان منتخب کریں' : 'Select Language'}
              </Txt>
              <Txt size={adjust(12.5)} colour={color.muted}>
                {isUr ? 'اپنی پسندیدہ زبان کا انتخاب کریں' : 'Choose your preferred app language'}
              </Txt>
            </Col>
            <Pressable
              onPress={onClose}
              hitSlop={8}
              style={({ pressed }) => ({
                padding: adjust(4),
                opacity: pressed ? 0.6 : 1,
              })}>
              <Ionicons name="close-circle" size={24} color={color.muted} />
            </Pressable>
          </Row>

          {/* Options */}
          <Col gap={adjust(10)} style={{ marginTop: adjust(4, 'height') }}>
            {/* English Option */}
            <Card
              borderColour={lang === 'en' ? color.gold : color.border}
              style={{
                backgroundColor: lang === 'en' ? color.goldBg : color.surface,
                paddingVertical: adjust(14, 'height'),
                paddingHorizontal: adjust(16),
              }}
              onPress={() => handleSelect('en')}>
              <Row gap={adjust(14)} align="center">
                <View
                  style={{
                    width: adjust(40),
                    height: adjust(40, 'height'),
                    borderRadius: adjust(40) / 2,
                    backgroundColor: lang === 'en' ? color.goldWash : color.neutralBg,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <Txt size={adjust(16)} weight="heavy" colour={color.goldDeep}>
                    EN
                  </Txt>
                </View>
                <Col style={{ flex: 1 }} gap={adjust(2)}>
                  <Txt size={adjust(16)} weight="bold" colour={color.ink}>
                    English
                  </Txt>
                  <Txt size={adjust(12)} colour={color.muted}>
                    English Interface
                  </Txt>
                </Col>
                {lang === 'en' ? (
                  <Ionicons name="checkmark-circle" size={22} color={color.green} />
                ) : (
                  <View
                    style={{
                      width: adjust(20),
                      height: adjust(20, 'height'),
                      borderRadius: adjust(20) / 2,
                      borderWidth: 1.5,
                      borderColor: color.border,
                    }}
                  />
                )}
              </Row>
            </Card>

            {/* Urdu Option */}
            <Card
              borderColour={lang === 'ur' ? color.gold : color.border}
              style={{
                backgroundColor: lang === 'ur' ? color.goldBg : color.surface,
                paddingVertical: adjust(14, 'height'),
                paddingHorizontal: adjust(16),
              }}
              onPress={() => handleSelect('ur')}>
              <Row
                gap={adjust(14)}
                align="center"
                style={{ flexDirection: isUr ? 'row-reverse' : 'row' }}>
                <View
                  style={{
                    width: adjust(40),
                    height: adjust(40, 'height'),
                    borderRadius: adjust(40) / 2,
                    backgroundColor: lang === 'ur' ? color.goldWash : color.neutralBg,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <Txt size={adjust(14)} weight="bold" colour={color.goldDeep} style={{ fontFamily: fonts.urduBold }}>
                    اردو
                  </Txt>
                </View>
                <Col style={{ flex: 1 }} gap={adjust(2)}>
                  <Txt
                    size={adjust(17)}
                    weight="bold"
                    colour={color.ink}
                    style={{ fontFamily: fonts.urduBold, textAlign: isUr ? 'right' : 'left' }}>
                    اردو
                  </Txt>
                  <Txt
                    size={adjust(12)}
                    colour={color.muted}
                    style={{ fontFamily: fonts.urdu, textAlign: isUr ? 'right' : 'left' }}>
                    اردو انٹرفیس (نستعلیق)
                  </Txt>
                </Col>
                {lang === 'ur' ? (
                  <Ionicons name="checkmark-circle" size={22} color={color.green} />
                ) : (
                  <View
                    style={{
                      width: adjust(20),
                      height: adjust(20, 'height'),
                      borderRadius: adjust(20) / 2,
                      borderWidth: 1.5,
                      borderColor: color.border,
                    }}
                  />
                )}
              </Row>
            </Card>
          </Col>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
