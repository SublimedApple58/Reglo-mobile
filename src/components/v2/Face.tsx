import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { UserPhotoCircle } from '../UserPhotoCircle';
import { faceInitialOf, faceTintOf } from '../../theme/faceTints';
import { V2_FONT } from '../../theme/fonts';

/**
 * Il tondo senza foto, UNO per tutta l'app (piano 020 fase 6, Tiziano
 * 18/12/2026, «la cosa più vicina ad Airbnb»): una sola iniziale del nome
 * (Airbnb: 40% del diametro, 600) su una tinta tenue scelta dalla persona
 * (`faceTintOf`: stesso id = stesso colore in Agenda, roster, Road, profilo),
 * l'iniziale nella stessa tinta scura. Lo usano `Face` e i volti piccoli
 * (pill dell'Agenda, blocchi, volto clay) dentro `UserPhotoCircle`.
 */
export const FaceInitial = React.memo(function FaceInitial({
  seed,
  name,
  size,
}: {
  /** Id utente (o, senza, il nome): decide la tinta. */
  seed: string | null | undefined;
  name: string | null | undefined;
  size: number;
}) {
  const tint = faceTintOf(seed || name);
  return (
    <View style={[s.initials, { width: size, height: size, borderRadius: size / 2, backgroundColor: tint.bg }]}>
      <Text style={[s.initialsTx, { color: tint.ink, fontSize: Math.max(7, Math.round(size * 0.4)) }]} numberOfLines={1} allowFontScaling={false}>
        {faceInitialOf(name)}
      </Text>
    </View>
  );
});

/**
 * Volto v2 (Messaggi/Profilo di Airbnb, §V2.0): la foto profilo (in
 * dissolvenza, cache); senza foto `FaceInitial`. Piatto: niente ombra né
 * lucentezza.
 */
export const Face = React.memo(function Face({ userId, name, size = 48 }: { userId: string | null | undefined; name: string; size?: number }) {
  const round = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View style={[round, s.clip]}>
      <UserPhotoCircle userId={userId} size={size}>
        <FaceInitial seed={userId} name={name} size={size} />
      </UserPhotoCircle>
    </View>
  );
});

const s = StyleSheet.create({
  clip: { overflow: 'hidden' },
  initials: { alignItems: 'center', justifyContent: 'center' },
  initialsTx: { fontFamily: V2_FONT.semibold, letterSpacing: -0.2 },
});
