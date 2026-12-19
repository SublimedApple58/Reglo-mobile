import React, { useEffect, useRef, useState } from 'react';
import { InteractionManager, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { Button, FormSheet } from '../../../src/components/v2';
import { FieldChrome } from '../../../src/components/v2/TextField';
import { regloApi } from '../../../src/services/regloApi';
import { aulaStore } from '../../../src/stores/aulaStore';
import { AULA_CODE_LENGTH, aulaJoinErrorLine, cleanAulaCode, formatAulaCode } from '../../../src/aula/aulaCode';
import { hasCameraModule } from '../../../src/utils/hasCameraModule';
import { V2, V2_TYPE, ab } from '../../../src/theme/v2';
import { V2_FONT } from '../../../src/theme/fonts';

export const AULA_LIVE_HREF = (code: string): Href => ({ pathname: '/(tabs)/home/aula', params: { code } }) as Href;
export const AULA_QR_HREF = '/(tabs)/home/aula-qr' as Href;

/**
 * «Entra in aula» (piano 025 §2.8, tavola 7 approvata): il codice di verifica di Airbnb in un form sheet. Una riga,
 * un campo da 6 caratteri (maiuscole, spazio dopo il terzo), la CTA nera «Entra»; con la fotocamera nel binario anche
 * «Scansiona il QR» (lo scanner del QR dell'istruttore, Tiziano 19/12/2026). «Entra» fa il join: il foglio si chiude
 * solo sulla risposta del server e la pagina dal vivo parte dal risultato (nessuna seconda attesa). Un errore resta
 * sotto il campo, deciso dal `code` dell'API.
 */
export default function AulaEntraSheet() {
  const router = useRouter();
  const params = useLocalSearchParams<{ code?: string }>();
  const [code, setCode] = useState(() => cleanAulaCode(params.code ?? ''));
  const [focus, setFocus] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<TextInput>(null);
  const camera = useRef(hasCameraModule()).current;
  const ready = code.length === AULA_CODE_LENGTH;

  // La tastiera arriva a foglio fermo: aprirla durante la salita del foglio la fa scattare.
  useEffect(() => {
    const task = InteractionManager.runAfterInteractions(() => input.current?.focus());
    return () => task.cancel();
  }, []);

  const enter = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await regloApi.aulaJoin(code);
      aulaStore.setJoined(result);
      Keyboard.dismiss();
      // Dal foglio non si spinge (la pagina finirebbe sotto): si chiude, poi la pagina entra dalla Home (§3).
      router.back();
      router.push(AULA_LIVE_HREF(code));
    } catch (err) {
      setBusy(false);
      setError(aulaJoinErrorLine(err));
    }
  };

  const scan = () => {
    Keyboard.dismiss();
    router.back();
    router.push(AULA_QR_HREF);
  };

  return (
    <FormSheet
      title="Entra in aula"
      busy={busy}
      footLine={false}
      contentKey="aula-entra"
      testID="aula-entra"
      cta={
        <View style={s.ctas}>
          <Button label="Entra" disabled={!ready} busy={busy} onPress={() => void enter()} testID="aula-entra-cta" />
          {camera ? <Button label="Scansiona il QR" variant="secondary" disabled={busy} onPress={scan} testID="aula-entra-qr" /> : null}
        </View>
      }
    >
      <View style={s.body}>
        <Text style={s.line}>Scrivi il codice che vedi sullo schermo dell'aula.</Text>
        <Pressable style={s.field} onPress={() => input.current?.focus()} accessible={false}>
          <TextInput
            ref={input}
            value={formatAulaCode(code)}
            onChangeText={(t) => {
              setCode(cleanAulaCode(t));
              if (error) setError(null);
            }}
            onFocus={() => setFocus(true)}
            onBlur={() => setFocus(false)}
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            spellCheck={false}
            keyboardType="default"
            returnKeyType="go"
            maxLength={AULA_CODE_LENGTH + 1}
            onSubmitEditing={() => void enter()}
            editable={!busy}
            // Il cursore sta sempre in fondo (codice di verifica di Airbnb): niente modifiche a metà del codice
            // formattato, dove lo spazio farebbe saltare il cursore.
            selection={{ start: formatAulaCode(code).length, end: formatAulaCode(code).length }}
            contextMenuHidden
            selectionColor={V2.ink}
            style={s.input}
            accessibilityLabel="Codice dell'aula"
            testID="aula-entra-code"
          />
          <FieldChrome position="single" focus={focus} error={!!error} />
        </Pressable>
        {error ? <Text style={s.error}>{error}</Text> : null}
      </View>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  body: { paddingTop: ab(4) },
  line: { ...V2_TYPE.callout },
  field: { marginTop: ab(20), height: ab(64), borderRadius: ab(12), justifyContent: 'center' },
  // Campo a una riga: niente lineHeight (su iOS taglia), il testo si centra da sé nell'altezza.
  input: {
    height: ab(64),
    paddingHorizontal: ab(16),
    textAlign: 'center',
    fontFamily: V2_FONT.semibold,
    fontSize: ab(26),
    letterSpacing: 6,
    color: V2.ink,
  },
  error: { ...V2_TYPE.meta, color: V2.danger, marginTop: ab(8) },
  ctas: { gap: ab(12), paddingTop: ab(4) },
});
