/**
 * Pezzi comuni della pagina «Guide di gruppo» dell'allievo e del foglio di una guida (piano 016 fase 8):
 * la nuvola di cerchi dei posti (grammatica del riferimento Airbnb «Upcoming availability»), le date e
 * il passaggio dell'invito dalla lista al foglio.
 */
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Image as PhotoImage } from 'expo-image';
import Svg, { Circle } from 'react-native-svg';

import { Face } from '../components/v2';
import { useInstructorPhotoUrl } from '../services/userPhotos';
import { V2, ab } from '../theme/v2';
import { MOTO_LESSON_TYPE_LABELS, MOTO_LESSON_TYPE_HINTS } from '../utils/motoLessonType';
import type { GroupLessonInvite } from '../types/regloApi';

const pad2 = (n: number) => String(n).padStart(2, '0');
const cap = (v: string) => (v ? v.charAt(0).toUpperCase() + v.slice(1) : v);

/** «Venerdì 18 dicembre». */
export const fmtDate = (startsAt: string) =>
  cap(new Date(startsAt).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }));

/** Posti liberi dell'invito (mai sotto zero). */
export const freeSeats = (inv: GroupLessonInvite) => Math.max(inv.openSeats ?? inv.capacity - inv.filledSeats, 0);

/** «Ultimo posto» / «2 posti liberi». */
export const seatsWords = (free: number) => (free === 1 ? 'Ultimo posto' : `${free} posti liberi`);

/**
 * Lista → foglio della guida: l'invito e la risposta si fissano all'apertura (come `bookingFlowStore`);
 * il foglio li legge una volta al montaggio. `respond` è quella della lista: toglie la guida e mostra
 * il messaggio, e dice al foglio se chiudersi.
 */
export type GroupInviteSheetData = {
  invite: GroupLessonInvite;
  instructorId: string | null;
  holdText: string;
  respond: (invite: GroupLessonInvite, response: 'accept' | 'decline') => Promise<boolean>;
};
let current: GroupInviteSheetData | null = null;
export const setGroupInviteSheet = (d: GroupInviteSheetData) => {
  current = d;
};
export const readGroupInviteSheet = () => current;

/** Le righe grigie sotto il nome dell'istruttore (veicolo o moto, tipo guida moto). */
export function inviteDetails(inv: GroupLessonInvite): string[] {
  const details: string[] = [];
  if (inv.kind === 'moto') details.push('La moto te la assegniamo noi');
  else if (inv.vehicleName) details.push(inv.vehicleName);
  if (inv.kind === 'moto' && inv.motoLessonType) {
    details.push(`${MOTO_LESSON_TYPE_LABELS[inv.motoLessonType]} · ${MOTO_LESSON_TYPE_HINTS[inv.motoLessonType]}`);
  }
  return details;
}


/** Larghezza della nuvola di cerchi (240 pt nel riferimento). */
const CLOUD_W = ab(240);
const CLOUD_H = 88;

/**
 * La nuvola di cerchi del riferimento Airbnb: i posti misurati (centro e diametro in pt, rispetto al centro della
 * nuvola). Il primo è il volto dell'istruttore (il più grande); poi i posti presi, cerchi grigi pieni anonimi, e
 * quelli liberi, cerchi tratteggiati vuoti. La nuvola usata si ricentra sui cerchi davvero presenti.
 */
const HOST_SLOT = { x: 21, y: 21, d: 51 };
const SEAT_SLOTS = [
  { x: -13, y: -21, d: 43 },
  { x: -26, y: 21, d: 33 },
  { x: 29, y: -24, d: 24 },
  { x: -51, y: -11, d: 24 },
  { x: 57, y: -11, d: 24 },
  { x: 67, y: 21, d: 24 },
  { x: -82, y: -2, d: 24 },
  { x: 89, y: -5, d: 24 },
  { x: -63, y: 23, d: 24 },
];

export function SeatCloud({ instructorId, name, capacity, free, style }: { instructorId: string | null; name: string; capacity: number; free: number; style?: object }) {
  const photo = useInstructorPhotoUrl(instructorId);
  const n = Math.min(capacity, SEAT_SLOTS.length);
  const taken = Math.max(0, Math.min(n, capacity - free));
  const slots = SEAT_SLOTS.slice(0, n);
  const all = [HOST_SLOT, ...slots];
  const minX = Math.min(...all.map((c) => c.x - c.d / 2));
  const maxX = Math.max(...all.map((c) => c.x + c.d / 2));
  const shift = -(minX + maxX) / 2;
  const at = (c: { x: number; y: number; d: number }) => ({
    position: 'absolute' as const,
    left: CLOUD_W / 2 + ab(c.x + shift) - ab(c.d) / 2,
    top: CLOUD_H / 2 + ab(c.y) - ab(c.d) / 2,
    width: ab(c.d),
    height: ab(c.d),
  });
  return (
    <View style={[s.cloud, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {slots.map((c, i) =>
        i < taken ? (
          <View key={i} style={[at(c), s.taken, { borderRadius: ab(c.d) / 2 }]} />
        ) : (
          <Svg key={i} style={at(c)} viewBox={`0 0 ${c.d} ${c.d}`}>
            <Circle cx={c.d / 2} cy={c.d / 2} r={c.d / 2 - 1} fill="none" stroke="#C4C4C4" strokeWidth={1.5} strokeDasharray="2.5 2.5" />
          </Svg>
        ),
      )}
      <View style={[at(HOST_SLOT), s.host, { borderRadius: ab(HOST_SLOT.d) / 2 }]}>
        <Face userId={null} name={name} size={ab(HOST_SLOT.d) - 4} />
        {photo ? (
          <PhotoImage
            source={{ uri: photo }}
            style={[StyleSheet.absoluteFill, { margin: 2, borderRadius: ab(HOST_SLOT.d) / 2 }]}
            contentFit="cover"
            transition={150}
            accessibilityIgnoresInvertColors
          />
        ) : null}
      </View>
    </View>
  );
}

/** «15:00 – 17:00» (la durata sta nel giorno scelto, la card resta a tre righe come il riferimento). */
export const fmtTime = (startsAt: string, endsAt: string | null) => {
  const a = new Date(startsAt);
  const t = (d: Date) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  return endsAt ? `${t(a)} – ${t(new Date(endsAt))}` : t(a);
};

const s = StyleSheet.create({
  cloud: { width: CLOUD_W, height: CLOUD_H },
  taken: { backgroundColor: '#DDDDDD', borderWidth: 2, borderColor: V2.bg },
  host: { backgroundColor: V2.bg, padding: 2, overflow: 'hidden' },
});
