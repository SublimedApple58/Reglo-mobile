import React, { useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Icon3D } from '../../components/clay';
import { DossierList } from '../../components/fascicolo/DossierParts';
import { useSession } from '../../context/SessionContext';
import { queryKeys } from '../../hooks/queries/queryKeys';
import { RegloApiError } from '../../services/apiClient';
import { regloApi } from '../../services/regloApi';
import { VITA_ART } from '../../theme/vitaArt';
import type { GuardianView } from '../../types/regloApi';
import {
  EMPTY_GUARDIAN,
  firstName,
  formatPhoneInput,
  guardianPhoneE164,
  guardianReady,
  hasOwnPrefix,
  phoneForField,
  type GuardianDraft,
} from '../guardian';
import { DossierStep, DossierStepShell, useStepDirection } from './DossierStepShell';
import { RowChevron, RowValue, StepField, StepRow } from './StepParts';

/**
 * REG-860 — genitore dei minorenni (anteprima m11, decisione 7.6). L'allievo
 * scrive nome e cellulare, «Manda il link» salva e il server manda l'SMS con il
 * link senza account (pagina del genitore REG-861). Poi «Link mandato a …»
 * (senza anteprima, accanto a m11): «Rimanda il link» (uno al minuto) e le
 * righe che riaprono i dati per correggerli. Niente dice «mandato» se l'SMS non
 * è partito: in quel caso il server risponde con un errore e si resta qui.
 */

const PROGRESS = 0.8;

const errorText = (e: unknown) => {
  const payload = e instanceof RegloApiError ? (e.payload as { error?: string } | null) : null;
  return payload?.error ?? 'Non siamo riusciti a mandare il link. Riprova.';
};

export function GuardianStep() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { activeCompanyId } = useSession();
  const direction = useStepDirection();
  const queryKey = ['student-guardian', activeCompanyId];

  const query = useQuery({
    queryKey,
    queryFn: () => regloApi.getMyGuardian(),
    enabled: !!activeCompanyId,
    refetchOnMount: 'always',
  });
  const [guardian, setGuardian] = useState<GuardianView | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<GuardianDraft>(EMPTY_GUARDIAN);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<'send' | 'resend' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  // Con la tastiera su, il campo del cellulare finirebbe sotto la CTA: lo scroll lo porta in vista.
  const [focus, setFocus] = useState<'name' | 'phone' | null>(null);
  const phoneRef = useRef<TextInput>(null);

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
    if (g) setDraft({ name: g.name, phone: phoneForField(g.phone) });
  }, [query.data, query.isFetchedAfterMount]);

  // Solo per i minorenni (lo decide il server sulla data di nascita di oggi):
  // a un maggiorenne il passo non serve e si chiude. Resta visibile solo una
  // firma già fatta.
  useEffect(() => {
    if (ready && query.data && !query.data.required && query.data.guardian?.status !== 'completed') router.back();
  }, [ready, query.data, router]);

  // «Rimanda il link» si riaccende da solo allo scadere del minuto.
  const [, tick] = useState(0);
  const waitMs = guardian?.resendAvailableAt ? new Date(guardian.resendAvailableAt).getTime() - Date.now() : 0;
  useEffect(() => {
    if (waitMs <= 0) return;
    const t = setTimeout(() => tick((n) => n + 1), waitMs + 50);
    return () => clearTimeout(t);
  }, [waitMs]);

  const refreshDossier = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey }),
      queryClient.invalidateQueries({ queryKey: queryKeys.studentDossier(activeCompanyId) }),
    ]);

  const change = (patch: Partial<GuardianDraft>) => {
    setDirty(true);
    setError(null);
    setDraft((d) => ({ ...d, ...patch }));
  };

  const send = async () => {
    const phone = guardianPhoneE164(draft.phone);
    if (!phone) return;
    Keyboard.dismiss();
    setBusy('send');
    setError(null);
    try {
      const res = await regloApi.putMyGuardian({ name: draft.name.trim(), phone });
      direction.value = 1;
      setGuardian(res.guardian);
      setEditing(false);
      setDirty(false);
      setResent(false);
      await refreshDossier();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(null);
    }
  };

  const resend = async () => {
    setBusy('resend');
    setError(null);
    try {
      const res = await regloApi.resendMyGuardianLink();
      setGuardian(res.guardian);
      setResent(true);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(null);
    }
  };

  const edit = () => {
    if (!guardian) return;
    direction.value = -1;
    setDraft({ name: guardian.name, phone: phoneForField(guardian.phone) });
    setDirty(false);
    setError(null);
    setEditing(true);
  };

  const sent = guardian && (guardian.status === 'invited' || guardian.status === 'completed') && !editing;

  const leave = () => {
    const goBack = () => {
      if (editing) {
        direction.value = 1;
        setEditing(false);
        setError(null);
        return;
      }
      router.back();
    };
    if (dirty && busy === null) {
      Alert.alert('Vuoi uscire senza mandare il link?', undefined, [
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
      : `${resent ? "L'abbiamo rimandato." : "L'SMS con il link è partito."} Appena firma, il fascicolo va da solo all'autoscuola.`;
    return (
      <DossierStepShell
        stepKey="guardian-sent"
        direction={direction}
        progress={PROGRESS}
        onBack={() => router.back()}
        onClose={() => router.back()}
        cta={{ title: 'Fatto', onPress: () => router.back(), disabled: busy !== null, testID: 'guardian-cta' }}
        secondary={
          done
            ? null
            : {
                title: 'Rimanda il link',
                onPress: resend,
                loading: busy === 'resend',
                disabled: waitMs > 0,
                testID: 'guardian-resend',
              }
        }
      >
        <DossierStep
          hero={<Icon3D source={VITA_ART.busta} size={64} />}
          title={done ? `Firmato da ${who}` : `Link mandato a ${who}`}
          subtitle={subtitle}
          error={error}
          testID="guardian-sent"
        >
          <DossierList>
            <StepRow label="Genitore" onPress={done ? undefined : edit} testID="guardian-row-name">
              <RowValue>{guardian.name}</RowValue>
              {done ? null : <RowChevron />}
            </StepRow>
            <StepRow label="Cellulare" onPress={done ? undefined : edit} testID="guardian-row-phone">
              <RowValue>{guardian.phone?.startsWith('+39') ? phoneForField(guardian.phone) : guardian.phone}</RowValue>
              {done ? null : <RowChevron />}
            </StepRow>
          </DossierList>
        </DossierStep>
      </DossierStepShell>
    );
  }

  // m11: nome e cellulare.
  return (
    <DossierStepShell
      stepKey="guardian-form"
      direction={direction}
      progress={PROGRESS}
      onBack={leave}
      onClose={editing ? () => router.back() : leave}
      cta={{
        title: 'Manda il link',
        onPress: send,
        loading: busy === 'send',
        disabled: !ready || !guardianReady(draft),
        testID: 'guardian-cta',
      }}
    >
      <DossierStep
        hero={<Icon3D source={VITA_ART.busta} size={64} />}
        title="Serve un genitore"
        subtitle="Gli mandiamo un link: firma dal telefono, senza scaricare niente."
        error={error}
        revealKey={focus}
        revealTo="title"
        testID="guardian-step"
      >
        <StepField
          label="Nome e cognome"
          value={draft.name}
          onChangeText={(v) => change({ name: v })}
          autoCapitalize="words"
          textContentType="name"
          autoComplete="name"
          returnKeyType="next"
          onSubmitEditing={() => phoneRef.current?.focus()}
          submitBehavior="submit"
          maxLength={120}
          editable={busy === null}
          onFocus={() => setFocus('name')}
          onBlur={() => setFocus((x) => (x === 'name' ? null : x))}
          testID="guardian-name"
        />
        <StepField
          ref={phoneRef}
          label="Cellulare"
          prefix={hasOwnPrefix(draft.phone) ? null : '+39'}
          value={draft.phone}
          onChangeText={(v) => change({ phone: formatPhoneInput(v) })}
          keyboardType="phone-pad"
          textContentType="telephoneNumber"
          autoComplete="tel"
          maxLength={20}
          editable={busy === null}
          onFocus={() => setFocus('phone')}
          onBlur={() => setFocus((x) => (x === 'phone' ? null : x))}
          testID="guardian-phone"
        />
      </DossierStep>
    </DossierStepShell>
  );
}

