import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion, ZoomIn, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { BackArrow, Bone, Button, CloseX, Face, SkeletonPulse } from '../components/v2';
import { regloApi } from '../services/regloApi';
import { RegloApiError } from '../services/apiClient';
import type { InstructorLinkPerson } from '../types/regloApi';
import { requireOptionalNativeModule } from 'expo-modules-core';
import { V2, V2_GUTTER, V2_TYPE, ab } from '../theme/v2';
import { V2_FONT } from '../theme/fonts';

/**
 * REG-451 — l'allievo si associa al suo istruttore dal QR della card (o col
 * codice a mano). Schermate 1:1 dal prototipo `QR Istruttore.html`: Conferma,
 * Successo, Già associato, Mantieni, Errore, Codice a mano.
 *
 * Scanner: vive in `InstructorQrScanner` (expo-camera, binari ≥ 2.3.0). Sui
 * binari senza il modulo nativo (2.2.0) si parte dal codice a mano e il QR si
 * legge con la fotocamera del telefono (pagina web /i/<codice> → deep link
 * `associa-istruttore?code=` → questa schermata).
 *
 * v2 (piano 004 fase 2): ogni stato è un «momento a tutta pagina» (§3.4): UN
 * protagonista al centro (il volto dell'istruttore, o un'icona 3D), titolo
 * 25/600, una o due righe grigie, poi la CTA nera e il secondario grigio.
 * Comandi in alto = tondo grigio (X o indietro). Niente pillole («ATTIVO», il
 * codice nel riquadro), niente titoli in maiuscolo, niente cerchi colorati,
 * niente rimbalzi: entrata 0,92 → 1 senza overshoot.
 */

/** true se il binario contiene expo-camera (non richiederlo altrimenti: crash). */
function hasCameraModule(): boolean {
  try {
    return !!requireOptionalNativeModule('ExpoCamera');
  } catch {
    return false;
  }
}

type Step =
  | { kind: 'loading' }
  | { kind: 'scanner' }
  | { kind: 'manuale' }
  | { kind: 'conferma'; code: string; instructor: InstructorLinkPerson; companyName: string; current: InstructorLinkPerson | null }
  | { kind: 'gia'; code: string; instructor: InstructorLinkPerson; companyName: string; current: InstructorLinkPerson }
  | { kind: 'successo'; instructor: InstructorLinkPerson; companyName: string }
  | { kind: 'mantieni'; current: InstructorLinkPerson; companyName: string }
  | { kind: 'errore'; code: string | null; title?: string; message?: string };

/** Entrata del protagonista: scala e dissolvenza, senza rimbalzo. */
const pop = ZoomIn.duration(280).withInitialValues({ transform: [{ scale: 0.92 }] }).reduceMotion(ReduceMotion.Never);
const fade = FadeIn.duration(240).reduceMotion(ReduceMotion.Never);

const ART = {
  scambio: require('../../assets/icons3d-ai/scambio.png'),
  festa: require('../../assets/icons3d-ai/festa.png'),
  barriera: require('../../assets/icons3d-ai/barriera.png'),
};

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

/** Riga di una persona (volto, nome, autoscuola): niente card né pillole. */
function PersonRow({ person, companyName }: { person: InstructorLinkPerson; companyName: string }) {
  return (
    <View style={s.personRow}>
      <Face userId={null} name={person.name} size={ab(48)} />
      <View style={s.personTexts}>
        <Text style={s.personName} numberOfLines={1}>{person.name}</Text>
        <Text style={s.personSchool} numberOfLines={1}>{companyName}</Text>
      </View>
    </View>
  );
}

/** Il protagonista del momento: volto grande o icona 3D. */
function Hero({ children }: { children: React.ReactNode }) {
  return (
    <Animated.View entering={pop} style={s.hero}>
      {children}
    </Animated.View>
  );
}

function Caret() {
  const o = useSharedValue(1);
  useEffect(() => {
    o.value = withRepeat(withSequence(withTiming(1, { duration: 450 }), withTiming(0, { duration: 450 })), -1);
  }, [o]);
  const style = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[s.caret, style]} />;
}

/** Il comando in alto a sinistra: X (chiude) o indietro. */
function TopBar({ icon, onPress, label }: { icon: 'close' | 'chevron-back'; onPress: () => void; label: string }) {
  return (
    <View style={s.topBar}>
      {icon === 'close' ? (
        <CloseX onPress={onPress} label={label} testID="sheet-close" />
      ) : (
        <BackArrow onPress={onPress} label={label} testID="page-back" />
      )}
    </View>
  );
}

export function InstructorLinkScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ code?: string }>();
  const initialCode = typeof params.code === 'string' && params.code.trim() ? params.code.trim() : null;

  const cameraAvailable = useRef(hasCameraModule()).current;
  const [step, setStep] = useState<Step>(() => {
    // Solo sviluppo (escluso dalle build release): `?code=__dev_successo|__dev_mantieni`
    // apre lo stato finale senza backend, per verificare la navigazione con Maestro.
    if (__DEV__ && initialCode?.startsWith('__dev_')) {
      const demo = { id: 'dev', name: 'Giulia Moretti', initials: 'GM' };
      if (initialCode === '__dev_mantieni') return { kind: 'mantieni', current: demo, companyName: 'Autoscuola Demo' };
      return { kind: 'successo', instructor: demo, companyName: 'Autoscuola Demo' };
    }
    return initialCode ? { kind: 'loading' } : cameraAvailable ? { kind: 'scanner' } : { kind: 'manuale' };
  });
  const [manualCode, setManualCode] = useState('');
  const [busy, setBusy] = useState(false);
  // Aperto da Profilo (non da deep link): "Annulla" torna allo scanner/codice.
  const inFlow = useRef(!initialCode);
  const inputRef = useRef<TextInput>(null);

  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/home');
  }, [router]);

  // "Vai alle guide": la schermata è una modale nello stack Impostazioni —
  // `router.replace` verso la home cambiava la route SOTTO la modale, che
  // restava aperta (bug TestFlight 2.3.0). Prima si chiude la modale, poi si va.
  const goHome = useCallback(() => {
    if (router.canDismiss()) router.dismissAll();
    router.navigate('/(tabs)/home');
  }, [router]);

  const toScanner = useCallback(() => {
    inFlow.current = true;
    setStep({ kind: 'scanner' });
  }, []);

  const toManual = useCallback(() => {
    inFlow.current = true;
    setManualCode('');
    setStep({ kind: 'manuale' });
  }, []);

  const errorCopy = (err: unknown): { title: string; message: string } => {
    if (err instanceof RegloApiError && err.status === 403) {
      return { title: 'Solo per gli allievi', message: 'Solo gli allievi possono associarsi a un istruttore.' };
    }
    return { title: 'Codice non verificato', message: 'Non riesco a verificare il codice. Controlla la connessione e riprova.' };
  };

  const verify = useCallback(async (code: string) => {
    setBusy(true);
    try {
      const preview = await regloApi.getInstructorLinkPreview(code);
      if (preview.status === 'invalid') {
        setStep({ kind: 'errore', code: preview.code ?? code.toUpperCase() });
        return;
      }
      setStep({
        kind: 'conferma',
        code: preview.code,
        instructor: preview.instructor,
        companyName: preview.companyName,
        current: preview.currentInstructor,
      });
    } catch (err) {
      setStep({ kind: 'errore', code: code.toUpperCase().slice(0, 12), ...errorCopy(err) });
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (__DEV__ && initialCode?.startsWith('__dev_')) return;
    if (initialCode) void verify(initialCode);
  }, [initialCode, verify]);

  const link = useCallback(async (code: string) => {
    setBusy(true);
    try {
      const res = await regloApi.linkInstructor(code);
      if (res.status !== 'linked') {
        setStep({ kind: 'errore', code });
        return;
      }
      await queryClient.invalidateQueries();
      setStep({ kind: 'successo', instructor: res.instructor, companyName: res.companyName });
    } catch (err) {
      setStep({ kind: 'errore', code, ...errorCopy(err) });
    } finally {
      setBusy(false);
    }
  }, [queryClient]);

  const padTop = insets.top + ab(4);
  const padBottom = Math.max(ab(24), insets.bottom + 8);
  const shell = [s.shell, { paddingTop: padTop, paddingBottom: padBottom }];

  if (step.kind === 'loading') {
    // Mai rotelle: lo scheletro del momento «Conferma».
    return (
      <View style={shell}>
        <StatusBar style="dark" />
        <TopBar icon="close" onPress={close} label="Chiudi" />
        <SkeletonPulse>
          <View style={s.center}>
            <Bone w={ab(96)} h={ab(96)} r={ab(48)} />
            <Bone w={120} h={12} r={6} style={s.boneGap} />
            <Bone w={200} h={24} r={8} style={s.boneGap} />
            <Bone w={260} h={14} r={7} style={s.boneGap} />
          </View>
        </SkeletonPulse>
      </View>
    );
  }

  if (step.kind === 'scanner') {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { InstructorQrScanner } = require('../components/InstructorQrScanner') as typeof import('../components/InstructorQrScanner');
    return (
      <InstructorQrScanner
        paddingTop={padTop}
        paddingBottom={padBottom}
        onClose={close}
        onManual={toManual}
        onScanned={(data) => {
          setStep({ kind: 'loading' });
          void verify(data);
        }}
      />
    );
  }

  if (step.kind === 'manuale') {
    const chars = manualCode.split('');
    const ready = manualCode.length === 6;
    return (
      <KeyboardAvoidingView style={s.flexWhite} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <StatusBar style="dark" />
        <View style={shell}>
          <TopBar icon={cameraAvailable ? 'chevron-back' : 'close'} onPress={cameraAvailable ? toScanner : close} label={cameraAvailable ? 'Indietro' : 'Chiudi'} />
          <Text style={s.titleLeft} accessibilityRole="header">Inserisci il codice</Text>
          <Text style={s.bodyLeft}>Lo trovi stampato sotto il QR della card del tuo istruttore: 6 caratteri, maiuscole e numeri.</Text>
          <Pressable style={s.boxes} onPress={() => inputRef.current?.focus()} testID="instructor-link-code-boxes">
            {Array.from({ length: 6 }).map((_, i) => {
              const ch = chars[i];
              const active = !ch && i === chars.length;
              return (
                <View key={i} style={[s.box, ch ? s.boxFilled : active ? s.boxActive : null]}>
                  {ch ? <Text style={s.boxText}>{ch}</Text> : active ? <Caret /> : null}
                </View>
              );
            })}
          </Pressable>
          <TextInput
            ref={inputRef}
            testID="instructor-link-code-input"
            value={manualCode}
            onChangeText={(t) => setManualCode(t.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6))}
            autoFocus
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            maxLength={6}
            returnKeyType="done"
            onSubmitEditing={() => ready && void verify(manualCode)}
            style={s.hiddenInput}
          />
          <View style={s.flex} />
          <View style={s.buttons}>
            <Button
              label="Continua"
              disabled={!ready}
              busy={busy}
              onPress={() => {
                Keyboard.dismiss();
                void verify(manualCode);
              }}
              testID="instructor-link-continue"
            />
            {cameraAvailable ? <Button label="Scansiona il QR" variant="secondary" onPress={toScanner} disabled={busy} /> : null}
          </View>
        </View>
      </KeyboardAvoidingView>
    );
  }

  if (step.kind === 'conferma') {
    const onConfirm = () => {
      if (step.current) {
        setStep({ kind: 'gia', code: step.code, instructor: step.instructor, companyName: step.companyName, current: step.current });
      } else {
        void link(step.code);
      }
    };
    const onCancel = () => (inFlow.current ? (cameraAvailable ? toScanner() : toManual()) : close());
    return (
      <View style={shell}>
        <StatusBar style="dark" />
        <TopBar icon="close" onPress={onCancel} label="Annulla" />
        <View style={s.center}>
          <Hero>
            <Face userId={null} name={step.instructor.name} size={ab(96)} />
          </Hero>
          <Animated.View entering={fade} style={s.texts}>
            <Text style={s.school}>{step.companyName}</Text>
            <Text style={s.title} accessibilityRole="header">{step.instructor.name}</Text>
            <Text style={s.body}>Vuoi che sia il tuo istruttore di riferimento? Vedrà le tue guide e potrà prenotarle per te.</Text>
            <Text style={s.code}>Codice {step.code}</Text>
          </Animated.View>
        </View>
        <View style={s.buttons}>
          <Button label="Conferma associazione" onPress={onConfirm} busy={busy} testID="instructor-link-confirm" />
          <Button label="Non è il mio istruttore" variant="secondary" onPress={onCancel} disabled={busy} />
        </View>
      </View>
    );
  }

  if (step.kind === 'gia') {
    const currentFirst = firstName(step.current.name);
    return (
      <View style={shell}>
        <StatusBar style="dark" />
        <TopBar icon="close" onPress={close} label="Chiudi" />
        <View style={s.center}>
          <Hero>
            <Image source={ART.scambio} style={s.art} contentFit="contain" />
          </Hero>
          <Animated.View entering={fade} style={s.texts}>
            <Text style={s.title} accessibilityRole="header">Hai già un istruttore</Text>
            <Text style={s.body}>
              Sei associato a <Text style={s.bodyInk}>{step.current.name}</Text>. Vuoi passare a{' '}
              <Text style={s.bodyInk}>{step.instructor.name}</Text>? Le guide già prenotate restano valide.
            </Text>
            <View style={s.swapRow}>
              <View style={s.swapPerson}>
                <Face userId={null} name={step.current.name} size={ab(48)} />
                <Text style={s.swapName} numberOfLines={1}>{currentFirst}</Text>
              </View>
              <Ionicons name="arrow-forward" size={20} color={V2.ink2} style={s.swapArrow} />
              <View style={s.swapPerson}>
                <Face userId={null} name={step.instructor.name} size={ab(48)} />
                <Text style={s.swapName} numberOfLines={1}>{firstName(step.instructor.name)}</Text>
              </View>
            </View>
          </Animated.View>
        </View>
        <View style={s.buttons}>
          <Button label="Cambia istruttore" onPress={() => void link(step.code)} busy={busy} testID="instructor-link-switch" />
          <Button
            label={`Mantieni ${currentFirst}`}
            variant="secondary"
            disabled={busy}
            onPress={() => setStep({ kind: 'mantieni', current: step.current, companyName: step.companyName })}
          />
        </View>
      </View>
    );
  }

  if (step.kind === 'successo') {
    return (
      <View style={shell}>
        <StatusBar style="dark" />
        <TopBar icon="close" onPress={close} label="Chiudi" />
        <View style={s.center}>
          <Hero>
            <Image source={ART.festa} style={s.art} contentFit="contain" />
          </Hero>
          <Animated.View entering={fade} style={s.texts}>
            <Text style={s.title} accessibilityRole="header">{`Sei associato a\n${step.instructor.name}`}</Text>
            <Text style={s.body}>Da ora le tue guide sono seguite da questo istruttore. Lo trovi nel tuo profilo.</Text>
            <PersonRow person={step.instructor} companyName={step.companyName} />
          </Animated.View>
        </View>
        <Button label="Vai alle guide" onPress={goHome} testID="instructor-link-done" />
      </View>
    );
  }

  if (step.kind === 'mantieni') {
    const currentFirst = firstName(step.current.name);
    return (
      <View style={shell}>
        <StatusBar style="dark" />
        <TopBar icon="close" onPress={close} label="Chiudi" />
        <View style={s.center}>
          <Hero>
            <Face userId={null} name={step.current.name} size={ab(96)} />
          </Hero>
          <Animated.View entering={fade} style={s.texts}>
            <Text style={s.title} accessibilityRole="header">{`Resti con\n${step.current.name}`}</Text>
            <Text style={s.body}>
              Nessuna modifica: il tuo istruttore di riferimento è ancora {currentFirst}. Potrai cambiare in qualsiasi momento dal profilo.
            </Text>
            <Text style={s.code}>{step.companyName}</Text>
          </Animated.View>
        </View>
        <Button label="Torna al profilo" onPress={close} testID="instructor-link-back" />
      </View>
    );
  }

  // errore
  return (
    <View style={shell}>
      <StatusBar style="dark" />
      <TopBar icon="close" onPress={close} label="Chiudi" />
      <View style={s.center}>
        <Hero>
          <Image source={ART.barriera} style={s.art} contentFit="contain" />
        </Hero>
        <Animated.View entering={fade} style={s.texts}>
          <Text style={s.title} accessibilityRole="header">{step.title ?? 'Codice non valido'}</Text>
          <Text style={s.body}>
            {step.message ?? 'Questo QR non appartiene alla tua autoscuola o è stato disattivato. Chiedi in segreteria una card aggiornata.'}
          </Text>
          {step.code ? <Text style={s.code}>Codice letto: {step.code}</Text> : null}
        </Animated.View>
      </View>
      <View style={s.buttons}>
        {cameraAvailable ? (
          <>
            <Button label="Scansiona di nuovo" onPress={toScanner} />
            <Button label="Inserisci il codice a mano" variant="secondary" onPress={toManual} />
          </>
        ) : (
          <>
            <Button label="Inserisci il codice a mano" onPress={toManual} />
            <Button label="Chiudi" variant="secondary" onPress={close} />
          </>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  flexWhite: { flex: 1, backgroundColor: V2.bg },
  shell: { flex: 1, backgroundColor: V2.bg, paddingHorizontal: V2_GUTTER },
  topBar: { flexDirection: 'row', marginLeft: -ab(8), marginBottom: ab(8) },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  hero: { marginBottom: ab(24), alignItems: 'center', justifyContent: 'center' },
  art: { width: ab(132), height: ab(132) },
  texts: { alignItems: 'center', alignSelf: 'stretch' },
  school: { ...V2_TYPE.meta, marginBottom: ab(6) },
  title: { ...V2_TYPE.title, textAlign: 'center' },
  body: { ...V2_TYPE.callout, textAlign: 'center', marginTop: ab(12), maxWidth: 300 },
  bodyInk: { color: V2.ink },
  code: { ...V2_TYPE.meta, marginTop: ab(16), letterSpacing: 0.5 },
  titleLeft: { ...V2_TYPE.title, marginTop: ab(16) },
  bodyLeft: { ...V2_TYPE.callout, marginTop: ab(8) },
  buttons: { gap: ab(10) },
  boneGap: { marginTop: ab(14) },
  personRow: { flexDirection: 'row', alignItems: 'center', gap: ab(12), marginTop: ab(28), alignSelf: 'stretch', paddingVertical: ab(12), borderTopWidth: StyleSheet.hairlineWidth * 2, borderBottomWidth: StyleSheet.hairlineWidth * 2, borderColor: V2.line },
  personTexts: { flex: 1, minWidth: 0 },
  personName: { ...V2_TYPE.body },
  personSchool: { ...V2_TYPE.meta },
  swapRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', gap: ab(20), marginTop: ab(28) },
  swapPerson: { alignItems: 'center', gap: ab(8), width: ab(96) },
  swapArrow: { marginTop: ab(14) },
  swapName: { ...V2_TYPE.meta, color: V2.ink },
  boxes: { flexDirection: 'row', gap: ab(8), marginTop: ab(28) },
  box: { flex: 1, height: ab(56), borderRadius: 12, borderWidth: 1, borderColor: V2.lineStrong, alignItems: 'center', justifyContent: 'center', backgroundColor: V2.bg },
  boxFilled: { borderColor: V2.ink2 },
  boxActive: { borderColor: V2.ink, borderWidth: 2 },
  boxText: { fontFamily: V2_FONT.semibold, fontSize: 22, color: V2.ink },
  caret: { width: 2, height: 24, backgroundColor: V2.ink, borderRadius: 1 },
  hiddenInput: { position: 'absolute', opacity: 0, width: 1, height: 1, left: -100 },
});
