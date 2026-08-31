import Ionicons from '@expo/vector-icons/Ionicons';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLang } from '../i18n/LangProvider';
import { color, radius, shadow } from '../theme/tokens';
import { adjust } from '../utils/adjust';
import { Row } from './primitives';
import { Txt } from './Txt';

type UndoAction = { label: string; onUndo: () => void };
type IconName = keyof typeof Ionicons.glyphMap;

type ToastValue = {
  toast: (msg: string, icon?: IconName) => void;
  /** Toast with an Undo affordance, e.g. after deleting a customer */
  toastUndo: (action: UndoAction, icon?: IconName) => void;
};

const Ctx = createContext<ToastValue>({ toast: () => {}, toastUndo: () => {} });

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [icon, setIcon] = useState<IconName | null>(null);
  const [undo, setUndo] = useState<UndoAction | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const insets = useSafeAreaInsets();
  const { L } = useLang();

  const hide = useCallback(() => {
    Animated.timing(opacity, { toValue: 0, duration: 160, useNativeDriver: true }).start(() => {
      setMsg(null);
      setUndo(null);
    });
  }, [opacity]);

  const show = useCallback(
    (ms: number) => {
      if (timer.current) clearTimeout(timer.current);
      Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: true }).start();
      timer.current = setTimeout(hide, ms);
    },
    [hide, opacity],
  );

  const toast = useCallback(
    (m: string, ic?: IconName) => {
      setUndo(null);
      setMsg(m);
      setIcon(ic ?? null);
      show(2400);
    },
    [show],
  );

  const toastUndo = useCallback(
    (action: UndoAction, ic?: IconName) => {
      setMsg(action.label);
      setIcon(ic ?? null);
      setUndo(action);
      show(5000);
    },
    [show],
  );

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const value = useMemo(() => ({ toast, toastUndo }), [toast, toastUndo]);

  return (
    <Ctx.Provider value={value}>
      {children}
      {msg !== null && (
        <Animated.View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            left: adjust(16),
            right: adjust(16),
            bottom: insets.bottom + adjust(78, 'height'),
            opacity,
          }}>
          <Row
            gap={adjust(12)}
            style={[
              {
                backgroundColor: color.ink,
                borderRadius: radius.md,
                paddingVertical: adjust(13, 'height'),
                paddingHorizontal: adjust(16),
              },
              shadow.sheet,
            ]}>
            {!!icon && <Ionicons name={icon} size={18} color={color.cream} />}
            <View style={{ flex: 1 }}>
              <Txt size={adjust(13.5)} weight="bold" colour={color.cream}>
                {msg}
              </Txt>
            </View>
            {undo && (
              <Pressable
                onPress={() => {
                  undo.onUndo();
                  hide();
                }}
                hitSlop={8}>
                <Txt size={adjust(13.5)} weight="heavy" colour={color.gold}>
                  {L.undo}
                </Txt>
              </Pressable>
            )}
          </Row>
        </Animated.View>
      )}
    </Ctx.Provider>
  );
}

export function useToast() {
  return useContext(Ctx);
}
