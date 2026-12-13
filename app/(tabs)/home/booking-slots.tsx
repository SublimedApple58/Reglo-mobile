import React, { memo, useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { bookingFlowStore, type BookingFlowState } from '../../../src/stores/bookingFlowStore';
import { Button, EmptyState, FormSheet, PickRow } from '../../../src/components/v2';
import { MORALE_ART } from '../../../src/theme/moraleArt';
import { V2_TYPE, ab } from '../../../src/theme/v2';
import { isSameSlot, slotKey, slotLocationMode } from '../../../src/utils/slotLocation';
import type { AvailableSlot } from '../../../src/types/regloApi';

/**
 * «Orari liberi» (allievo) — v2 (13/12/2026, piano 001, anteprima
 * `prenota/50`): foglio sopra «Prenota una guida», titolo al centro con
 * «gio 18 dic · 60 min · sede» sotto; Mattina / Pomeriggio / Sera come titoli
 * di sezione; ogni orario è una riga di scelta (`PickRow`, orario 16/400,
 * istruttore grigio sotto, tondo di scelta a destra), niente card. CTA nera
 * «Continua con le 15:00», spenta finché non scegli.
 * REG-790: scelto l'orario NON si prenota subito: «Continua» apre il foglio
 * di riepilogo (`booking-review`), che conferma con `onConfirmBooking`.
 */

const WEEK_SHORT = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
const MONTH_SHORT = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
/** «gio 18 dic» */
const shortDay = (d: Date) => `${WEEK_SHORT[d.getDay()]} ${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`;

/** «9:00» (senza lo zero davanti, come nell'anteprima). */
const hm = (iso: string) => {
  const d = new Date(iso);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
};

type SlotWithInstructor = AvailableSlot & { instructorName?: string | null };

const PARTS: Array<{ key: string; title: string; until: number }> = [
  { key: 'morning', title: 'Mattina', until: 13 },
  { key: 'afternoon', title: 'Pomeriggio', until: 19 },
  { key: 'evening', title: 'Sera', until: 24 },
];

export default function BookingSlotsScreen() {
  const router = useRouter();
  const [snapshot] = useState(() => bookingFlowStore.get());
  const [selectedSlot, setSelectedSlot] = useState<BookingFlowState['selectedSlot']>(null);

  // Gli orari seguono lo store: se alla conferma uno risulta appena preso,
  // il riepilogo si chiude e qui quell'orario non c'è più.
  const live = useSyncExternalStore(bookingFlowStore.subscribe, bookingFlowStore.get);
  const slots = (live?.slots ?? snapshot?.slots ?? []) as SlotWithInstructor[];
  useEffect(() => {
    setSelectedSlot((cur) => (cur && !slots.some((x) => x.startsAt === cur.startsAt) ? null : cur));
  }, [slots]);
  // REG-705e: un luogo solo → nel sottotitolo; più luoghi → su ogni orario.
  const locationMode = useMemo(() => slotLocationMode(slots), [slots]);
  const groups = useMemo(
    () =>
      PARTS.map((part, i) => {
        const from = i === 0 ? 0 : PARTS[i - 1].until;
        return {
          ...part,
          slots: slots.filter((sl) => {
            const h = new Date(sl.startsAt).getHours();
            return h >= from && h < part.until;
          }),
        };
      }).filter((g) => g.slots.length > 0),
    [slots],
  );

  const select = useCallback((slot: SlotWithInstructor) => {
    Haptics.selectionAsync().catch(() => undefined);
    setSelectedSlot(slot);
  }, []);

  if (!snapshot) return <View style={s.empty} />;

  const { preferredDate, durationMinutes } = snapshot;

  const handleContinue = () => {
    if (!selectedSlot) return;
    bookingFlowStore.set({ selectedSlot });
    router.push('/(tabs)/home/booking-review');
  };

  const count = slots.length;
  const subtitle = [
    shortDay(preferredDate),
    `${durationMinutes} min`,
    locationMode.mode === 'single' ? locationMode.name : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <FormSheet
      title={count ? 'Orari liberi' : 'Nessun orario libero'}
      subtitle={subtitle}
      testID="booking-slots-sheet"
      cta={
        count ? (
          <Button
            label={selectedSlot ? `Continua con le ${hm(selectedSlot.startsAt)}` : 'Scegli un orario'}
            onPress={handleContinue}
            disabled={!selectedSlot}
            testID="booking-slots-confirm"
          />
        ) : undefined
      }
    >
      {count === 0 ? (
        <EmptyState
          icon={MORALE_ART.espresso}
          title="Nessun orario libero"
          text="Per questo giorno non ci sono guide libere. Prova un altro giorno."
          action={<Button variant="secondary" size="medium" label="Cambia giorno" onPress={() => router.back()} />}
          testID="booking-slots-empty"
        />
      ) : (
        groups.map((group, gi) => (
          <View key={group.key} style={gi === 0 ? s.firstSection : s.section}>
            <Text style={s.sectionTitle} accessibilityRole="header">{group.title}</Text>
            {group.slots.map((slot) => (
              <SlotRow
                key={slotKey(slot)}
                slot={slot}
                active={isSameSlot(selectedSlot, slot)}
                showLocation={locationMode.mode === 'multi'}
                onSelect={select}
              />
            ))}
          </View>
        ))
      )}
    </FormSheet>
  );
}

/** Riga di un orario: «9:00 – 10:00», sotto istruttore · luogo, tondo di scelta. */
const SlotRow = memo(function SlotRow({
  slot,
  active,
  showLocation,
  onSelect,
}: {
  slot: SlotWithInstructor;
  active: boolean;
  showLocation: boolean;
  onSelect: (slot: SlotWithInstructor) => void;
}) {
  const meta = [slot.instructorName, showLocation ? slot.locationName : null].filter(Boolean).join(' · ');
  return (
    <PickRow
      label={`${hm(slot.startsAt)} – ${hm(slot.endsAt)}`}
      sub={meta || null}
      on={active}
      onPress={() => onSelect(slot)}
      testID={`booking-slot-${hm(slot.startsAt)}`}
    />
  );
});

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  firstSection: { marginTop: ab(8) },
  section: { marginTop: ab(24) },
  sectionTitle: { ...V2_TYPE.sectionTitle, marginBottom: ab(4) },
});
