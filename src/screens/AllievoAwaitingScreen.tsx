import React, { useMemo, useState } from 'react';
import { iconFit } from '../components/v2/iconFit';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useSession } from '../context/SessionContext';
import { VITA_ART } from '../theme/vitaArt';
import { OnboardingExit } from './onboarding/OnboardingExit';
import { useRouter } from 'expo-router';
import { useMyDossier } from '../hooks/queries/useMyDossier';
import { useMyTimeline } from '../hooks/queries/useTimeline';
import { TimelineHomeSection } from '../components/timeline/TimelineEntry';
import { DossierHomeEntry, FIX_ART } from '../components/fascicolo/DossierHomeEntry';
import { dossierFixes, extraRedos } from '../fascicolo/redo';
import { DossierDoneCard, DossierList, DossierRow, DossierSchoolCard } from '../components/fascicolo/DossierParts';
import { dossierStepIcon, dossierStepRoute, missingTitle } from '../components/fascicolo/DossierHomeEntry';
import { homeDossierState } from '../fascicolo/access';
import { HomeFrame, homeStyles } from './allievoHome/PracticeHome';
import { Ionicons } from '@expo/vector-icons';
import { Cascade, CascadeItem, Face, GrowIn, PressableScale, SchoolMark, SectionHeader } from '../components/v2';
import { V2, V2_GUTTER, V2_SHADOW, V2_TYPE, ab } from '../theme/v2';
import { V2_FONT } from '../theme/fonts';

// Teoria = i libri della teoria, come ovunque (un concetto = un'icona, 14/12/2026).
const NOTES_ART = require('../../assets/web/plan/icon-licenza.png');

/**
 * Home dell'allievo in attesa (fase AWAITING): si è registrato con il codice
 * ma l'autoscuola non l'ha ancora attivato, quindi né teoria né guide.
 *
 * REG-812: è il «primo ingresso» dopo la registrazione, rifatta con lo stesso
 * tono dell'onboarding — bianco, titolo a sinistra, una sola cosa protagonista
 * (il messaggio), sotto il percorso come lista clay. Niente pillola «In
 * corso» né etichetta in maiuscolo: la tappa di adesso si riconosce perché è
 * l'unica piena, le altre sono tenui. Nessuna CTA: tocca all'autoscuola.
 */
const STEPS = [
  // «Iscrizione», non «In attesa»: accanto a «Sei dei nostri» la parola attesa contraddiceva il titolo.
  { key: 'AWAITING', title: 'Iscrizione', now: 'Sei qui', later: '', art: VITA_ART.orologio },
  { key: 'TEORIA', title: 'Teoria', now: '', later: "Quiz e lezioni per l'esame di teoria", art: NOTES_ART },
  // Un concetto = un'icona: il foglio rosa ha la sua (piano allievi/005, 26/12/2026), il volante resta alla guida.
  { key: 'PRATICA', title: 'Foglio rosa', now: '', later: 'Cominci le guide', art: VITA_ART.fogliorosa },
  { key: 'PATENTATO', title: 'Patente', now: '', later: "L'esame di guida, e ci sei", art: VITA_ART.esameGuida },
] as const;

export const AllievoAwaitingScreen: React.FC = () => {
  const { user, companies, activeCompanyId } = useSession();
  const firstName = user?.name?.trim().split(/\s+/)[0] ?? '';
  const company = companies.find((c) => c.id === activeCompanyId);
  const school = company?.name;
  const timeline = useMyTimeline();
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);
  // REG-862: con il modulo «Gestionale» acceso, il fascicolo da completare è la
  // cosa da fare mentre si aspetta il via (anteprima m01). Spento: com'era.
  const dossierQuery = useMyDossier();
  const dossier = dossierQuery.data?.enabled && !dossierQuery.data.complete ? dossierQuery.data : null;
  // REG-865: chi è passato dal cancello ha il fascicolo approvato. Qui non
  // aspetta più una conferma (quella era «In attesa di conferma», prima della
  // home): aspetta che l'autoscuola lo metta in teoria o alle guide.
  const approved = dossierQuery.data?.enabled === true && dossierQuery.data.gate === 'approved' && Boolean(dossierQuery.data.approvedAt);
  // Una cosa rimandata (anche dopo l'approvazione, o un documento in più) è la
  // protagonista: il titolo parla di quella, mai di «approvato» (Tiziano, 10/12).
  const fixes = useMemo(
    () => (dossier ? dossierFixes(dossier.items, extraRedos(dossier.extraDocuments)) : []),
    [dossier],
  );
  const who = school ?? 'La tua autoscuola';
  // REG-981: via dato col fascicolo incompleto e niente da rifare: protagonista «Iscrizione accettata! Ora completa
  // il fascicolo», sotto «Ti mancano X» con le voci in righe, il tocco apre dritto la voce. Con una cosa rimandata
  // resta «Una cosa da sistemare» di sempre (la protagonista è quella).
  const homeState = useMemo(() => homeDossierState(dossierQuery.data), [dossierQuery.data]);
  const d981 = homeState && !homeState.redo && fixes.length === 0 && homeState.missing.length > 0 ? homeState : null;
  const many = fixes.length > 1;
  const header = d981
    ? { title: 'Iscrizione accettata!\nOra completa il fascicolo', line: '' }
    : fixes.length > 0
      ? { title: many ? 'Alcune cose da sistemare' : 'Una cosa da sistemare', line: `${who} ti chiede di ${many ? 'rifarle' : 'rifarla'}.` }
      : approved
        ? {
            title: firstName ? `Sei dei nostri, ${firstName}` : 'Sei dei nostri',
            // Fascicolo riaperto e ricaricato (in verifica): «approvato» non si dice, la card dice cosa succede.
            line: `${dossier ? '' : 'Il tuo fascicolo è approvato. '}${who} ti dice presto da dove cominci: teoria o guide.`,
          }
        : {
            title: firstName ? `Ci siamo quasi, ${firstName}` : 'Ci siamo quasi',
            line: !dossier
              ? `${who} deve solo attivare il tuo accesso. Ti avvisiamo appena è pronto.`
              : dossier.items.some((i) => i.state === 'todo')
                ? 'Prima tocca a te: completa il fascicolo.'
                : 'La tua parte è fatta. Ti avvisiamo appena si comincia.',
          };
  // Il percorso: «Sei qui» e basta, finché c'è qualcosa in sospeso; «tra poco si comincia» solo a fascicolo approvato e chiuso.
  const hereLine = approved && fixes.length === 0 && !dossier ? 'Sei qui: tra poco si comincia' : 'Sei qui';
  // Fascicolo approvato e chiuso, niente da rifare: la stessa home con la riga-card «Completo»
  // (piano 009, fase 8: via la home «calda» clay con la copertina).
  const doneDossier = approved && !dossier && fixes.length === 0;

  // Piano 004, fase 4: la cornice della Home pratica. Niente capsula (non c'è
  // niente da cercare: tocca all'autoscuola); a destra il volto che apre il
  // profilo (in attesa non c'è la tab). Protagonista la card dell'iscrizione,
  // sotto il fascicolo di reg-966 com'era e il percorso a righe.
  return (
    <HomeFrame
      entry={null}
      side={
        <PressableScale
          onPress={() => router.push('/(tabs)/home/profilo')}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Il tuo profilo"
          testID="awaiting-profile"
        >
          <Face userId={user?.id} name={user?.name?.trim() || user?.email?.split('@')[0] || 'Account'} size={ab(40)} />
        </PressableScale>
      }
      refreshing={refreshing}
      onRefresh={async () => {
        setRefreshing(true);
        try {
          await dossierQuery.refetch();
        } finally {
          setRefreshing(false);
        }
      }}
      testID="awaiting-home"
    >
      <Cascade fast>
        <CascadeItem index={0}>
          {/* Anteprima 009 iscrizione/11: la card dell'iscrizione col logo accanto al nome e l'icona 72 nuda. */}
          <View style={s.card} testID="awaiting-hero">
            <View style={s.cardText}>
              <View style={s.cardLabelRow}>
                {school ? (
                  <SchoolMark name={school} logoUrl={company?.logoUrl ?? null} size={ab(16)} />
                ) : (
                  <Ionicons name={fixes.length > 0 ? 'alert-circle-outline' : 'time-outline'} size={ab(14)} color={V2.ink2} />
                )}
                <Text style={s.cardLabel} numberOfLines={1}>
                  {d981 ? school ?? 'Iscrizione' : school ? `Iscrizione · ${school}` : 'Iscrizione'}
                </Text>
              </View>
              <Text style={s.cardTitle} numberOfLines={2}>
                {header.title}
              </Text>
            </View>
            <Image source={d981 ? VITA_ART.iscrizione : fixes.length > 0 ? FIX_ART : VITA_ART.edificio} style={s.cardArt} resizeMode="contain" accessibilityIgnoresInvertColors />
          </View>
          {header.line ? <Text style={[homeStyles.note, s.note]}>{header.line}</Text> : null}
        </CascadeItem>
        {/* Fascicolo (da completare o completato): card condizionale (Tiziano 16/12/2026), niente skeleton; se
            arriva dopo il resto cresce in 250 ms ed entra in dissolvenza (`GrowIn`), il margine sta dentro. */}
        {d981 ? (
          <CascadeItem index={1} style={homeStyles.section}>
            <SectionHeader title={missingTitle(d981.missing.length)} />
            <View style={homeStyles.pad}>
              <DossierList>
                {d981.missing.map((m) => (
                  <DossierRow
                    key={m.key}
                    icon={dossierStepIcon(m.step)}
                    title={m.label}
                    value="Da fare"
                    strong
                    onPress={() => router.push(dossierStepRoute(m.step) as never)}
                    testID={`awaiting-missing-${m.step}`}
                  />
                ))}
              </DossierList>
            </View>
          </CascadeItem>
        ) : (
        <CascadeItem index={1}>
          <GrowIn show={!!dossier || !!doneDossier}>
            <View style={s.v2dossier}>
              {dossier ? (
                <>
                  <DossierHomeEntry dossier={dossier} bare />
                  {/* REG-865: chi è passato dal cancello ha già avuto il via sul fascicolo; con una cosa da rifare la card è una sola. */}
                  {approved || fixes.length > 0 ? null : (
                    <View style={s.schoolRow}>
                      <DossierSchoolCard school={school ?? null} onPress={() => router.push('/(tabs)/home/fascicolo')} />
                    </View>
                  )}
                </>
              ) : doneDossier ? (
                <DossierDoneCard onPress={() => router.push('/(tabs)/home/fascicolo')} />
              ) : null}
            </View>
          </GrowIn>
        </CascadeItem>
        )}
        <CascadeItem index={2} style={homeStyles.section}>
          {/* Piano allievi/005: un pezzo di filo già aperto (le due fatte e la prima che viene), «›» apre il foglio.
              Senza timeline (endpoint non ancora in produzione) restano le quattro righe di prima. */}
          {timeline.data ? (
            <TimelineHomeSection padStyle={homeStyles.pad} />
          ) : (
          <>
          <SectionHeader title="Il tuo percorso" />
          <View style={homeStyles.pad}>
            {STEPS.map((step, i) => (
              <View key={step.key} style={s.stepRow} accessible accessibilityLabel={`${step.title}, ${i === 0 ? hereLine : step.later}`}>
                <View style={[s.stepArt, i !== 0 && s.stepLater]}>
                  <Image source={step.art} style={iconFit(step.art, ab(44), ab(50))} resizeMode="contain" accessibilityIgnoresInvertColors />
                </View>
                <View style={s.stepText}>
                  <Text style={[s.stepTitle, i !== 0 && s.stepTitleLater]}>{step.title}</Text>
                  <Text style={s.stepSub} numberOfLines={2}>
                    {i === 0 ? hereLine : step.later}
                  </Text>
                </View>
              </View>
            ))}
          </View>
          </>
          )}
        </CascadeItem>
        <CascadeItem index={3} style={s.v2exit}>
          <OnboardingExit />
        </CascadeItem>
      </Cascade>
    </HomeFrame>
  );
};

const s = StyleSheet.create({
  card: {
    marginHorizontal: V2_GUTTER,
    borderRadius: ab(20),
    backgroundColor: V2.bg,
    padding: ab(20),
    flexDirection: 'row',
    alignItems: 'center',
    gap: ab(12),
    ...V2_SHADOW.card,
  },
  cardText: { flex: 1, minWidth: 0 },
  cardLabelRow: { flexDirection: 'row', alignItems: 'center', gap: ab(6) },
  cardLabel: { fontFamily: V2_FONT.regular, fontSize: ab(13), lineHeight: ab(18), color: V2.ink2, flexShrink: 1 },
  cardTitle: { fontFamily: V2_FONT.semibold, fontSize: ab(18), lineHeight: ab(24), color: V2.ink, letterSpacing: -0.2, marginTop: ab(4) },
  cardArt: { width: ab(72), height: ab(72) },
  note: { fontSize: ab(14), lineHeight: ab(20) },
  schoolRow: { marginTop: 20 },
  // Anteprima 009 iscrizione/11: riga-card a 22 dalla frase grigia.
  v2dossier: { marginTop: ab(22), paddingHorizontal: V2_GUTTER },
  v2exit: { marginTop: ab(28), paddingHorizontal: V2_GUTTER },
  // Righe del percorso alte 76 (riquadro 56, icona 44), come le miniature della Home allievo.
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: ab(16), paddingVertical: ab(10) },
  stepArt: { width: ab(56), height: ab(56), borderRadius: ab(12), backgroundColor: '#F7F7F7', alignItems: 'center', justifyContent: 'center' },
  stepLater: { opacity: 0.45 },
  stepImg: { width: ab(44), height: ab(44) },
  stepText: { flex: 1, minWidth: 0 },
  stepTitle: { ...V2_TYPE.body, fontFamily: V2_FONT.regular },
  stepTitleLater: { color: V2.ink2 },
  stepSub: { ...V2_TYPE.meta, marginTop: 2 },
});
