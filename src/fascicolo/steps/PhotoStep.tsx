import React, { useRef, useState } from 'react';
import { Alert, Image, Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { StatusBar } from 'expo-status-bar';
import { useQueryClient } from '@tanstack/react-query';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { CloseX } from '../../components/v2';
import { useSession } from '../../context/SessionContext';
import { queryKeys } from '../../hooks/queries/queryKeys';
import { regloApi } from '../../services/regloApi';
import { invalidateUserPhoto } from '../../services/userPhotos';
import { V2_FONT } from '../../theme/fonts';
import { V2 } from '../../theme/v2';
import * as Haptics from '../../utils/haptics';
import { imageFileFor } from '../../utils/imageFile';
import { LIBRARY_JPEG } from '../../utils/imagePickerOptions';
import { useDossierExit } from '../dossierFlow';
import { DossierStep, DossierStepShell, useStepDirection, RedoReason } from './DossierStepShell';

/**
 * Flusso unico (10/12/2026) — «La tua foto». La foto del profilo È la
 * fototessera (il server ne ritaglia la variante 33 × 40 mm per il Portale):
 * se ne chiede una sola, in un passo suo, con la sagoma del viso e tre regole
 * in chiaro. Se è adatta lo decide la segreteria dalla web app (rotta
 * REG-865): nell'app la voce resta «In verifica», e torna qui se la
 * segreteria chiede di rifarla («Da sistemare», col motivo in cima). Niente AI, niente controlli sul telefono.
 */

type Phase = 'intro' | 'review';
type Picked = { uri: string; name: string; type: string };

/** Il rapporto della fototessera: 33 × 40 mm. */
const RATIO = 33 / 40;
const FRAME_W = 168;
const FRAME_H = Math.round(FRAME_W / RATIO);

/**
 * Piano 008, tavola 7: al posto della sagoma e delle tre regole, tre esempi
 * grandi affiancati. Il viso è quello disegnato (mai la foto di una persona
 * vera presa altrove): giusto, in ombra, storto.
 */
const EXAMPLES = [
  { key: 'ok', label: 'Così', good: true },
  { key: 'shadow', label: 'Senza ombre', good: false },
  { key: 'tilt', label: 'Dritta', good: false },
] as const;
const EX_H = 120;

const FADE = FadeIn.duration(220).reduceMotion(ReduceMotion.Never);

const errorText = (e: unknown) =>
  e instanceof Error && e.message ? e.message : 'Non siamo riusciti a caricare la foto. Riprova.';

function ExampleFace({ kind }: { kind: (typeof EXAMPLES)[number]['key'] }) {
  return (
    <View style={s.exClip}>
      <View style={[StyleSheet.absoluteFill, kind === 'tilt' && s.exTilt]}>
        <View style={s.exBody} />
        <View style={s.exHead} />
      </View>
      {kind === 'shadow' ? <View style={s.exShade} /> : null}
    </View>
  );
}

export function PhotoStep() {
  const queryClient = useQueryClient();
  const { user, activeCompanyId, refreshMe } = useSession();
  const direction = useStepDirection();
  const exit = useDossierExit();
  const [permission, requestPermission] = useCameraPermissions();

  const [phase, setPhase] = useState<Phase>('intro');
  const [picked, setPicked] = useState<Picked | null>(null);
  const [camera, setCamera] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const go = (to: Phase) => {
    direction.value = to === 'review' ? 1 : -1;
    setError(null);
    setPhase(to);
  };

  const review = (photo: Picked) => {
    setPicked(photo);
    go('review');
  };

  const fromLibrary = async () => {
    const result = await ImagePicker.launchImageLibraryAsync(LIBRARY_JPEG);
    const asset = result.canceled ? null : result.assets[0];
    if (asset) review(imageFileFor(asset.uri, 'foto'));
  };

  const openCamera = async () => {
    const current = permission?.granted ? permission : await requestPermission();
    if (!current.granted) {
      Alert.alert('La fotocamera è spenta', 'Accendila dalle Impostazioni, oppure scegli una foto dalla libreria.', [
        { text: 'Non ora', style: 'cancel' },
        { text: 'Apri Impostazioni', onPress: () => void Linking.openSettings() },
      ]);
      return;
    }
    setCamera(true);
  };

  const save = async () => {
    if (!picked) return;
    setSaving(true);
    setError(null);
    try {
      await regloApi.uploadProfilePhoto(picked);
      await refreshMe();
      if (user?.id) invalidateUserPhoto(user.id);
      await queryClient.invalidateQueries({ queryKey: queryKeys.studentDossier(activeCompanyId) });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      exit.done();
    } catch (e) {
      setError(errorText(e));
      setSaving(false);
    }
  };

  const current = user?.photoUrl ?? null;

  return (
    <>
      <DossierStepShell
        stepKey={phase}
        direction={direction}
        progress={0.5}
        onBack={phase === 'review' ? (saving ? undefined : () => go('intro')) : exit.leave}
        onClose={exit.close}
        cta={
          phase === 'intro'
            ? { title: 'Fai la foto', onPress: openCamera, testID: 'photo-cta' }
            : { title: 'Usa questa', onPress: save, loading: saving, testID: 'photo-cta' }
        }
        secondary={
          phase === 'intro'
            ? { title: 'Scegli dalla libreria', onPress: fromLibrary, testID: 'photo-library' }
            : { title: 'Rifai', onPress: () => go('intro'), testID: 'photo-redo' }
        }
      >
        {phase === 'intro' ? (
          <DossierStep
            title="La tua foto"
            subtitle="Come sulla patente: viso dritto, sfondo chiaro."
            testID="photo-step"
          >
            {current ? (
              <View style={s.frame}>
                <View style={s.clip}>
                  <Image source={{ uri: current }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                </View>
              </View>
            ) : null}
            <RedoReason style={s.reason} />
            <View style={s.examples}>
              {EXAMPLES.map((e) => (
                <View key={e.key} style={s.example}>
                  <ExampleFace kind={e.key} />
                  <Text style={[s.exLabel, e.good && s.exLabelOk]}>{e.label}</Text>
                </View>
              ))}
            </View>
          </DossierStep>
        ) : (
          <DossierStep title="Va bene così?" subtitle="La guarda anche l'autoscuola, prima della patente." error={error} testID="photo-review">
            <View style={[s.frame, s.frameBig]}>
              <View style={s.clip}>
                {picked ? (
                  <Animated.Image entering={FADE} source={{ uri: picked.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                ) : null}
              </View>
            </View>
          </DossierStep>
        )}
      </DossierStepShell>

      <Modal visible={camera} animationType="fade" presentationStyle="fullScreen" statusBarTranslucent onRequestClose={() => setCamera(false)}>
        <FaceCamera
          onClose={() => setCamera(false)}
          onShot={(uri) => {
            setCamera(false);
            review({ uri, name: 'foto.jpg', type: 'image/jpeg' });
          }}
          onFallback={() => {
            setCamera(false);
            void fromLibrary();
          }}
        />
      </Modal>
    </>
  );
}

/** Fotocamera frontale con l'ovale del viso: si scatta, poi si decide nel passo. */
function FaceCamera({ onClose, onShot, onFallback }: { onClose: () => void; onShot: (uri: string) => void; onFallback: () => void }) {
  const insets = useSafeAreaInsets();
  const ref = useRef<CameraView>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [busy, setBusy] = useState(false);

  const shoot = async () => {
    if (busy) return;
    setBusy(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    try {
      const photo = await ref.current?.takePictureAsync({ quality: 0.92 });
      if (photo?.uri) onShot(photo.uri);
      else onFallback();
    } catch {
      // Senza fotocamera (simulatore): si sceglie dalla libreria.
      onFallback();
    }
  };

  // Il velo con l'ovale ritagliato: un solo tracciato, pari-dispari.
  let veil: React.ReactNode = null;
  if (size) {
    const ow = Math.min(size.w * 0.68, 300);
    const oh = ow / 0.76;
    const cx = size.w / 2;
    const cy = size.h * 0.42;
    const rx = ow / 2;
    const ry = oh / 2;
    const oval = `M ${cx - rx} ${cy} a ${rx} ${ry} 0 1 0 ${ow} 0 a ${rx} ${ry} 0 1 0 ${-ow} 0 Z`;
    veil = (
      <Svg width={size.w} height={size.h} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Path d={`M0 0 H${size.w} V${size.h} H0 Z ${oval}`} fill="rgba(0,0,0,0.62)" fillRule="evenodd" />
        <Path d={oval} fill="none" stroke="rgba(255,255,255,0.92)" strokeWidth={2.5} />
      </Svg>
    );
  }

  return (
    <View style={s.camera} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} testID="photo-camera">
      <StatusBar style="light" />
      <CameraView ref={ref} style={StyleSheet.absoluteFill} facing="front" mirror />
      {veil}
      <View style={[s.cameraTop, { top: insets.top + 8 }]}>
        <CloseX onPress={onClose} color="#FFFFFF" testID="photo-camera-close" />
      </View>
      <View style={[s.cameraBottom, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}>
        <Text style={s.cameraHint}>Metti il viso nell'ovale</Text>
        <Pressable
          onPress={shoot}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel="Scatta"
          style={({ pressed }) => [s.shutter, pressed && s.shutterPressed, busy && s.shutterBusy]}
          testID="photo-camera-shoot"
        >
          <View style={s.shutterCore} />
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  // Anteprima 009/fascicolo 08: tutto piatto, raggio 12, niente ombre.
  frame: { width: FRAME_W, height: FRAME_H, borderRadius: 12, backgroundColor: '#EFE9E1', alignSelf: 'center', marginTop: 2 },
  frameBig: { width: 220, height: Math.round(220 / RATIO) },
  clip: { ...StyleSheet.absoluteFillObject, borderRadius: 12, overflow: 'hidden' },
  reason: { textAlign: 'center', marginTop: 0 },
  // Tre esempi a colonne pari (gap 12), alti 120, didascalia 13/18 sotto: «Così» nero, gli errori grigi.
  examples: { flexDirection: 'row', gap: 12, marginTop: 8 },
  example: { flex: 1, minWidth: 0 },
  exClip: { height: EX_H, borderRadius: 12, overflow: 'hidden', backgroundColor: '#EFE9E1' },
  exTilt: { transform: [{ rotate: '-14deg' }, { scale: 1.15 }] },
  exHead: { position: 'absolute', width: 40, height: 40, borderRadius: 20, left: '50%', marginLeft: -20, top: 24, backgroundColor: '#E2D4C2' },
  exBody: { position: 'absolute', width: 84, height: 84, borderRadius: 42, left: '50%', marginLeft: -42, top: 72, backgroundColor: '#D6C4AE' },
  exShade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(17,17,17,0.45)' },
  exLabel: { fontFamily: V2_FONT.regular, fontSize: 13, lineHeight: 18, color: V2.ink2, marginTop: 8, textAlign: 'center' },
  exLabelOk: { color: V2.ink },
  camera: { flex: 1, backgroundColor: '#000000' },
  cameraTop: { position: 'absolute', right: 20 },
  cameraBottom: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', gap: 22 },
  cameraHint: { fontFamily: V2_FONT.medium, fontSize: 17, color: '#FFFFFF', letterSpacing: -0.3 },
  shutter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterPressed: { transform: [{ scale: 0.94 }] },
  shutterBusy: { opacity: 0.5 },
  shutterCore: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#FFFFFF' },
});
