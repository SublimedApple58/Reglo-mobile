import React from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useUnreadNotifications } from '../hooks/useUnreadNotifications';
import { useStackBase } from '../hooks/useStackBase';
import { LineIcon } from './v2/LineIcon';
import { V2_FONT } from '../theme/fonts';
import { V2 } from '../theme/v2';

/**
 * Design system v2 (fase 6): tondo grigio piatto da 40 come la campanella del
 * Profilo di Airbnb (§V2.0), glifo 20 `#222`.
 */
const headerCircleV2: ViewStyle = { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F2F2F2' };
const pressedV2: ViewStyle = { opacity: 0.6, transform: [{ scale: 0.94 }] };

/**
 * Disponibilità (REG-638, «T1 piatta»): l'istruttore la apre dall'orologio
 * nell'intestazione dell'Agenda invece che da una tab. È una push dello stack
 * Agenda (`home/availability`), così si chiude con lo swipe da sinistra.
 */
export function AvailabilityButton({
  style,
  instructor,
}: {
  style?: StyleProp<ViewStyle>;
  /** Rimasto per compatibilità: c'è solo l'aspetto v2 (piano 006). */
  look?: 'v2';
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
      style={({ pressed }) => [headerCircleV2, pressed && pressedV2, style]}
      accessibilityRole="button"
      accessibilityLabel={instructor ? `Disponibilità di ${instructor.name}` : 'Disponibilità'}
      testID="availability-button"
    >
      {/* Un concetto = un'icona (14/12/2026): la disponibilità è l'orologio a linea di tutte le righe v2. */}
      <LineIcon name="clock" size={20} />
    </Pressable>
  );
}

/**
 * Campanella delle notifiche (REG-638, tab bar «T1 piatta»): per l'istruttore
 * «Notifiche» non è più nella barra e si apre da qui, come push dello stack
 * Agenda o Road (`home/notifications`, `drive/notifications`): swipe indietro nativo.
 */
export function InboxBellButton({ style }: { style?: StyleProp<ViewStyle>; /** Solo v2 (piano 006). */ look?: 'v2' }) {
  const router = useRouter();
  const unread = useUnreadNotifications();
  // Push nello stack da cui si tocca (Agenda o Road): indietro torna lì.
  const stackBase = useStackBase('home');
  return (
    <Pressable
      onPress={() => router.push(`/(tabs)/${stackBase}/notifications` as never)}
      hitSlop={8}
      style={({ pressed }) => [headerCircleV2, pressed && pressedV2, style]}
      accessibilityRole="button"
      accessibilityLabel={unread ? `Notifiche, ${unread} da leggere` : 'Notifiche'}
      testID="inbox-bell"
    >
      <Ionicons name="notifications-outline" size={20} color="#222222" />
      {/* Notifiche lette: il pallino esce in dissolvenza, il numero cambia incrociato (piano 007). */}
      {unread > 0 ? (
        <Animated.View
          style={s.badge}
          entering={FadeIn.duration(220).reduceMotion(ReduceMotion.Never)}
          exiting={FadeOut.duration(220).reduceMotion(ReduceMotion.Never)}
        >
          <Animated.Text key={unread > 9 ? '9+' : unread} entering={FadeIn.duration(200).reduceMotion(ReduceMotion.Never)} style={s.badgeTx}>
            {unread > 9 ? '9+' : String(unread)}
          </Animated.Text>
        </Animated.View>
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
    // Dove Airbnb mette il rosa noi il brand, sempre (design-system §1.1): come il badge della tab bar.
    // Il numero è la tinta scura del brand, mai nero né bianco; anello bianco (il brand non tocca il nero).
    backgroundColor: V2.brand,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  badgeTx: { fontSize: 10, fontFamily: V2_FONT.semibold, color: V2.onBrand },
});
