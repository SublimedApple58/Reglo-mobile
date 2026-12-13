import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SessionFace } from '../components/ClayAccountParts';
import { LoadingDots } from '../components/v2/LoadingDots';
import { PressableScale } from '../components/v2';
import { HERO_BADGE, HERO_FACE } from '../components/v2/ProfileHeroCard';
import { useSession } from '../context/SessionContext';
import { useProfilePhoto } from './useProfilePhoto';
import { V2, V2_SHADOW } from '../theme/v2';

/**
 * Il volto della card col tondino che cambia la foto, nello stesso punto e
 * nella stessa proporzione del distintivo di Airbnb (95/308 del volto, in
 * basso a destra, a filo del volto): lime pieno con la fotocamera `V2.onLime`
 * (verde scuro: il lime non tocca mai il nero), ombra `thumb`. La pillola bianca
 * «Modifica» resta per i volti grandi dei fogli (§2.7).
 * Tocco su volto o tondino = cambia la foto.
 */
export function EditableFace() {
  const { user } = useSession();
  const { choose, uploading } = useProfilePhoto();
  return (
    <PressableScale onPress={choose} accessibilityRole="button" accessibilityLabel="Cambia foto profilo" testID="profile-photo">
      <SessionFace user={user} size={HERO_FACE} />
      <View style={[s.badge, V2_SHADOW.thumb]}>
        {uploading ? <LoadingDots color={V2.onLime} size={4} /> : <Ionicons name="camera" size={Math.floor(HERO_BADGE * 0.42)} color={V2.onLime} />}
      </View>
    </PressableScale>
  );
}

const s = StyleSheet.create({
  badge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: HERO_BADGE,
    height: HERO_BADGE,
    borderRadius: HERO_BADGE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: V2.lime,
  },
});
