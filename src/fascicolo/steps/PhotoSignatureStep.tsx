import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { Face, LineIcon, type LineIconName } from '../../components/v2';
import { useSession } from '../../context/SessionContext';
import { queryKeys } from '../../hooks/queries/queryKeys';
import { V2, V2_TYPE, ab } from '../../theme/v2';
import { DossierStep, DossierStepShell, useStepDirection } from './DossierStepShell';

/**
 * REG-856 — foto e firma (anteprima 009/fascicolo 07): due righe tipo
 * Profilo, «La tua foto» e «La tua firma». Il tocco apre il passo della foto a
 * tutto schermo (`home/fascicolo-foto` = `PhotoStep`; il foglio «Modifica
 * profilo» di prima è tolto, Tiziano 15/12) e il pad della firma
 * (`home/fascicolo-firma`), che salvano da soli. Qui non si salva niente: «Continua» aggiorna il fascicolo
 * e torna indietro. Finché manca qualcosa la CTA porta lì.
 */

const PROGRESS = 0.56;
const PHOTO_ROUTE = '/(tabs)/home/fascicolo-foto' as const;
const SIGNATURE_ROUTE = '/(tabs)/home/fascicolo-firma' as const;

/**
 * Una riga tipo Profilo (misure di `ListRow`): icona a linea 24, voce 16 nera,
 * riga grigia, chevron. Fatta = la miniatura (volto 48 o firma) al posto
 * dell'icona (anteprima 009/fascicolo 07).
 */
function StepItemRow({
  icon,
  thumb,
  label,
  subtitle,
  onPress,
  testID,
}: {
  icon: LineIconName;
  thumb?: React.ReactNode;
  label: string;
  subtitle: string;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [s.row, pressed && s.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${subtitle}`}
      testID={testID}
    >
      {thumb ? <View style={s.thumb}>{thumb}</View> : <View style={s.icon}><LineIcon name={icon} color={V2.ink} /></View>}
      <View style={s.texts}>
        <Text style={s.label} numberOfLines={1}>{label}</Text>
        <Text style={s.sub} numberOfLines={1}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={V2.ink2} />
    </Pressable>
  );
}

export function PhotoSignatureStep() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, activeCompanyId } = useSession();
  const direction = useStepDirection();
  const photo = user?.photoUrl ?? null;
  const signature = user?.signatureUrl ?? null;

  const openPhoto = () => router.push(PHOTO_ROUTE);
  const openSignature = () => router.push(SIGNATURE_ROUTE);

  const cta = !photo
    ? { title: 'Fai la foto', onPress: openPhoto }
    : !signature
      ? { title: 'Firma', onPress: openSignature }
      : {
          title: 'Continua',
          onPress: async () => {
            await queryClient.invalidateQueries({ queryKey: queryKeys.studentDossier(activeCompanyId) });
            router.back();
          },
        };

  return (
    <DossierStepShell
      stepKey="photo-signature"
      direction={direction}
      progress={PROGRESS}
      onBack={() => router.back()}
      onClose={() => router.back()}
      cta={{ ...cta, testID: 'photo-signature-cta' }}
    >
      <DossierStep title="Foto e firma" subtitle="Vanno sulla domanda della patente." testID="photo-signature-step">
        <View>
          <StepItemRow
            icon="camera"
            thumb={photo ? <Face userId={user?.id} name={user?.name ?? ''} size={THUMB} /> : null}
            label="La tua foto"
            subtitle="Viso dritto, sfondo chiaro"
            onPress={openPhoto}
            testID="photo-signature-face"
          />
          <View style={s.line} />
          <StepItemRow
            icon="pencil"
            thumb={signature ? <Image source={{ uri: signature }} style={s.sig} resizeMode="contain" /> : null}
            label="La tua firma"
            subtitle="Finirà sulla tua patente"
            onPress={openSignature}
            testID="photo-signature-pad"
          />
        </View>
      </DossierStep>
    </DossierStepShell>
  );
}

const THUMB = 48;
const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: ab(72), paddingVertical: ab(12), gap: ab(16) },
  pressed: { opacity: 0.55 },
  icon: { width: 24 },
  thumb: { width: THUMB, height: THUMB, alignItems: 'center', justifyContent: 'center' },
  sig: { width: THUMB, height: THUMB },
  texts: { flex: 1, minWidth: 0 },
  label: { ...V2_TYPE.body },
  sub: { ...V2_TYPE.meta, marginTop: 2 },
  line: { height: StyleSheet.hairlineWidth * 2, backgroundColor: V2.line },
});
