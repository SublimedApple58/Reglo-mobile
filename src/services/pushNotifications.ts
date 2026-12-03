import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { regloApi } from './regloApi';

const PUSH_TOKEN_KEY = 'reglo_push_token';
const PUSH_INTENT_KEY = 'reglo_push_intent';
const PUSH_INTENT_DATA_KEY = 'reglo_push_intent_data';

let listenersBound = false;
let androidChannelReady = false;
const intentListeners = new Set<(intent: string, data?: Record<string, unknown>, tapped?: boolean) => void>();

type PushRegistrationSkippedReason = 'web' | 'simulator' | 'permission_denied';

export type PushRegistrationResult =
  | { status: 'registered'; token: string }
  | { status: 'skipped'; reason: PushRegistrationSkippedReason };

const getProjectId = () => {
  const easConfig = (Constants as unknown as { easConfig?: { projectId?: string } }).easConfig;
  if (easConfig?.projectId) return easConfig.projectId;

  const expoConfig = (Constants as unknown as {
    expoConfig?: { extra?: { eas?: { projectId?: string } } };
  }).expoConfig;
  return expoConfig?.extra?.eas?.projectId;
};

const requestPushPermission = async () => {
  const settings = await Notifications.getPermissionsAsync();
  if (settings.granted || settings.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) {
    return true;
  }
  const next = await Notifications.requestPermissionsAsync();
  return next.granted || next.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
};

const savePushIntent = async (value: string, data?: Record<string, unknown>) => {
  await SecureStore.setItemAsync(PUSH_INTENT_KEY, value);
  if (data) {
    await SecureStore.setItemAsync(PUSH_INTENT_DATA_KEY, JSON.stringify(data));
  }
};

const extractIntent = (data: unknown): string | null => {
  if (!data || typeof data !== 'object') return null;
  const record = data as Record<string, unknown>;
  const value = record.kind ?? record.intent ?? record.type;
  return typeof value === 'string' ? value : null;
};

const emitIntent = (intent: string | null, data?: Record<string, unknown>, tapped = false) => {
  if (!intent) return;
  intentListeners.forEach((listener) => {
    try {
      listener(intent, data, tapped);
    } catch (error) {
      console.warn('[Push] Intent listener error', error);
    }
  });
};

const ensureListeners = () => {
  if (listenersBound) return;

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });

  Notifications.addNotificationReceivedListener((notification) => {
    const data = notification.request.content.data as Record<string, unknown> | undefined;
    const intent = extractIntent(data);
    emitIntent(intent, data ?? undefined);
  });

  Notifications.addNotificationResponseReceivedListener((response) => {
    const data = response.notification.request.content.data as Record<string, unknown> | undefined;
    const intent = extractIntent(data);
    if (intent) {
      savePushIntent(intent, data ?? undefined).catch(() => undefined);
    }
    // REG-830: `tapped` = l'utente ha toccato la notifica (non è solo arrivata).
    emitIntent(intent, data ?? undefined, true);
  });

  listenersBound = true;
};

const ensureAndroidNotificationChannel = async () => {
  if (Platform.OS !== 'android' || androidChannelReady) return;
  try {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Reglo',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 220, 120, 220],
      lightColor: '#111111',
      sound: 'default',
    });
    androidChannelReady = true;
  } catch (error) {
    console.warn('[Push] Failed to configure Android notification channel', error);
  }
};

export const registerPushToken = async () => {
  if (Platform.OS === 'web') return { status: 'skipped', reason: 'web' } satisfies PushRegistrationResult;
  if (!Device.isDevice) return { status: 'skipped', reason: 'simulator' } satisfies PushRegistrationResult;
  ensureListeners();
  await ensureAndroidNotificationChannel();

  const granted = await requestPushPermission();
  if (!granted) {
    return { status: 'skipped', reason: 'permission_denied' } satisfies PushRegistrationResult;
  }

  const projectId = getProjectId();
  console.log(`[Push] Register start (projectId=${projectId ?? 'none'})`);
  let token: string | null = null;
  let withProjectError: unknown;
  let fallbackError: unknown;

  if (projectId) {
    try {
      const tokenRes = await Notifications.getExpoPushTokenAsync({ projectId });
      token = tokenRes.data;
    } catch (error) {
      withProjectError = error;
      console.warn('[Push] getExpoPushTokenAsync with projectId failed', error);
    }
  }

  if (!token) {
    try {
      const tokenRes = await Notifications.getExpoPushTokenAsync();
      token = tokenRes.data;
    } catch (error) {
      fallbackError = error;
    }
  }

  if (!token) {
    throw new Error(
      `[Push] Unable to obtain Expo push token. projectId=${projectId ?? 'none'} ` +
        `withProjectError=${String(withProjectError ?? 'none')} ` +
        `fallbackError=${String(fallbackError ?? 'none')}`
    );
  }

  await regloApi.registerPushToken({
    token,
    platform: Platform.OS === 'android' ? 'android' : 'ios',
  });
  await SecureStore.setItemAsync(PUSH_TOKEN_KEY, token);
  const tokenPreview = `${token.slice(0, 12)}...${token.slice(-6)}`;
  console.log(`[Push] Device token registered (${tokenPreview})`);
  return { status: 'registered', token } satisfies PushRegistrationResult;
};

export const unregisterPushToken = async () => {
  if (Platform.OS === 'web') return;

  const token = await SecureStore.getItemAsync(PUSH_TOKEN_KEY);
  if (!token) return;

  try {
    await regloApi.unregisterPushToken({ token });
  } finally {
    await SecureStore.deleteItemAsync(PUSH_TOKEN_KEY);
  }
};

/**
 * Peek at the pending push intent without consuming it.
 * Used by _layout.tsx for routing only — the overlay consumes it later.
 */
export const peekLaunchPushIntent = async (): Promise<string | null> => {
  const stored = await SecureStore.getItemAsync(PUSH_INTENT_KEY);
  if (stored) return stored;
  const response = await Notifications.getLastNotificationResponseAsync();
  return extractIntent(response?.notification.request.content.data);
};

export const consumePendingPushIntent = async (): Promise<{ intent: string; data?: Record<string, unknown> } | null> => {
  const intent = await SecureStore.getItemAsync(PUSH_INTENT_KEY);
  if (!intent) return null;
  let data: Record<string, unknown> | undefined;
  try {
    const raw = await SecureStore.getItemAsync(PUSH_INTENT_DATA_KEY);
    if (raw) data = JSON.parse(raw) as Record<string, unknown>;
  } catch {}
  await SecureStore.deleteItemAsync(PUSH_INTENT_KEY);
  await SecureStore.deleteItemAsync(PUSH_INTENT_DATA_KEY).catch(() => undefined);
  return { intent, data };
};

export const consumePendingOrLaunchPushIntent = async (): Promise<{ intent: string; data?: Record<string, unknown> } | null> => {
  const pending = await consumePendingPushIntent();
  if (pending) return pending;
  const response = await Notifications.getLastNotificationResponseAsync();
  const data = response?.notification.request.content.data as Record<string, unknown> | undefined;
  const intent = extractIntent(data);
  if (intent) {
    await Notifications.clearLastNotificationResponseAsync().catch(() => undefined);
    return { intent, data };
  }
  return null;
};

export const subscribePushIntent = (
  listener: (intent: string, data?: Record<string, unknown>, tapped?: boolean) => void,
) => {
  ensureListeners();
  intentListeners.add(listener);
  return () => {
    intentListeners.delete(listener);
  };
};
