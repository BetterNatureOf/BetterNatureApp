import 'react-native-url-polyfill/auto';
import React, { useState, useEffect, useCallback } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Text, TextInput, StyleSheet, Platform, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import * as Font from 'expo-font';

import AuthNavigator from './src/navigation/AuthNavigator';
import MainNavigator from './src/navigation/MainNavigator';
import RestaurantNavigator from './src/navigation/RestaurantNavigator';
import AccountWorkspaceBar from './src/components/ui/AccountWorkspaceBar';
import LoadingScreen from './src/screens/auth/LoadingScreen';
import CompleteProfile from './src/screens/auth/CompleteProfile';
import useAuthStore, { ROLES } from './src/store/authStore';
import useNotifStore from './src/store/notifStore';
import { subscribeNotifications } from './src/services/database';
import useAuth from './src/hooks/useAuth';
import useFreshAppVersion from './src/hooks/useFreshAppVersion';
import linking, { restoreBootDeepLink } from './src/navigation/linking';
import OfflineBanner from './src/components/ui/OfflineBanner';
import { injectWebFonts } from './src/config/webFonts';
import ErrorBoundary from './src/components/ui/ErrorBoundary';
import PasswordConfirmHost from './src/components/ui/PasswordConfirmHost';
import { registerForPushNotifications } from './src/services/push';
import { fp } from './src/config/scale';

// Lock font scaling across the whole app so layouts stay consistent
// regardless of the user's OS accessibility text-size setting.
if (Text.defaultProps == null) Text.defaultProps = {};
Text.defaultProps.allowFontScaling = false;
Text.defaultProps.maxFontSizeMultiplier = 1.2;
if (TextInput.defaultProps == null) TextInput.defaultProps = {};
TextInput.defaultProps.allowFontScaling = false;
TextInput.defaultProps.maxFontSizeMultiplier = 1.2;

// (Removed) Previously we tried to inject a default fontFamily onto
// Text.defaultProps.style on web. Doing so somehow collided with the
// browser's global DOM Text constructor inside react-native-web's
// minified render path and crashed the whole tree with
//   "Failed to construct 'Text': Please use the 'new' operator…"
//
// The per-Type fontFamily entries in typography.js plus the body-level
// CSS we inject from webFonts.js are sufficient to land Inter
// everywhere it matters.

// Responsive font scaling — monkey-patch Text.render so every <Text> in the
// app automatically has its fontSize run through fp() based on device width.
// This lets us keep hard-coded fontSize values throughout the codebase while
// still rendering correctly on small phones and large phones/tablets.
//
// Skipped on web — react-native-web's <Text> uses a different render path
// and the browser already handles font scaling via CSS.
if (Platform.OS !== 'web') {
  (function applyResponsiveText() {
    const origRender = Text.render;
    if (!origRender || Text.__responsivePatched) return;
    Text.__responsivePatched = true;

    function scaleStyle(style) {
      if (style == null || style === false) return style;
      if (Array.isArray(style)) return style.map(scaleStyle);
      if (typeof style === 'number') {
        const flat = StyleSheet.flatten(style);
        if (flat && typeof flat.fontSize === 'number') {
          return { ...flat, fontSize: fp(flat.fontSize) };
        }
        return style;
      }
      if (typeof style === 'object' && typeof style.fontSize === 'number') {
        return { ...style, fontSize: fp(style.fontSize) };
      }
      return style;
    }

    Text.render = function patchedRender(...args) {
      const el = origRender.apply(this, args);
      if (!el || !el.props) return el;
      return React.cloneElement(el, { style: scaleStyle(el.props.style) });
    };
  })();
}

// The selected workspace chooses the portal; authorization stays on the account.
// Members, chapter presidents, and executives all share MainNavigator —
// presidents/execs see an extra "Manage" tab on top of every member feature.
function rootForRole(role, workspace) {
  if (workspace === 'partner' || (!workspace && role === ROLES.RESTAURANT)) return <RestaurantNavigator />;
  return <MainNavigator />;
}

// Clear any stale localStorage state from the older state-persistence
// approach so it can't confuse anything if it's still hanging around.
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  try { window.localStorage.removeItem('BN_NAV_STATE_v1'); } catch {}
}

// Inject the Google Fonts <link> + base font-family on the web so the
// editorial type stack we reference in typography.js actually loads
// instead of silently falling back to Times New Roman.
injectWebFonts();

export default function App() {
  const [fontsLoaded, setFontsLoaded] = useState(false);
  // Subscribe to Firebase auth state so the user is rehydrated on every
  // reload. Without this, refreshing the page always boots back to the
  // login screen even though Firebase still has a valid session.
  useAuth();
  // On web: poll /version.json + auto-reload when the build behind the
  // CDN has changed. Native is a no-op (handled by OTA elsewhere).
  useFreshAppVersion();
  const { isAuthenticated, isLoading, setLoading, role, user, workspace } = useAuthStore();
  // Google / Apple sign-in lands here without ever filling out the email
  // signup form, so we route them through CompleteProfile first.
  const needsProfile = isAuthenticated && user && user.profile_complete === false;

  // Seed the live site_content cache once at boot. Lets any screen
  // that wants to honor exec edits (Welcome hero, Projects copy,
  // About contact info) read from the same Firestore doc the
  // marketing site is reading.
  useEffect(() => {
    import('./src/services/siteContent').then(({ loadSiteContent }) => {
      loadSiteContent({ force: true }).catch(() => {});
    }).catch(() => {});
  }, []);

  useEffect(() => {
    async function loadFonts() {
      // We dropped the custom Caveat font in favor of editorial system
      // sans/serif. Nothing to load — go straight to "ready".
      setFontsLoaded(true);
      // Don't flip the global isLoading here — useAuth() owns that flag
      // and will clear it once the Firebase auth listener resolves. Flipping
      // it early caused NavigationContainer to mount under AuthNavigator
      // before Firebase rehydrated the session, which made the saved
      // navigation state get discarded on every reload.
    }
    loadFonts();
  }, []);

  // Register for push notifications whenever an authed user lands. MUST
  // sit above any early returns — Rules of Hooks require the same
  // sequence of useEffect calls on every render, and the LoadingScreen
  // bail-out below would otherwise change the hook count and crash the
  // tree to a blank screen on the first authenticated render.
  useEffect(() => {
    if (isAuthenticated && user?.id) {
      registerForPushNotifications(user.id).catch(() => {});
    }
  }, [isAuthenticated, user?.id]);

  useEffect(() => {
    const { setNotifications } = useNotifStore.getState();
    setNotifications([]);
    if (!isAuthenticated || !user?.id) return;
    return subscribeNotifications(user.id, setNotifications, (error) => {
      console.warn('Could not load notifications', error);
    });
  }, [isAuthenticated, user?.id]);

  if (!fontsLoaded || isLoading) {
    return <LoadingScreen />;
  }

  // Each branch gets its own NavigationContainer so linking re-reads the
  // URL when the signed-in app first appears; restore the link the page
  // was opened with (e.g. a rescue alert) before that happens.
  const branch = !isAuthenticated ? 'auth' : needsProfile ? 'profile' : `app-${workspace || role || 'member'}`;
  if (branch.startsWith('app-')) restoreBootDeepLink();

  return (
    <ErrorBoundary>
      <SafeAreaProvider>
      <StatusBar style="dark" />
      <OfflineBanner />
      <View style={{flex:1}}>
      {isAuthenticated && !needsProfile ? <AccountWorkspaceBar /> : null}
      <NavigationContainer
        key={branch}
        linking={linking}
        fallback={<LoadingScreen />}
      >
        {!isAuthenticated
          ? <AuthNavigator />
          : needsProfile
          ? <CompleteProfile />
          : rootForRole(role, workspace)}
      </NavigationContainer>
      </View>
      {/* Native password modal host — subscribes to confirmWithPassword
          requests on Android (iOS uses Alert.prompt, web builds its
          own div modal). Renders nothing until a request arrives. */}
      <PasswordConfirmHost />
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}
