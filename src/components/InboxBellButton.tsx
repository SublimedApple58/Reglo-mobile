import React from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useUnreadNotifications } from '../hooks/useUnreadNotifications';
import { useStackBase } from '../hooks/useStackBase';
import { CLAY_SHADOW } from '../theme/clay';
import { LineIcon } from './v2/LineIcon';

/**
 * Design system v2 (fase 6): tondo grigio piatto da 40 come la campanella del
 * Profilo di Airbnb (§V2.0), glifo 20 `#222`.
 */
const headerCircleV2: ViewStyle = { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F2F2F2' };
const pressedV2: ViewStyle = { opacity: 0.6, transform: [{ scale: 0.94 }] };

/** Cerchio bianco clay in rilievo delle azioni in testa (orologio, campanella). */
export const headerCircle: ViewStyle = {
  width: 44,
  height: 44,
  borderRadius: 22,
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: '#FFFFFF',
  // Clay v2 (REG-639): stesso rilievo dei bottoni icona (`raiseSm`).
  ...CLAY_SHADOW.raiseSm,
};

/**
 * Disponibilità (REG-638, «T1 piatta»): l'istruttore la apre dall'orologio
 * nell'intestazione dell'Agenda invece che da una tab. È una push dello stack
 * Agenda (`home/availability`), così si chiude con lo swipe da sinistra.
 */
export function AvailabilityButton({
  style,
  instructor,
  look = 'clay',
}: {
  style?: StyleProp<ViewStyle>;
  look?: 'clay' | 'v2';
  /** REG-794: la disponibilità di un altro istruttore, curata dal titolare. */
  instructor?: { id: string; name: string; phone: string | null };
}) {
  const router = useRouter();
  return (
    <Pressable
      onPress={() =>
        instructor
          ? router.push({
              pathname: '/(tabs)/home/availability',
              params: { instructorId: instructor.id, name: instructor.name, phone: instructor.phone ?? '' },
            } as never)
          : router.push('/(tabs)/home/availability')
      }
      hitSlop={8}
      style={({ pressed }) => (look === 'v2' ? [headerCircleV2, pressed && pressedV2, style] : [headerCircle, pressed && CLAY_SHADOW.sink, style])}
      accessibilityRole="button"
      accessibilityLabel={instructor ? `Disponibilità di ${instructor.name}` : 'Disponibilità'}
      testID="availability-button"
    >
      {/* Un concetto = un'icona (14/12/2026): la disponibilità è l'orologio a linea di tutte le righe v2. */}
      {look === 'v2' ? <LineIcon name="clock" size={20} /> : <Ionicons name="time-outline" size={22} color="#111111" />}
    </Pressable>
  );
}

/**
 * Campanella delle notifiche (REG-638, tab bar «T1 piatta»): per l'istruttore
 * «Notifiche» non è più nella barra e si apre da qui, come push dello stack
 * Agenda o Road (`home/notifications`, `drive/notifications`): swipe indietro nativo.
 */
export function InboxBellButton({ style, look = 'clay' }: { style?: StyleProp<ViewStyle>; look?: 'clay' | 'v2' }) {
  const router = useRouter();
  const unread = useUnreadNotifications();
  // Push nello stack da cui si tocca (Agenda o Road): indietro torna lì.
  const stackBase = useStackBase('home');
  return (
    <Pressable
      onPress={() => router.push(`/(tabs)/${stackBase}/notifications` as never)}
      hitSlop={8}
      style={({ pressed }) => (look === 'v2' ? [headerCircleV2, pressed && pressedV2, style] : [headerCircle, pressed && CLAY_SHADOW.sink, style])}
      accessibilityRole="button"
      accessibilityLabel={unread ? `Notifiche, ${unread} da leggere` : 'Notifiche'}
      testID="inbox-bell"
    >
      <Ionicons name="notifications-outline" size={look === 'v2' ? 20 : 22} color={look === 'v2' ? '#222222' : '#111111'} />
      {unread > 0 ? (
        <View style={s.badge}>
          <Text style={s.badgeTx}>{unread > 9 ? '9+' : String(unread)}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const s = StyleSheet.create({
  badge: {
    position: 'absolute',
    top: -2,
    right: -3,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: '#C13515',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  badgeTx: { fontSize: 10, fontWeight: '700', color: '#FFFFFF' },
});
