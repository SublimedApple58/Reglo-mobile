import React, { useMemo } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useRouter, useSegments } from 'expo-router';
import { ClayList, ClayListRow, ClayPressable, Icon3D } from './clay';
import { SessionFace } from './ClayAccountParts';
import { DossierHomeEntry } from './fascicolo/DossierHomeEntry';
import { useEnabledDossier } from '../hooks/queries/useMyDossier';
import { dossierFixes, extraRedos } from '../fascicolo/redo';
import { CLAY } from '../theme/clay';
import { VITA_ART } from '../theme/vitaArt';
import type { UserPublic } from '../types/regloApi';

/**
 * REG-966 fase 3 — il profilo si apre da due stack: la tab Profilo
 * (`settings/`) e, per chi è in attesa e non ha quella tab, lo stack della
 * Home (`home/profilo`). Le pagine figlie (Modifica profilo, Firma) stanno
 * nello stesso stack da cui si è partiti.
 */
export function useProfileRoutes() {
  const segments = useSegments() as string[];
  const inHome = segments[1] === 'home';
  return inHome
    ? { edit: '/(tabs)/home/profile-edit', signature: '/(tabs)/home/fascicolo-firma' }
    : { edit: '/(tabs)/settings/profile-edit', signature: '/(tabs)/settings/signature' };
}

/**
 * REG-966 — profilo allievo. Testata «chi sei»: volto grande, nome e
 * autoscuola, centrati come l'account di iOS. Il tocco apre «Modifica
 * profilo» (foto, nome, telefono, firma).
 */
export function ProfileHero({
  user,
  school,
  onPress,
}: {
  user: UserPublic | null;
  school: string | null;
  onPress: () => void;
}) {
  const name = user?.name?.trim() || user?.email?.split('@')[0] || 'Il tuo profilo';
  return (
    <ClayPressable
      onPress={onPress}
      style={s.hero}
      accessibilityRole="button"
      accessibilityLabel={`${name}, modifica profilo`}
      testID="profile-hero"
    >
      <SessionFace user={user} size={104} />
      <Text style={s.name} numberOfLines={2}>{name}</Text>
      {school ? <Text style={s.school} numberOfLines={1}>{school}</Text> : null}
    </ClayPressable>
  );
}

const approvedLine = (approvedAt: string | null | undefined) => {
  if (!approvedAt) return 'Approvato';
  const d = new Date(approvedAt);
  if (Number.isNaN(d.getTime())) return 'Approvato';
  return `Approvato il ${d.toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })}`;
};

/**
 * Il fascicolo nel profilo, secondo lo stato. Da sistemare o ancora da
 * completare = la card della home (l'unica protagonista della pagina);
 * approvato = una riga calma che apre il fascicolo. Modulo spento = niente.
 */
export function ProfileDossier() {
  const router = useRouter();
  const { dossier } = useEnabledDossier();
  const fixes = useMemo(
    () => (dossier ? dossierFixes(dossier.items, extraRedos(dossier.extraDocuments)) : []),
    [dossier],
  );
  if (!dossier) return null;
  const approved = fixes.length === 0 && dossier.complete && dossier.gate !== 'pending_review';
  if (!approved) return <DossierHomeEntry dossier={dossier} />;
  return (
    <ClayList>
      <ClayListRow
        leading={<Icon3D source={VITA_ART.cartellina} size={40} />}
        title="Il tuo fascicolo"
        subtitle={approvedLine(dossier.approvedAt)}
        onPress={() => router.push('/(tabs)/home/fascicolo')}
        testID="profile-dossier"
      />
    </ClayList>
  );
}

const s = StyleSheet.create({
  hero: { alignItems: 'center', paddingTop: 8, paddingBottom: 4 },
  name: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '600',
    letterSpacing: -0.5,
    color: CLAY.ink,
    textAlign: 'center',
    marginTop: 16,
  },
  school: { fontSize: 16, lineHeight: 21, color: CLAY.ink3, textAlign: 'center', marginTop: 4 },
});
