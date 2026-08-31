import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

/**
 * Custom hook to get real-time software keyboard height on both Android and iOS.
 * Solves React Native Modal & Android KeyboardAvoidingView offset issues 100%.
 */
export function useKeyboardHeight() {
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const onShow = (e: any) => {
      const h = e?.endCoordinates?.height;
      setKeyboardHeight(typeof h === 'number' && h > 0 ? h : 300);
    };
    const onHide = () => {
      setKeyboardHeight(0);
    };

    const s1 = Keyboard.addListener('keyboardWillShow', onShow);
    const s2 = Keyboard.addListener('keyboardDidShow', onShow);
    const s3 = Keyboard.addListener('keyboardWillHide', onHide);
    const s4 = Keyboard.addListener('keyboardDidHide', onHide);

    return () => {
      s1.remove();
      s2.remove();
      s3.remove();
      s4.remove();
    };
  }, []);

  return keyboardHeight;
}
