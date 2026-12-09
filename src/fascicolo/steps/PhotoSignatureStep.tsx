import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { ClayIconButton } from '../../components/clay';
import { useSession } from '../../context/SessionContext';
import { queryKeys } from '../../hooks/queries/queryKeys';
import { CLAY, CLAY_SHADOW } from '../../theme/clay';
import { DossierStep, DossierStepShell, useStepDirection } from './DossierStepShell';

/**
 * REG-856 — foto e firma (anteprima m09): la foto del viso nel cerchio e la
 * firma nella card, quelle salvate sul profilo. Il tocco (o il bottone
 * «rifai») apre le schermate di sempre: foto del profilo
 * (`home/fascicolo-foto`) e pad della firma (`home/fascicolo-firma`), che
 * salvano da sole. Qui non si salva niente: «Continua» aggiorna il fascicolo
 * e torna indietro. Finché manca qualcosa la CTA porta lì.
 */

const PROGRESS = 0.56;
const PHOTO_ROUTE = '/(tabs)/home/fascicolo-foto' as const;
const SIGNATURE_ROUTE = '/(tabs)/home/fascicolo-firma' as const;

/** La freccia «rifai» dell'anteprima. */
function RedoGlyph() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      <Path
        d="M4 12a8 8 0 108-8 8.6 8.6 0 00-5.7 2.3L4 8.5M4 4v4.5h4.5"
        stroke={CLAY.ink}
        strokeWidth={2.2}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Il viso disegnato (m09) finché la foto non c'è. */
function FaceDrawing() {
  return (
    <>
      <LinearGradient colors={['#F4EFE8', '#ECE4D9']} style={StyleSheet.absoluteFill} />
      <View style={s.faceBody} />
      <View style={s.faceHead} />
    </>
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
        <View style={s.faceWrap}>
          <Pressable
            onPress={openPhoto}
            style={[s.face, s.faceShadow]}
            accessibilityRole="button"
            accessibilityLabel={photo ? 'Foto del viso. Rifai la foto' : 'Fai la foto del viso'}
            testID="photo-signature-face"
          >
            <View style={s.faceClip}>
              {photo ? <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : <FaceDrawing />}
            </View>
          </Pressable>
          <ClayIconButton
            icon={photo ? <RedoGlyph /> : 'add'}
            onPress={openPhoto}
            accessibilityLabel={photo ? 'Rifai la foto' : 'Fai la foto'}
            style={s.faceButton}
            testID="photo-signature-face-redo"
          />
        </View>

        <Pressable
          onPress={openSignature}
          style={[s.pad, CLAY_SHADOW.raise]}
          accessibilityRole="button"
          accessibilityLabel={signature ? 'Firma. Rifai la firma' : 'Firma qui'}
          testID="photo-signature-pad"
        >
          {signature ? (
            <Image source={{ uri: signature }} style={s.sig} resizeMode="contain" />
          ) : (
            <Text style={s.padHint}>Firma qui</Text>
          )}
          <View style={s.base} />
          <ClayIconButton
            icon={signature ? <RedoGlyph /> : 'add'}
            onPress={openSignature}
            accessibilityLabel={signature ? 'Rifai la firma' : 'Firma'}
            style={s.padButton}
            testID="photo-signature-pad-redo"
          />
        </Pressable>
      </DossierStep>
    </DossierStepShell>
  );
}

const FACE = 132;
const s = StyleSheet.create({
  faceWrap: { width: FACE, height: FACE, alignSelf: 'center', marginTop: 4 },
  face: { width: FACE, height: FACE, borderRadius: FACE / 2, backgroundColor: '#ECE4D9' },
  faceShadow: { boxShadow: '0px 0px 0px 1px rgba(0,0,0,0.06), 0px 4px 10px -4px rgba(0,0,0,0.22)' },
  faceClip: { ...StyleSheet.absoluteFillObject, borderRadius: FACE / 2, overflow: 'hidden' },
  faceHead: { position: 'absolute', width: 58, height: 58, borderRadius: 29, left: (FACE - 58) / 2, top: 21, backgroundColor: '#E8DCCD' },
  faceBody: { position: 'absolute', width: 122, height: 122, borderRadius: 61, left: (FACE - 122) / 2, top: 52, backgroundColor: '#CBB9A3' },
  faceButton: { position: 'absolute', right: -4, bottom: -2 },
  pad: { height: 170, borderRadius: 28, backgroundColor: '#FFFFFF' },
  sig: { position: 'absolute', left: 24, right: 24, top: 18, bottom: 30 },
  padHint: { position: 'absolute', left: 28, bottom: 50, fontSize: 17, color: CLAY.ink4 },
  base: { position: 'absolute', left: 24, right: 24, bottom: 38, height: 1, backgroundColor: 'rgba(17,17,17,0.12)' },
  padButton: { position: 'absolute', top: 12, right: 12 },
});
