import React from 'react';
import { V2 } from '../theme/v2';
import { LoadingDots } from './v2/LoadingDots';
import { StyleSheet, Text, View } from 'react-native';
import { useSegments } from 'expo-router';
import Svg, { Circle, Path } from 'react-native-svg';
import { ClayPressable } from './clay';
import { SessionFace } from './ClayAccountParts';
import { useProfilePhoto } from '../profile/useProfilePhoto';
import { CLAY, CLAY_SHADOW } from '../theme/clay';
import type { UserPublic } from '../types/regloApi';

/**
 * REG-966 — il profilo si apre da due stack: la tab Profilo (`settings/`) e,
 * per chi è in attesa e non ha quella tab, lo stack della Home
 * (`home/profilo`). Le pagine figlie stanno nello stesso stack da cui si è
 * partiti.
 */
export function useProfileRoutes() {
  const segments = useSegments() as string[];
  const base = segments[1] === 'home' ? '/(tabs)/home' : '/(tabs)/settings';
  return {
    edit: `${base}/profile-edit`,
    dati: `${base}/profilo-dati`,
    documenti: `${base}/profilo-documenti`,
    viewer: `${base}/documento-visore`,
    contractText: `${base}/fascicolo-contratto-testo`,
  };
}

function CameraGlyph() {
  return (
    <Svg width={17} height={15} viewBox="0 0 24 20">
      <Path
        d="M3 5h4l2-3h6l2 3h4a1.5 1.5 0 011.5 1.5v11A1.5 1.5 0 0121 19H3a1.5 1.5 0 01-1.5-1.5v-11A1.5 1.5 0 013 5z"
        fill="#222222"
      />
      <Circle cx={12} cy={11.5} r={4} fill="#FFFFFF" />
      <Circle cx={12} cy={11.5} r={2.6} fill="#222222" />
    </Svg>
  );
}

/**
 * REG-966 — testata «chi sei» (anteprime 03–07, 14): volto grande col
 * bollino della fotocamera, nome e autoscuola, centrati. Il volto e il
 * bollino cambiano la foto; il resto si modifica dalle righe sotto.
 */
export function ProfileHero({ user, school }: { user: UserPublic | null; school: string | null }) {
  const { choose, uploading } = useProfilePhoto();
  const name = user?.name?.trim() || user?.email?.split('@')[0] || 'Il tuo profilo';
  return (
    <View style={s.hero} testID="profile-hero">
      <ClayPressable
        kind="small"
        onPress={choose}
        accessibilityRole="button"
        accessibilityLabel="Cambia foto profilo"
        testID="profile-photo"
      >
        <SessionFace user={user} size={104} />
        <View style={[s.cam, CLAY_SHADOW.raiseSm]}>
          {uploading ? <LoadingDots color={'#222222'} size={4} /> : <CameraGlyph />}
        </View>
      </ClayPressable>
      <Text style={s.name} numberOfLines={2}>
        {name}
      </Text>
      {school ? (
        <Text style={s.school} numberOfLines={1}>
          {school}
        </Text>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  hero: { alignItems: 'center', marginTop: 22, marginBottom: 8 },
  cam: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {
    fontSize: 24,
    fontWeight: '600',
    letterSpacing: -0.4,
    color: V2.ink,
    textAlign: 'center',
    marginTop: 14,
  },
  school: { fontSize: 15, color: '#6A6A6A', textAlign: 'center', marginTop: 4 },
});
