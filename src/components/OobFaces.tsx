import React from 'react';
import { StyleSheet, View } from 'react-native';
import { FaceInitial } from './v2/Face';
import type { OobGroup } from '../utils/outOfAvailability';

/**
 * Piano 023 L — il volto di una guida fuori disponibilità: l'iniziale dell'allievo; per la guida di gruppo due
 * volti più piccoli sovrapposti in diagonale (con l'anello bianco), nello stesso quadrato.
 */
export function OobFaces({ group, size }: { group: OobGroup; size: number }) {
  if (!group.isGroupLesson || group.seats.length < 2) {
    const who = group.isGroupLesson ? group.seats[0]?.studentName : group.rep.studentName;
    return <FaceInitial seed={who} name={who} size={size} />;
  }
  const small = Math.round(size * 0.72);
  const ring = { width: small, height: small, borderRadius: small / 2 };
  return (
    <View style={{ width: size, height: size }}>
      <View style={[s.ring, ring]}>
        <FaceInitial seed={group.seats[0].studentName} name={group.seats[0].studentName} size={small - 4} />
      </View>
      <View style={[s.ring, ring, { left: size - small, top: size - small }]}>
        <FaceInitial seed={group.seats[1].studentName} name={group.seats[1].studentName} size={small - 4} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  ring: { position: 'absolute', left: 0, top: 0, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
});
