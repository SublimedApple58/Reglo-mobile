import React, { useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, Share, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ListRow, ListSection, TextField } from '../../components/v2';
import { useSession } from '../../context/SessionContext';
import { queryKeys } from '../../hooks/queries/queryKeys';
import { RegloApiError } from '../../services/apiClient';
import { regloApi } from '../../services/regloApi';
import { V2_FONT } from '../../theme/fonts';
import { V2 } from '../../theme/v2';
import type { GuardianShareResult, GuardianView } from '../../types/regloApi';
import { firstName, guardianNameValid } from '../guardian';
import { useDossierExit } from '../dossierFlow';
import { DossierStep, DossierStepShell, useStepDirection } from './DossierStepShell';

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
                button: true,
                onPress: shareAgain,
                loading: busy === 'share',
                testID: 'guardian-share',
              }
        }
      >
        <DossierStep
          title={done ? `Firmato da ${who}` : `Link pronto per ${who}`}
          subtitle={subtitle}
          error={error}
          testID="guardian-sent"
        >
          {/* Riga tipo Profilo (anteprima 009/fascicolo 10): il tocco cambia il nome. */}
          <ListSection flush first>
            <ListRow
              icon="person"
              label="Genitore"
              value={guardian.name}
              onPress={done ? undefined : edit}
              testID="guardian-row-name"
            />
          </ListSection>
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
        title="Serve anche la firma di un genitore"
        subtitle="Scrivi il suo nome: gli mandi un link e firma dal suo telefono."
        error={error}
        revealKey={focus ? 'name' : null}
        revealTo="title"
        testID="guardian-step"
      >
        <View>
          {/* Anteprima 009/fascicolo 10: campo v2 con l'etichetta dentro, poi il messaggio che arriva al genitore. */}
          <TextField
            label="Nome e cognome del genitore"
            value={name}
            onChangeText={change}
            placeholder="Nome e cognome"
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
            testID="guardian-name"
          />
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

// Anteprima 009/fascicolo 10: riga grigia 14/20 a 20 dal campo, fumetto #F2F2F2 raggio 18, 12/14, testo 15/21.
const g = StyleSheet.create({
  caption: { marginTop: 20, fontFamily: V2_FONT.regular, fontSize: 14, lineHeight: 20, color: V2.ink2 },
  bubble: { marginTop: 10, maxWidth: 300, alignSelf: 'flex-start', backgroundColor: V2.fill, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 14 },
  bubbleText: { fontFamily: V2_FONT.regular, fontSize: 15, lineHeight: 21, color: V2.ink },
  link: { textDecorationLine: 'underline' },
});
