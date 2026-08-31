import type Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { TextStyle, ViewStyle } from 'react-native';

import { dictionaries, type Lang, type Strings } from './strings';

const LANG_KEY = 'darzi.lang';

type IconName = keyof typeof Ionicons.glyphMap;

type LangValue = {
  lang: Lang;
  L: Strings;
  isUr: boolean;
  /** `row` / `row-reverse` — mirrors the design's `dir` attribute */
  row: ViewStyle['flexDirection'];
  rowReverse: ViewStyle['flexDirection'];
  textAlign: TextStyle['textAlign'];
  /** Back/forward chevrons flip with direction, as in the design */
  backArrow: IconName;
  fwdArrow: IconName;
  /** Urdu letter-spacing on all-caps labels must be 0 — Nastaliq is cursive */
  capSpacing: number;
  langButton: string;
  setLang: (l: Lang) => void;
  toggleLang: () => void;
  ready: boolean;
};

const Ctx = createContext<LangValue | null>(null);

export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('ur');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(LANG_KEY)
      .then((v) => {
        if (v === 'en' || v === 'ur') setLangState(v);
      })
      .finally(() => setReady(true));
  }, []);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    void AsyncStorage.setItem(LANG_KEY, l);
  }, []);

  const value = useMemo<LangValue>(() => {
    const isUr = lang === 'ur';
    return {
      lang,
      L: dictionaries[lang],
      isUr,
      row: isUr ? 'row-reverse' : 'row',
      rowReverse: isUr ? 'row' : 'row-reverse',
      textAlign: isUr ? 'right' : 'left',
      backArrow: isUr ? 'chevron-forward' : 'chevron-back',
      fwdArrow: isUr ? 'chevron-back' : 'chevron-forward',
      capSpacing: isUr ? 0 : 2.5,
      langButton: isUr ? 'English' : 'اردو',
      setLang,
      toggleLang: () => setLang(isUr ? 'en' : 'ur'),
      ready,
    };
  }, [lang, ready, setLang]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLang() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useLang must be used inside <LangProvider>');
  return v;
}
