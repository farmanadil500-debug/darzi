import React from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLang } from '../i18n/LangProvider';
import { color, radius, shadow } from '../theme/tokens';
import { adjust } from '../utils/adjust';
import { useKeyboardHeight } from '../utils/useKeyboardHeight';
import { Btn, Col, Row } from './primitives';
import { Txt } from './Txt';

/** Bottom sheet — used for collect payment, pay wages, switch account, edit phone, add customer. */
export function Sheet({
  visible,
  onClose,
  title,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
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
              paddingBottom: adjust(22, 'height') + Math.max(insets.bottom, adjust(10, 'height')),
              marginBottom: keyboardHeight > 0 ? keyboardHeight : 0,
              gap: adjust(12, 'height'),
              maxHeight: '90%',
            },
            shadow.sheet,
          ]}>
          <View
            style={{
              alignSelf: 'center',
              width: adjust(44),
              height: adjust(4, 'height'),
              borderRadius: 2,
              backgroundColor: color.border,
            }}
          />
          {!!title && (
            <Txt head size={adjust(19)} weight="bold">
              {title}
            </Txt>
          )}
          <ScrollView
            bounces={false}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets={true}
            contentContainerStyle={{ gap: adjust(12, 'height'), paddingBottom: adjust(16, 'height') }}>
            {children}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** Centred destructive/confirm dialog. */
export function ConfirmDialog({
  visible,
  title,
  body,
  okLabel,
  cancelLabel,
  onOk,
  onCancel,
  destructive = true,
}: {
  visible: boolean;
  title: string;
  body: string;
  okLabel: string;
  cancelLabel: string;
  onOk: () => void;
  onCancel: () => void;
  destructive?: boolean;
}) {
  const { row } = useLang();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View
        style={{
          flex: 1,
          backgroundColor: 'rgba(28,27,23,0.45)',
          alignItems: 'center',
          justifyContent: 'center',
          padding: adjust(32),
        }}>
        <Col
          gap={10}
          style={{
            backgroundColor: color.cream,
            borderRadius: radius.xl,
            padding: adjust(22),
            width: '100%',
          }}>
          <Txt head size={adjust(19)} weight="bold">
            {title}
          </Txt>
          <Txt size={adjust(14)} colour={color.muted}>
            {body}
          </Txt>
          <Row gap={10} style={{ marginTop: adjust(6, 'height'), flexDirection: row }}>
            <Btn label={cancelLabel} tone="outline" onPress={onCancel} style={{ flex: 1 }} />
            <Btn
              label={okLabel}
              tone={destructive ? 'danger' : 'green'}
              onPress={onOk}
              style={{ flex: 1 }}
            />
          </Row>
        </Col>
      </View>
    </Modal>
  );
}
