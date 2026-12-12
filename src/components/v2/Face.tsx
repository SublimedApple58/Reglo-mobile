import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { UserPhotoCircle } from '../UserPhotoCircle';
import { initialsOf } from '../../road/format';
import { V2 } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';

/**
 * Volto v2 (Messaggi/Profilo di Airbnb, §V2.0): la foto profilo; senza foto le
 * iniziali `#222` su grigio tenue. Piatto: niente ombra né lucentezza, niente
 * colori inventati (il colore viene solo dalle foto).
 */
export const Face = React.memo(function Face({ userId, name, size = 48 }: { userId: string | null | undefined; name: string; size?: number }) {
  const round = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View style={[round, s.clip]}>
      <UserPhotoCircle userId={userId} size={size}>
        <View style={[round, s.initials]}>
          <Text style={[s.initialsTx, { fontSize: Math.round(size * 0.32) }]}>{initialsOf(name)}</Text>
        </View>
      </UserPhotoCircle>
    </View>
  );
});

const s = StyleSheet.create({
  clip: { overflow: 'hidden', backgroundColor: V2.fill },
  initials: { alignItems: 'center', justifyContent: 'center', backgroundColor: V2.fill },
  // Iniziali a 500, mai bold (Tiziano 12/12): come una foto, non un titolo.
  initialsTx: { fontFamily: V2_FONT.medium, color: V2.ink, letterSpacing: -0.3 },
});
