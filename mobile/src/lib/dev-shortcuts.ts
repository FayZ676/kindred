// Development only: lets screens be checked in the simulator without typing.
// Start the dev server with
//   EXPO_PUBLIC_DEV_SIGN_IN_PHONE=+15550001001 EXPO_PUBLIC_DEV_START_ROUTE=/me npx expo start
// and the app signs in with that local test number (code 123456, see
// supabase/config.toml) and opens that screen. EXPO_PUBLIC_DEV_SKIP_PUSH=1
// skips the notification prompt, which can't be answered from a script. Both are ignored outside
// development builds (__DEV__), so nothing here can run in TestFlight.
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';

import { supabase } from '@/lib/supabase';

const TEST_CODE = '123456';

export function useDevSignIn(signedIn: boolean) {
  useEffect(() => {
    const phone = process.env.EXPO_PUBLIC_DEV_SIGN_IN_PHONE;
    if (!__DEV__ || !phone || signedIn) return;
    supabase.auth
      .signInWithOtp({ phone })
      .then(() => supabase.auth.verifyOtp({ phone, token: TEST_CODE, type: 'sms' }));
  }, [signedIn]);
}

export function useDevStartRoute() {
  useEffect(() => {
    const route = process.env.EXPO_PUBLIC_DEV_START_ROUTE;
    if (!__DEV__ || !route) return;
    router.push(route as Href);
  }, []);
}

export const devSkipPush = __DEV__ && process.env.EXPO_PUBLIC_DEV_SKIP_PUSH === '1';
// EXPO_PUBLIC_DEV_SKIP_QUOTE=1 skips the opening quote, to get straight to a screen.
export const devSkipQuote = __DEV__ && process.env.EXPO_PUBLIC_DEV_SKIP_QUOTE === '1';
