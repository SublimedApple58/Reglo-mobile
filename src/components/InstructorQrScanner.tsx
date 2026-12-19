import React, { useEffect, useRef } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { V2_FONT } from '../theme/fonts';
import { V2_CTA_HEIGHT, V2_CTA_RADIUS, ab } from '../theme/v2';

/**
 * REG-451 — schermata "Scanner" del prototipo `QR Istruttore.html`: anteprima
 * fotocamera a tutto schermo, riquadro con angoli e linea di scansione,
 * "Inserisci il codice a mano" in basso.
 *
 * Importa `expo-camera` (modulo nativo): va caricato SOLO se il binario lo
 * contiene — vedi `hasCameraModule()` in InstructorLinkScreen.
 *
 * v2 (piano 004 fase 2): X tonda in alto a sinistra come il visore dei
 * documenti (niente «Chiudi» né titolo in maiuscolo), linea di scansione
 * bianca (niente rosa), bottone 48 a raggio 12, testi Figtree.
 */

export function InstructorQrScanner({
  paddingTop,
  paddingBottom,
  onClose,
  onManual,
  onScanned,
  hint = 'Inquadra il QR sulla card del tuo istruttore',
}: {
  paddingTop: number;
  paddingBottom: number;
  onClose: () => void;
  onManual: () => void;
  /** Ritorna `false` se il QR non è quello giusto: lo scanner resta aperto e legge il prossimo. */
  onScanned: (data: string) => void | boolean;
  /** La riga sotto il riquadro (Reglo Aula, piano 025: «Inquadra il QR sullo schermo dell'aula»). */
  hint?: string;
}) {
  const [permission, requestPermission] = useCameraPermissions();
  const lock = useRef(false);

  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) void requestPermission();
  }, [permission, requestPermission]);

  const granted = !!permission?.granted;
  const denied = !!permission && !permission.granted && !permission.canAskAgain;

  return (
    <View style={s.root} testID="instructor-qr-scanner">
      <StatusBar style="light" />
      {granted ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={({ data }) => {
            if (lock.current || !data) return;
            lock.current = true;
            if (onScanned(data) === false) lock.current = false;
          }}
        />
      ) : null}
      {granted ? <View style={[StyleSheet.absoluteFill, s.dim]} pointerEvents="none" /> : null}

      <View style={[s.content, { paddingTop, paddingBottom }]}>
        <View style={s.header}>
          <Pressable
            onPress={onClose}
            hitSlop={10}
            style={({ pressed }) => [s.close, pressed && { opacity: 0.6 }]}
            accessibilityRole="button"
            accessibilityLabel="Chiudi"
            testID="sheet-close"
          >
            <Ionicons name="close" size={22} color="#FFFFFF" />
          </Pressable>
        </View>

        <View style={s.center}>
          <View style={s.frame}>
            <View style={[s.corner, s.tl]} />
            <View style={[s.corner, s.tr]} />
            <View style={[s.corner, s.bl]} />
            <View style={[s.corner, s.br]} />
            <View style={s.line} />
          </View>
          <Text style={s.hint}>
            {denied
              ? 'Per inquadrare il QR consenti a Reglo di usare la fotocamera.'
              : hint}
          </Text>
          {denied ? (
            <Pressable onPress={() => void Linking.openSettings()} hitSlop={8}>
              <Text style={s.settingsLink}>Apri le impostazioni</Text>
            </Pressable>
          ) : null}
        </View>

        <View style={s.buttons}>
          <Pressable onPress={onManual} style={({ pressed }) => [s.manualBtn, pressed && { opacity: 0.85 }]}>
            <Text style={s.manualText}>Inserisci il codice a mano</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#131313' },
  dim: { backgroundColor: 'rgba(19,19,19,0.35)' },
  content: { flex: 1, paddingHorizontal: ab(24) },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, marginLeft: -ab(8) },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  frame: { width: 240, height: 240 },
  corner: { position: 'absolute', width: 44, height: 44, borderColor: '#ffffff' },
  tl: { left: 0, top: 0, borderLeftWidth: 4, borderTopWidth: 4, borderTopLeftRadius: 14 },
  tr: { right: 0, top: 0, borderRightWidth: 4, borderTopWidth: 4, borderTopRightRadius: 14 },
  bl: { left: 0, bottom: 0, borderLeftWidth: 4, borderBottomWidth: 4, borderBottomLeftRadius: 14 },
  br: { right: 0, bottom: 0, borderRightWidth: 4, borderBottomWidth: 4, borderBottomRightRadius: 14 },
  line: { position: 'absolute', left: 16, right: 16, top: 119, height: 2, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.9)' },
  hint: { fontFamily: V2_FONT.regular, fontSize: 16, color: 'rgba(255,255,255,0.85)', marginTop: 32, maxWidth: 260, lineHeight: 22, textAlign: 'center' },
  settingsLink: { fontFamily: V2_FONT.semibold, marginTop: 12, fontSize: 14, color: '#ffffff', textDecorationLine: 'underline' },
  buttons: { gap: 10 },
  manualBtn: { height: V2_CTA_HEIGHT, borderRadius: V2_CTA_RADIUS, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  manualText: { fontFamily: V2_FONT.semibold, fontSize: 16, color: '#ffffff' },
});
