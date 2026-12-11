import React, { useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Icon3D } from '../../components/clay';
import { DossierList } from '../../components/fascicolo/DossierParts';
import { useSession } from '../../context/SessionContext';
import { queryKeys } from '../../hooks/queries/queryKeys';
import { RegloApiError } from '../../services/apiClient';
import { regloApi } from '../../services/regloApi';
import { CLAY, CLAY_SHADOW } from '../../theme/clay';
import { VITA_ART } from '../../theme/vitaArt';
import type { GuardianShareResult, GuardianView } from '../../types/regloApi';
import { firstName, guardianNameValid } from '../guardian';
import { useDossierExit } from '../dossierFlow';
import { DossierStep, DossierStepShell, useStepDirection } from './DossierStepShell';
import { RowChevron, RowValue, StepRow } from './StepParts';

/**
 * REG-860 — genitore dei minorenni (anteprima m11, decisione 7.6). L'allievo
 * scrive nome e cognome; «Manda il link» salva e apre la condivisione del
 * telefono con il testo pronto dal server (decisione del 9/12: niente SMS
 * nostri). Poi «Link pronto per …» (senza anteprima, accanto a m11):
 * «Condividi di nuovo» manda lo stesso link, la riga riapre il nome.
 */

const PROGRESS = 0.8;

const errorText = (e: unknown) => {
  const payload = e instanceof RegloApiError ? (e.payload as { error?: string } | null) : null;
  return payload?.error ?? 'Non siamo riusciti a preparare il link. Riprova.';
};

export function GuardianStep() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { activeCompanyId, companies } = useSession();
  const school = companies.find((c) => c.id === activeCompanyId)?.name ?? null;
  const direction = useStepDirection();
  const exit = useDossierExit();
  const queryKey = ['student-guardian', activeCompanyId];

  const query = useQuery({
    queryKey,
    queryFn: () => regloApi.getMyGuardian(),
    enabled: !!activeCompanyId,
    refetchOnMount: 'always',
  });
  const [guardian, setGuardian] = useState<GuardianView | null>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<'send' | 'share' | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Con la tastiera su, il campo finirebbe sotto la CTA: lo scroll lo porta in vista.
  const [focus, setFocus] = useState(false);

  // Si parte dalla risposta fresca del server, mai da una in cache: il genitore
  // può aver firmato (o il link essere scaduto) da un'altra parte.
  const [ready, setReady] = useState(false);
  const seeded = useRef(false);
  useEffect(() => {
    if (seeded.current || !query.data || !query.isFetchedAfterMount) return;
    seeded.current = true;
    setReady(true);
    const g = query.data.guardian;
    setGuardian(g);
    if (g) setName(g.name);
  }, [query.data, query.isFetchedAfterMount]);

  // Solo per i minorenni (lo decide il server sulla data di nascita di oggi):
  // a un maggiorenne il passo non serve e si chiude. Resta visibile solo una
  // firma già fatta.
  useEffect(() => {
    if (ready && query.data && !query.data.required && query.data.guardian?.status !== 'completed') exit.done();
    // `exit.done` cambia a ogni passo del percorso: conta solo il dato.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, query.data]);

  const refreshDossier = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey }),
      queryClient.invalidateQueries({ queryKey: queryKeys.studentDossier(activeCompanyId) }),
    ]);

  const change = (v: string) => {
    setDirty(true);
    setError(null);
    setName(v);
  };

  /** Condivisione del telefono con il testo del server. Annullarla non è un errore: il link resta pronto. */
  const openShare = async (res: GuardianShareResult) => {
    try {
      await Share.share({ message: res.share.text });
    } catch {
      // niente: «Condividi di nuovo» resta lì
    }
  };

  const send = async () => {
    if (!guardianNameValid(name)) return;
    Keyboard.dismiss();
    const firstTime = !guardian;
    setBusy('send');
    setError(null);
    try {
      const res = await regloApi.putMyGuardian({ name: name.trim() });
      direction.value = 1;
      setGuardian(res.guardian);
      setEditing(false);
      setDirty(false);
      await refreshDossier();
      setBusy(null);
      // La prima volta si condivide subito; dopo una correzione del nome il link è lo stesso.
      if (firstTime) await openShare(res);
    } catch (e) {
      setError(errorText(e));
      setBusy(null);
    }
  };

  const shareAgain = async () => {
    setBusy('share');
    setError(null);
    try {
      const res = await regloApi.shareMyGuardianLink();
      setGuardian(res.guardian);
      setBusy(null);
      await openShare(res);
    } catch (e) {
      setError(errorText(e));
      setBusy(null);
    }
  };

  const edit = () => {
    if (!guardian) return;
    direction.value = -1;
    setName(guardian.name);
    setDirty(false);
    setError(null);
    setEditing(true);
  };

  const sent = guardian && !editing;

  const leave = (go: () => void) => {
    const goBack = () => {
      if (editing) {
        direction.value = 1;
        setEditing(false);
        setError(null);
        return;
      }
      go();
    };
    if (dirty && busy === null) {
      Alert.alert(editing ? 'Vuoi uscire senza salvare?' : 'Vuoi uscire senza mandare il link?', undefined, [
        { text: 'Annulla', style: 'cancel' },
        { text: 'Esci', style: 'destructive', onPress: goBack },
      ]);
      return;
    }
    goBack();
  };

  if (sent && guardian) {
    const done = guardian.status === 'completed';
    const who = firstName(guardian.name);
    const subtitle = done
      ? 'Ha firmato. Il fascicolo va da solo all\'autoscuola.'
      : `Mandalo a ${who}: appena firma, il fascicolo va da solo all'autoscuola.`;
    return (
      <DossierStepShell
        stepKey="guardian-sent"
        direction={direction}
        progress={PROGRESS}
        onBack={exit.leave}
        onClose={exit.close}
        cta={{ title: exit.inFlow ? 'Continua' : 'Fatto', onPress: exit.done, disabled: busy !== null, testID: 'guardian-cta' }}
        secondary={
          done
            ? null
            : {
                title: 'Condividi di nuovo',
                onPress: shareAgain,
                loading: busy === 'share',
                testID: 'guardian-share',
              }
        }
      >
        <DossierStep
          hero={<Icon3D source={VITA_ART.busta} size={64} />}
          title={done ? `Firmato da ${who}` : `Link pronto per ${who}`}
          subtitle={subtitle}
          error={error}
          testID="guardian-sent"
        >
          <DossierList>
            <StepRow label="Genitore" onPress={done ? undefined : edit} testID="guardian-row-name">
              <RowValue>{guardian.name}</RowValue>
              {done ? null : <RowChevron />}
            </StepRow>
          </DossierList>
        </DossierStep>
      </DossierStepShell>
    );
  }

  // m11: nome e cognome del genitore (il cellulare non serve più: il link lo manda l'allievo).
  return (
    <DossierStepShell
      stepKey="guardian-form"
      direction={direction}
      progress={PROGRESS}
      onBack={editing || exit.leave ? () => leave(exit.leave ?? (() => undefined)) : undefined}
      onClose={editing || exit.inFlow ? exit.close : () => leave(exit.close)}
      cta={{
        title: editing ? 'Salva' : 'Manda il link',
        onPress: send,
        loading: busy === 'send',
        disabled: !ready || !guardianNameValid(name) || (editing && !dirty),
        testID: 'guardian-cta',
      }}
    >
      <DossierStep
        art="telefono"
        title={'Serve anche la firma\ndi un genitore'}
        error={error}
        revealKey={focus ? 'name' : null}
        revealTo="title"
        testID="guardian-step"
      >
        <View>
          {/* Tavola 8: il nome in una riga della card dati, sotto il messaggio che arriva al genitore. */}
          <View style={[g.card, CLAY_SHADOW.raise]}>
            <View style={g.row}>
              <Text style={g.label}>Nome</Text>
              <TextInput
                value={name}
                onChangeText={change}
                placeholder="Nome e cognome"
                placeholderTextColor={CLAY.ink4}
                autoCorrect={false}
                autoCapitalize="words"
                textContentType="name"
                autoComplete="name"
                returnKeyType="done"
                onSubmitEditing={send}
                maxLength={120}
                editable={busy === null}
                onFocus={() => setFocus(true)}
                onBlur={() => setFocus(false)}
                style={g.input}
                testID="guardian-name"
              />
            </View>
            </View>
            <Text style={g.caption}>
              {guardianNameValid(name) ? `A ${firstName(name)} arriva questo` : 'Al genitore arriva questo'}
            </Text>
            <View style={g.bubble}>
              {/* Lo stesso testo del server (`guardianShareText`); il codice del link nasce quando lo mandi. */}
              <Text style={g.bubbleText}>
                {`Per la mia iscrizione a ${school ?? "l'autoscuola"} serve la tua firma: `}
                <Text style={g.link}>app.reglo.it/genitore/…</Text>
              </Text>
            </View>
          </View>
      </DossierStep>
    </DossierStepShell>
  );
}

// Valori della tavola 8 (anteprima «Genitore»): card dati larga (margine 16), righe 56,
// etichetta 100 grigia 16; fumetto #EFEFF1 20/20/20/6, testo 16,5.
const g = StyleSheet.create({
  card: { marginHorizontal: -8, marginTop: -2, borderRadius: 26, backgroundColor: '#FFFFFF' },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20 },
  label: { width: 100, fontSize: 16, color: CLAY.ink3 },
  input: { flex: 1, fontSize: 17, color: CLAY.ink, paddingVertical: 14 },
  caption: { marginTop: 24, fontSize: 15, color: CLAY.ink3 },
  bubble: { marginTop: 10, maxWidth: 316, alignSelf: 'flex-start', backgroundColor: '#EFEFF1', borderTopLeftRadius: 20, borderTopRightRadius: 20, borderBottomRightRadius: 20, borderBottomLeftRadius: 6, paddingVertical: 14, paddingHorizontal: 16 },
  bubbleText: { fontSize: 16.5, lineHeight: 23, color: CLAY.ink },
  link: { textDecorationLine: 'underline' },
});
