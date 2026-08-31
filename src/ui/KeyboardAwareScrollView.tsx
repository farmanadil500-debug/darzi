import React, { useEffect, useRef } from 'react';
import {
  findNodeHandle,
  Keyboard,
  Platform,
  ScrollView,
  TextInput,
  View,
  type ScrollViewProps,
} from 'react-native';
import { useKeyboardHeight } from '../utils/useKeyboardHeight';

interface Props extends ScrollViewProps {
  extraScrollHeight?: number;
  children: React.ReactNode;
}

export const KeyboardAwareScrollView = React.forwardRef<ScrollView, Props>(
  ({ children, style, contentContainerStyle, extraScrollHeight = 140, ...rest }, forwardedRef) => {
    const internalRef = useRef<ScrollView>(null);
    const scrollViewRef = (forwardedRef as React.RefObject<ScrollView>) || internalRef;
    const keyboardHeight = useKeyboardHeight();

    const scrollToFocused = () => {
      try {
        if (!scrollViewRef.current) return;
        const currentlyFocused = TextInput.State?.currentlyFocusedInput
          ? TextInput.State.currentlyFocusedInput()
          : null;

        if (currentlyFocused) {
          const scrollResponder = scrollViewRef.current.getScrollResponder();
          if (scrollResponder && typeof scrollResponder.scrollResponderScrollNativeHandleToKeyboard === 'function') {
            const handle = findNodeHandle(currentlyFocused as any);
            if (handle) {
              scrollResponder.scrollResponderScrollNativeHandleToKeyboard(
                handle,
                extraScrollHeight,
                true,
              );
              return;
            }
          }
        }
        // Fallback: smooth scroll to reveal focused lower inputs
        scrollViewRef.current.scrollToEnd({ animated: true });
      } catch {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }
    };

    useEffect(() => {
      const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
      const showSub = Keyboard.addListener(showEvent, () => {
        setTimeout(scrollToFocused, 80);
        setTimeout(scrollToFocused, 250);
      });

      return () => {
        showSub.remove();
      };
    }, [extraScrollHeight, scrollViewRef]);

    return (
      <ScrollView
        ref={scrollViewRef}
        style={style}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets={true}
        contentContainerStyle={contentContainerStyle}
        {...rest}>
        {children}
        {/* Dynamic spacer at the bottom when keyboard is visible so input can scroll all the way up */}
        {keyboardHeight > 0 && <View style={{ height: Math.max(keyboardHeight, 280) + 60 }} />}
      </ScrollView>
    );
  },
);

KeyboardAwareScrollView.displayName = 'KeyboardAwareScrollView';
