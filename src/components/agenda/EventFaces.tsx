import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { UserPhotoCircle } from '../UserPhotoCircle';
import { initialsOf } from '../../road/format';

export type EventPerson = { id: string; userId: string | null; name: string };

/** Le persone di un gruppo o di un esame dalle sue righe (posti vuoti e segnaposto esclusi da `skip`). */
export function eventPeople<A extends { id: string; studentId: string; student?: { firstName?: string | null; lastName?: string | null } | null }>(
  appts: A[],
  skip: (a: A) => boolean,
): EventPerson[] {
  return appts
    .filter((a) => !skip(a))
    .map((a) => ({
      id: a.id,
      userId: a.studentId,
      name: [a.student?.firstName, a.student?.lastName].filter(Boolean).join(' ') || 'Allievo',
    }));
}

/** Posto vuoto di un gruppo (riga segnaposto `gl-empty:`). */
export const isGroupEmptySeat = (a: { id: string }) => String(a.id).startsWith('gl-empty:');

/** Altezza minima di un blocco perché sotto titolo e ora ci stiano i volti (padding 4+4, righe 15+14). */
export const eventFacesMinHeight = (big: boolean) => (big ? 4 + 15 + 14 + 7 + 29 + 4 : 4 + 15 + 14 + 5 + 22 + 4);

/**
 * Chi c'è in un blocco di gruppo o d'esame in agenda (piano 018 fase 6, anteprime fase3b A scelte da Tiziano il
 * 17/12/2026): volti sovrapposti (foto, altrimenti iniziali nella tinta del blocco su bianco velato, anello nel
 * colore del fondo), poi i posti liberi come puntini tenui nella tinta, poi (nel giorno della propria agenda) i
 * nomi. Un componente solo per settimana, giorno di «Tutti» e giorno di «La mia», gruppi ed esami.
 *
 * - `size` 19 nelle colonne, 26 nel blocco largo (`big`).
 * - `free`: posti liberi (puntini); 0 o assente = niente puntini.
 * - `width`: spazio utile; i volti che non ci stanno si tolgono (resta sempre almeno uno).
 */
export const EventFaces = React.memo(function EventFaces({
  people,
  free = 0,
  big = false,
  width,
  ink,
  fill,
  names,
  nameColor,
}: {
  people: EventPerson[];
  free?: number;
  big?: boolean;
  width: number;
  ink: string;
  fill: string;
  /** Nomi dopo i volti (blocco largo): «Martina, Luca». */
  names?: boolean;
  nameColor?: string;
}) {
  if (!people.length && !free) return null;
  const size = big ? 26 : 19;
  const overlap = big ? 4 : 3;
  const dot = big ? 10 : 8;
  // Quanti volti stanno nella larghezza (i puntini si tolgono per primi).
  const step = size - overlap;
  const maxFaces = Math.max(1, Math.floor((width - overlap) / step));
  const shown = people.slice(0, maxFaces);
  const facesW = shown.length ? shown.length * step + overlap : 0;
  // Il primo puntino sta 9 dopo i volti, gli altri a 4 l'uno dall'altro.
  const dotsRoom = width - facesW - (shown.length ? 9 : 0) + 4;
  const dots = Math.max(0, Math.min(free, Math.floor(dotsRoom / (dot + 4)), 6));
  return (
    <View style={[s.row, { marginTop: big ? 7 : 5 }]}>
      {shown.map((p, i) => (
        <View
          key={p.id}
          style={[
            s.ring,
            { width: size + 3, height: size + 3, borderRadius: (size + 3) / 2, backgroundColor: fill, marginLeft: i === 0 ? -1.5 : -overlap - 1.5, zIndex: shown.length - i },
          ]}
        >
          <UserPhotoCircle userId={p.userId} size={size}>
            <View style={[s.face, { width: size, height: size, borderRadius: size / 2 }]}>
              <Text style={[s.initials, { color: ink, fontSize: big ? 10 : 7.5 }]} numberOfLines={1}>
                {initialsOf(p.name)}
              </Text>
            </View>
          </UserPhotoCircle>
        </View>
      ))}
      {Array.from({ length: dots }, (_, i) => (
        <View
          key={`d${i}`}
          style={{ width: dot, height: dot, borderRadius: dot / 2, backgroundColor: ink, opacity: 0.28, marginLeft: i === 0 ? (shown.length ? 9 - 1.5 : 0) : 4 }}
        />
      ))}
      {names && shown.length ? (
        <Text style={[s.names, { color: nameColor ?? ink }]} numberOfLines={1}>
          {people.map((p) => p.name.split(' ')[0]).join(', ')}
        </Text>
      ) : null}
    </View>
  );
});

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  ring: { alignItems: 'center', justifyContent: 'center' },
  face: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.78)' },
  initials: { fontWeight: '600', letterSpacing: -0.2 },
  names: { flex: 1, minWidth: 0, fontSize: 11, lineHeight: 14, marginLeft: 16 },
});
