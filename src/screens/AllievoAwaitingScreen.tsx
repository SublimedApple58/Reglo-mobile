import React, { useMemo } from 'react';
import { Image, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ClayList, ClayListRow, ClayPressable, Icon3D } from '../components/clay';
import { SessionFace } from '../components/ClayAccountParts';
import { useSession } from '../context/SessionContext';
import { CLAY } from '../theme/clay';
import { VITA_ART } from '../theme/vitaArt';
import { fadeIn } from './firstAccess/FirstAccessStepScreen';
import { OnboardingExit } from './onboarding/OnboardingExit';
import { useRouter } from 'expo-router';
import { useMyDossier } from '../hooks/queries/useMyDossier';
import { DossierHomeEntry, FIX_ART } from '../components/fascicolo/DossierHomeEntry';
import { dossierFixes, extraRedos } from '../fascicolo/redo';
import { DOSSIER_FADE, DossierSchoolCard } from '../components/fascicolo/DossierParts';
import { DossierDoneRow, WARM_HOME_COVER, WarmGreeting, WarmPathCard } from './allievoHome/WarmHome';

const NOTES_ART = require('../../assets/icons3d-ai/blocconote.png');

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
  { key: 'PRATICA', title: 'Foglio rosa', now: '', later: 'Cominci le guide', art: VITA_ART.volante },
  { key: 'PATENTATO', title: 'Patente', now: '', later: "L'esame di guida, e ci sei", art: VITA_ART.esame },
] as const;

export const AllievoAwaitingScreen: React.FC = () => {
  const { user, companies, activeCompanyId } = useSession();
  const insets = useSafeAreaInsets();
  const firstName = user?.name?.trim().split(/\s+/)[0] ?? '';
  const company = companies.find((c) => c.id === activeCompanyId);
  const school = company?.name;
  const { width } = useWindowDimensions();
  const router = useRouter();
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
  const many = fixes.length > 1;
  const header =
    fixes.length > 0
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
  // Piano 008, tavola 10 (approvata 11/12/2026): fascicolo approvato e chiuso,
  // niente da rifare → la home «calda» al posto di «Sei dei nostri». Solo col
  // modulo Gestionale (`approved` lo richiede); senza, la schermata è com'era.
  const warm = approved && !dossier && fixes.length === 0;

  if (warm) {
    // Copertina della tavola: 270 alta, `cover` a 50% 40% (il JPG è quadrato), sfuma nel bianco da 170 a 280.
    const coverTop = -(width - COVER_H) * 0.4;
    return (
      <View style={s.root}>
        <StatusBar style="dark" />
        <ScrollView
          contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}
          showsVerticalScrollIndicator={false}
          testID="awaiting-warm-home"
        >
          <View style={s.cover} pointerEvents="none">
            <Image
              source={WARM_HOME_COVER}
              style={{ position: 'absolute', left: 0, top: coverTop, width, height: width }}
              resizeMode="cover"
              accessibilityIgnoresInvertColors
            />
          </View>
          <LinearGradient
            pointerEvents="none"
            colors={['rgba(255,255,255,0)', '#FFFFFF', '#FFFFFF']}
            locations={[0, 0.85, 1]}
            style={s.coverFade}
          />
          <Animated.View entering={fadeIn} style={[s.warmContent, { paddingTop: insets.top + 4 }]}>
            <View style={s.faceRow}>
              <ClayPressable
                kind="small"
                onPress={() => router.push('/(tabs)/home/profilo')}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Il tuo profilo"
                testID="awaiting-profile"
              >
                <View style={s.face}>
                  <SessionFace user={user} size={44} />
                </View>
              </ClayPressable>
            </View>
            <View style={s.warmGreet}>
              <WarmGreeting name={firstName} school={school ?? null} logoUrl={company?.logoUrl ?? null} />
            </View>
            <WarmPathCard phase="AWAITING" />
            <DossierDoneRow onPress={() => router.push('/(tabs)/home/fascicolo')} />
            <View style={s.exit}>
              <OnboardingExit />
            </View>
          </Animated.View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={s.root}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={[s.content, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 120 }]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={fadeIn}>
          {/* REG-966: in attesa non c'è la tab Profilo; il volto in alto a
              destra (come l'account di iOS) apre lo stesso profilo. */}
          <View style={s.heroRow}>
            {/* Una sola illustrazione: l'avvertenza quando c'è da rifare, se no la sede. */}
            <Icon3D source={fixes.length > 0 ? FIX_ART : VITA_ART.edificio} size={64} />
            <ClayPressable
              kind="small"
              onPress={() => router.push('/(tabs)/home/profilo')}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Il tuo profilo"
              testID="awaiting-profile"
            >
              <SessionFace user={user} size={36} />
            </ClayPressable>
          </View>
          <Text style={s.title}>{header.title}</Text>
          <Text style={s.subtitle}>{header.line}</Text>

          {dossier ? (
            <Animated.View entering={DOSSIER_FADE} style={s.dossier}>
              <DossierHomeEntry dossier={dossier} bare />
              {/* REG-865: chi è passato dal cancello ha già avuto il via sul fascicolo; con una cosa da rifare la card è una sola. */}
              {approved || fixes.length > 0 ? null : (
                <View style={s.schoolRow}>
                  <DossierSchoolCard school={school ?? null} onPress={() => router.push('/(tabs)/home/fascicolo')} />
                </View>
              )}
            </Animated.View>
          ) : null}

          <Text style={s.section}>Il tuo percorso</Text>
          <ClayList>
            {STEPS.map((step, i) => (
              <ClayListRow
                key={step.key}
                leading={<Icon3D source={step.art} size={40} width={48} />}
                title={step.title}
                subtitle={i === 0 ? hereLine : step.later}
                dimmed={i !== 0}
                chevron={false}
              />
            ))}
          </ClayList>

          <View style={s.exit}>
            <OnboardingExit />
          </View>
        </Animated.View>
      </ScrollView>
    </View>
  );
};

const COVER_H = 270;

const s = StyleSheet.create({
  cover: { position: 'absolute', left: 0, right: 0, top: 0, height: COVER_H, overflow: 'hidden' },
  coverFade: { position: 'absolute', left: 0, right: 0, top: 170, height: 110 },
  warmContent: { paddingHorizontal: 24 },
  faceRow: { flexDirection: 'row', justifyContent: 'flex-end', marginRight: -4 },
  face: { borderRadius: 22, boxShadow: '0 0 0 2px #FFFFFF, 0 4px 10px -4px rgba(0,0,0,0.35)' },
  warmGreet: { marginTop: 130, marginHorizontal: -4 },
  root: { flex: 1, backgroundColor: CLAY.bg },
  content: { paddingHorizontal: 24 },
  heroRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 18 },
  title: { fontSize: 30, lineHeight: 36, fontWeight: '600', color: CLAY.ink, letterSpacing: -0.8 },
  subtitle: { fontSize: 16, lineHeight: 22, color: CLAY.ink3, marginTop: 8 },
  section: { fontSize: 17, fontWeight: '600', color: CLAY.ink, letterSpacing: -0.2, marginTop: 34, marginBottom: 12, paddingHorizontal: 2 },
  exit: { marginTop: 28 },
  dossier: { marginTop: 28 },
  schoolRow: { marginTop: 20 },
});
