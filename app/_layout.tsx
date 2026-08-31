import {
  BricolageGrotesque_700Bold,
  useFonts as useBricolage,
} from '@expo-google-fonts/bricolage-grotesque';
import {
  Karla_400Regular,
  Karla_700Bold,
  Karla_800ExtraBold,
  useFonts as useKarla,
} from '@expo-google-fonts/karla';
import {
  NotoNastaliqUrdu_400Regular,
  NotoNastaliqUrdu_500Medium,
  NotoNastaliqUrdu_600SemiBold,
  NotoNastaliqUrdu_700Bold,
  useFonts as useNastaliq,
} from '@expo-google-fonts/noto-nastaliq-urdu';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFonts as useExpoFonts } from 'expo-font';
import { Stack, usePathname, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider } from '../src/auth/AuthProvider';
import { ShopProvider } from '../src/data/ShopProvider';
import { SyncProvider } from '../src/firebase/sync';
import { logScreenView } from '../src/firebase/analytics';
import { LangProvider, useLang } from '../src/i18n/LangProvider';
import { initLocalNotifications } from '../src/notifications/localNotifications';
import { NewOrderProvider } from '../src/order/NewOrderProvider';
import { color } from '../src/theme/tokens';
import { ToastProvider } from '../src/ui/Toast';
import { initLogger } from '../src/utils/logger';

initLogger();

void SplashScreen.preventAutoHideAsync();

function RootInitializer() {
  useEffect(() => {
    const unsubPromise = initLocalNotifications();
    return () => {
      unsubPromise.then((unsub) => unsub?.()).catch(() => {});
    };
  }, []);

  return null;
}

function NavigationLogger() {
  const pathname = usePathname();
  const segments = useSegments();

  useEffect(() => {
    if (pathname) {
      const screenName = pathname || '/';
      const screenClass = segments.join('/') || 'home';
      console.log(`[Screen] Navigated to: ${screenName} (${screenClass})`);
      void logScreenView(screenName, screenClass);
    }
  }, [pathname, segments]);

  return null;
}

function Gate({ children }: { children: React.ReactNode }) {
  const { ready } = useLang();
  const [bricolage] = useBricolage({ BricolageGrotesque_700Bold });
  const [karla] = useKarla({ Karla_400Regular, Karla_700Bold, Karla_800ExtraBold });
  const [nastaliq] = useNastaliq({
    NotoNastaliqUrdu_400Regular,
    NotoNastaliqUrdu_500Medium,
    NotoNastaliqUrdu_600SemiBold,
    NotoNastaliqUrdu_700Bold,
  });
  const [iconFonts] = useExpoFonts(Ionicons.font);

  const loaded = ready && bricolage && karla && nastaliq && iconFonts;

  useEffect(() => {
    if (loaded) void SplashScreen.hideAsync();
  }, [loaded]);

  // Holding the splash until the Nastaliq face is resident avoids a visible
  // reflow from the fallback font on the very first Urdu screen.
  if (!loaded) return null;
  return <>{children}</>;
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthProvider>
          <SyncProvider>
            <ShopProvider>
              <LangProvider>
                <Gate>
                  <NewOrderProvider>
                    <ToastProvider>
                      <RootInitializer />
                      <NavigationLogger />
                      <StatusBar style="light" backgroundColor={color.green} translucent />
                      <Stack
                        screenOptions={{
                          headerShown: false,
                          contentStyle: { backgroundColor: color.cream },
                          animation: 'slide_from_right',
                        }}>
                        <Stack.Screen name="index" options={{ animation: 'none' }} />
                        <Stack.Screen name="(auth)" options={{ animation: 'none' }} />
                        <Stack.Screen name="(owner)" options={{ animation: 'none' }} />
                        <Stack.Screen name="(worker)" options={{ animation: 'none' }} />
                        <Stack.Screen name="(customer)" options={{ animation: 'none' }} />
                      </Stack>
                    </ToastProvider>
                  </NewOrderProvider>
                </Gate>
              </LangProvider>
            </ShopProvider>
          </SyncProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
