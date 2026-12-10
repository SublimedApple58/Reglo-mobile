import React, { useRef } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import Svg, { Path } from 'react-native-svg';
import { ClayIconButton } from '../../components/clay';
import { useSession } from '../../context/SessionContext';
import { queryKeys } from '../../hooks/queries/queryKeys';
import { CLAY, CLAY_SHADOW } from '../../theme/clay';
import { useDossierExit, useDossierFlow } from '../dossierFlow';
import { DossierStep, DossierStepShell, useStepDirection } from './DossierStepShell';

/**
 * Flusso unico (10/12/2026) — «La tua firma»: la card della firma di m09
 * (REG-856), da sola nella sua schermata. Il tocco apre il pad di sempre, che
 * salva da solo; «Continua» va al passo dopo.
 */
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

export function SignatureStep() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, activeCompanyId } = useSession();
  const direction = useStepDirection();
  const exit = useDossierExit();
  const signature = user?.signatureUrl ?? null;
  // «Da sistemare»: la firma c'è già, ma la segreteria la vuole nuova. Si va
  // avanti solo dopo averla rifatta (l'indirizzo firmato cambia a ogni lettura:
  // conta il file, cioè la parte prima del «?»).
  const redo = Boolean(useDossierFlow()?.notice);
  const file = (url: string | null) => url?.split('?')[0] ?? null;
  const before = useRef(file(signature));
  const ready = Boolean(signature) && !(redo && file(signature) === before.current);

  const openPad = () => router.push(exit.sheet('firma'));
  const next = async () => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.studentDossier(activeCompanyId) });
    exit.done();
  };

  return (
    <DossierStepShell
      stepKey="signature"
      direction={direction}
      progress={0.6}
      onBack={exit.leave}
      onClose={exit.close}
      cta={
        ready
          ? { title: 'Continua', onPress: next, testID: 'signature-cta' }
          : { title: signature ? 'Rifai la firma' : 'Firma', onPress: openPad, testID: 'signature-cta' }
      }
    >
      <DossierStep title="La tua firma" subtitle="Col dito, come la faresti sulla carta. Va sulla patente." testID="signature-step">
        <Pressable
          onPress={openPad}
          style={[s.pad, CLAY_SHADOW.raise]}
          accessibilityRole="button"
          accessibilityLabel={signature ? 'Firma. Rifai la firma' : 'Firma qui'}
          testID="signature-pad"
        >
          {signature ? <Image source={{ uri: signature }} style={s.sig} resizeMode="contain" /> : <Text style={s.padHint}>Firma qui</Text>}
          <View style={s.base} />
          <ClayIconButton
            icon={signature ? <RedoGlyph /> : 'add'}
            onPress={openPad}
            accessibilityLabel={signature ? 'Rifai la firma' : 'Firma'}
            style={s.padButton}
            testID="signature-pad-redo"
          />
        </Pressable>
      </DossierStep>
    </DossierStepShell>
  );
}

const s = StyleSheet.create({
  pad: { height: 190, borderRadius: 28, backgroundColor: '#FFFFFF' },
  sig: { position: 'absolute', left: 24, right: 24, top: 22, bottom: 34 },
  padHint: { position: 'absolute', left: 28, bottom: 56, fontSize: 17, color: CLAY.ink4 },
  base: { position: 'absolute', left: 24, right: 24, bottom: 44, height: 1, backgroundColor: 'rgba(17,17,17,0.12)' },
  padButton: { position: 'absolute', top: 12, right: 12 },
});
