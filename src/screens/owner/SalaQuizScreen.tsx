import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Cascade, CascadeItem, FormSheet, IconButton, ListRow, ListSection, PushPage, SkListSection } from '../../components/v2';
import { useCloseSheet } from '../../components/SheetScaffold';
import { useSalaQuiz } from '../../hooks/queries/useOwnerStudents';
import { errorText } from '../../owner/schoolSettings';
import { regloApi } from '../../services/regloApi';
import { WEB_BASE_URL } from '../../services/apiClient';
import type { SalaQuizStation } from '../../types/regloApi';
import { V2, V2_TYPE, ab } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';

/** Indirizzo da aprire sul PC della sala, senza «https://» e «www.» (si ricopia meglio), come il web. */
const SALA_URL = `${WEB_BASE_URL.replace(/^https?:\/\/(www\.)?/, '')}/sala-quiz`;

const DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' });
/** «oggi», «ieri», «il 12 dic» (come il web). */
function dayLabel(iso: string) {
  const d = new Date(iso);
  if (DAY.format(d) === DAY.format(new Date())) return 'oggi';
  if (DAY.format(d) === DAY.format(new Date(Date.now() - 86_400_000))) return 'ieri';
  return `il ${new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', day: 'numeric', month: 'short' }).format(d).replace(/\.$/, '')}`;
}
const stationLine = (st: SalaQuizStation) =>
  `${st.lastSeenAt ? `Usata ${dayLabel(st.lastSeenAt)}` : 'Mai usata'} · ${st.quizzesThisWeek === 1 ? '1 quiz' : `${st.quizzesThisWeek} quiz`} in 7 giorni`;

/**
 * «Sala quiz» delle Impostazioni dell'account (titolare, Tiziano 23/12/2026): SOLO le postazioni collegate, con le
 * righe standard (icona monitor, nome, riga grigia; sola lettura), e il «+» in testata che apre il foglio col codice
 * per collegarne una nuova. Nessuna spiegazione in pagina: l'indirizzo da aprire sul PC sta nel foglio. Scollega e
 * schede restano sul web.
 */
export function SalaQuizScreen() {
  const router = useRouter();
  const q = useSalaQuiz(true);
  const [pulling, setPulling] = useState(false);
  const stations = q.data?.stations ?? [];
  const onPull = () => {
    setPulling(true);
    void q.refetch().finally(() => setPulling(false));
  };
  return (
    <PushPage
      title="Sala quiz"
      testID="owner-sala-quiz"
      right={<IconButton icon="add" onPress={() => router.push('/(tabs)/more/sala-quiz-pair' as never)} label="Collega una postazione" testID="sala-quiz-pair" />}
      scrollProps={{ refreshControl: <RefreshControl refreshing={pulling} onRefresh={onPull} tintColor={V2.ink3} /> }}
    >
      <Cascade still={!!q.data} pending={q.isLoading}>
        <CascadeItem index={0} bones={<SkListSection first title={false} rows={[2, 2]} />}>
          {stations.length ? (
            <ListSection first>
              {stations.map((st) => (
                <ListRow key={st.id} icon="monitor" label={st.name} subtitle={stationLine(st)} noChevron testID={`sala-quiz-station-${st.id}`} />
              ))}
            </ListSection>
          ) : (
            <Text style={s.empty}>Nessuna postazione collegata. Collegane una col +.</Text>
          )}
        </CascadeItem>
      </Cascade>
    </PushPage>
  );
}

/**
 * «Collega una postazione» (form sheet nativo): il codice a 6 cifre è il protagonista, grande e centrato, con sotto
 * il tempo che resta; in fondo, discreta, la riga «Sul PC della sala» con l'indirizzo da aprire. All'apertura crea il
 * codice (15 minuti, una volta sola), come il pannello del web; intanto rilegge le postazioni ogni 5 s e, appena il PC
 * si collega, il foglio si chiude da solo. Scaduto il codice, «Nuovo codice» (secondario) ne crea un altro.
 */
export function SalaQuizPairSheet() {
  const [closing, close] = useCloseSheet();
  const q = useSalaQuiz(true, true);
  const [code, setCode] = useState<{ code: string; expiresAt: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const startCount = useRef<number | null>(null);

  const create = useCallback(async () => {
    setCreating(true);
    setError(null);
    try {
      const res = await regloApi.createSalaQuizPairingCode();
      setNow(Date.now());
      setCode({ code: res.code, expiresAt: Date.parse(res.expiresAt) });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setCreating(false);
    }
  }, []);

  useEffect(() => {
    void create();
  }, [create]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Una postazione in più rispetto all'apertura = il PC si è collegato.
  const count = q.data?.stations.length;
  useEffect(() => {
    if (count == null) return;
    if (startCount.current == null) startCount.current = count;
    else if (count > startCount.current && !closing) close();
  }, [count, close, closing]);

  const left = code ? Math.max(0, Math.round((code.expiresAt - now) / 1000)) : null;
  const expired = left === 0;
  const digits = code ? `${code.code.slice(0, 3)} ${code.code.slice(3)}` : '––– –––';
  const meta = error
    ? error
    : expired
      ? 'Codice scaduto'
      : left != null
        ? `Scade tra ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
        : ' ';

  return (
    <FormSheet title="Collega una postazione" testID="sala-quiz-pair-sheet" busy={creating}>
      <View style={s.hero}>
        <Text
          style={[s.code, (expired || !code) && s.codeDim]}
          accessibilityLabel={code ? `Codice ${code.code.split('').join(' ')}` : 'Codice in arrivo'}
          selectable
          testID="sala-quiz-code"
        >
          {digits}
        </Text>
        <Text style={[s.meta, !!error && s.metaError]}>{meta}</Text>
        {expired || error ? (
          <View style={s.again}>
            <Button variant="secondary" label="Nuovo codice" onPress={() => void create()} busy={creating} testID="sala-quiz-new-code" />
          </View>
        ) : null}
      </View>
      <ListSection detail>
        <ListRow icon="monitor" label="Sul PC della sala" subtitle={`Apri ${SALA_URL} e scrivi il codice. Vale una volta sola.`} />
      </ListSection>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { ...V2_TYPE.callout, marginTop: ab(24) },
  hero: { alignItems: 'center', paddingTop: ab(24), paddingBottom: ab(24) },
  code: { fontFamily: V2_FONT.semibold, fontSize: 48, lineHeight: 56, letterSpacing: 6, color: V2.ink, fontVariant: ['tabular-nums'] },
  codeDim: { color: V2.ink3 },
  meta: { ...V2_TYPE.meta, marginTop: ab(8), fontVariant: ['tabular-nums'] },
  metaError: { color: V2.danger },
  again: { alignSelf: 'stretch', marginTop: ab(16) },
});
