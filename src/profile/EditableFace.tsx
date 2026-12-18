import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FadeImage } from '../components/FadeImage';
import { FaceInitial } from '../components/v2/Face';
import { LoadingDots } from '../components/v2/LoadingDots';
import { PressableScale } from '../components/v2';
import { HERO_BADGE, HERO_FACE } from '../components/v2/ProfileHeroCard';
import { useSession } from '../context/SessionContext';
import { useProfilePhoto } from './useProfilePhoto';
import type { UserPublic } from '../types/regloApi';
import { V2, V2_SHADOW } from '../theme/v2';

/**
 * Il volto della sessione, piatto (§2.7): la foto caricata, o il tondo senza
 * foto di tutta l'app (`FaceInitial`: una iniziale su tinta tenue della
 * persona, piano 020 fase 6). Niente ombra. Se l'indirizzo firmato della foto è
 * scaduto, rilegge il profilo una volta.
 */
function MyFace({ user, size }: { user: UserPublic | null; size: number }) {
  const { refreshMe } = useSession();
  const url = user?.photoUrl ?? null;
  const [failed, setFailed] = useState<string | null>(null);
  const retried = useRef(false);
  useEffect(() => {
    if (!failed || retried.current) return;
    retried.current = true;
    void refreshMe().catch(() => undefined);
  }, [failed, refreshMe]);
  const name = user?.name?.trim() || user?.email?.split('@')[0] || 'Account';
  // Senza foto il tondo di tutta l'app, con la tinta del SUO id (piano 020 fase 6).
  if (!url || failed === url) return <FaceInitial seed={user?.id} name={name} size={size} />;
  const round = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View style={[round, s.photo]}>
      <FadeImage source={{ uri: url }} style={round} onError={() => setFailed(url)} />
    </View>
  );
}

/**
 * Il volto della card col tondino che cambia la foto, nello stesso punto e
 * nella stessa proporzione del distintivo di Airbnb (95/308 del volto, in
 * basso a destra, a filo del volto): lime pieno con la fotocamera `V2.onBrand`
 * (verde scuro: il lime non tocca mai il nero), ombra `thumb`. La pillola bianca
 * «Modifica» resta per i volti grandi dei fogli (§2.7).
 * Tocco su volto o tondino = cambia la foto.
 */
export function EditableFace() {
  const { user } = useSession();
  const { choose, uploading } = useProfilePhoto();
  return (
    <PressableScale onPress={choose} accessibilityRole="button" accessibilityLabel="Cambia foto profilo" testID="profile-photo">
      <MyFace user={user} size={HERO_FACE} />
      <View style={[s.badge, V2_SHADOW.thumb]}>
        {uploading ? <LoadingDots color={V2.onBrand} size={4} /> : <Ionicons name="camera" size={Math.floor(HERO_BADGE * 0.42)} color={V2.onBrand} />}
      </View>
    </PressableScale>
  );
}

const s = StyleSheet.create({
  photo: { overflow: 'hidden', backgroundColor: V2.fill },
  badge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: HERO_BADGE,
    height: HERO_BADGE,
    borderRadius: HERO_BADGE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: V2.brand,
  },
});
