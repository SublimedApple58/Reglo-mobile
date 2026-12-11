import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FadeImage } from './FadeImage';
import { initialsOf } from '../road/format';
import { CLAY } from '../theme/clay';

/**
 * Piano 008 (regola fissa di Tiziano, 11/12/2026): dove l'app dice «la tua
 * autoscuola» c'è il LOGO caricato dall'autoscuola, mai ricolorato; se manca,
 * le iniziali. Qui la versione piccola accanto al nome.
 */
export function SchoolLogo({ logoUrl, name, size = 20 }: { logoUrl: string | null | undefined; name: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  const radius = Math.round(size * 0.26);
  if (logoUrl && !failed) {
    return (
      <FadeImage
        source={{ uri: logoUrl }}
        style={{ width: size, height: size, borderRadius: radius }}
        resizeMode="contain"
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <View style={[st.initials, { width: size, height: size, borderRadius: radius }]}>
      <Text style={[st.initialsText, { fontSize: Math.round(size * 0.42) }]}>{initialsOf(name)}</Text>
    </View>
  );
}

/** Logo + nome su una riga (riepilogo, momenti, attesa). */
export function SchoolMark({
  logoUrl,
  name,
  size = 20,
  textStyle,
}: {
  logoUrl: string | null | undefined;
  name: string;
  size?: number;
  textStyle?: object;
}) {
  return (
    <View style={st.row}>
      <SchoolLogo logoUrl={logoUrl} name={name} size={size} />
      <Text style={[st.name, textStyle]} numberOfLines={1}>
        {name}
      </Text>
    </View>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flexShrink: 1, fontSize: 16, fontWeight: '500', color: CLAY.ink3 },
  initials: { backgroundColor: CLAY.ink, alignItems: 'center', justifyContent: 'center' },
  initialsText: { color: '#FFFFFF', fontWeight: '600' },
});
