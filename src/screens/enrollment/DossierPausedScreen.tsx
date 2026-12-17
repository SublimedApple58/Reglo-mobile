import React, { useMemo } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, GrowIn, MomentBody, MomentPill, SectionHeader } from '../../components/v2';
import { DossierList, DossierRow } from '../../components/fascicolo/DossierParts';
import { dossierStepArt, dossierStepIcon } from '../../components/fascicolo/DossierHomeEntry';
import { useSession } from '../../context/SessionContext';
import type { PausedState } from '../../fascicolo/access';
import { useAppointments } from '../../hooks/queries/useAppointments';
import { studentHistoryParams } from '../../hooks/useStudentHistory';
import { isExamLesson, isUpcomingLesson } from '../../utils/studentLessons';
import { LessonRow } from '../allievoHome/PracticeHome';
import { VITA_ART } from '../../theme/vitaArt';
import { V2, V2_GUTTER, ab } from '../../theme/v2';

/** Le guide già prenotate che la schermata ricorda (le prossime due, come nell'anteprima approvata). */
const LESSONS_SHOWN = 2;

/**
 * REG-981 — «Blocca app»: la segreteria toglie il via (es. documento rimandato e mai rifatto). L'app resta
 * bloccata sul fascicolo finché non è a posto e non torna il via. Un momento calmo, UNA cosa principale: cosa sistemare (anteprime
 * 7 e 8 approvate da Tiziano il 17/12/2026).
 * - una voce: l'icona È la voce (la polaroid), il titolo dice cosa fare («Rifai la foto e riparti»), la riga
 *   dell'autoscuola (logo) dice chi ha bloccato l'app, la riga grigia la nota della segreteria o il motivo;
 *   la CTA fissa fa la cosa. Nessuna lista che la ripete.
 * - più voci: il timbro del fascicolo, «Sistema N cose e riparti», le voci in righe, la CTA apre la prima.
 * Sotto, «Le tue guide»: le guide prenotate restano (contratto REG-981), con le righe di «Prossime guide» della
 * home ma in sola lettura (da /iscrizione non si aprono le schede delle tab: l'AuthGate riporterebbe qui).
 */
export function DossierPausedScreen({
  state,
  onStart,
  onOpen,
  refreshing,
  onRefresh,
}: {
  state: PausedState;
  /** La CTA: tutte le voci, in fila. */
  onStart: () => void;
  /** Una riga: solo quella voce. */
  onOpen: (step: string) => void;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { user, companies, activeCompanyId, signOut } = useSession();
  const company = companies.find((c) => c.id === activeCompanyId);
  const one = state.items.length === 1 ? state.items[0] : null;

  // Stessa chiave della tab Guide (cache persistita): le guide ci sono dal primo fotogramma.
  const history = useAppointments(useMemo(() => studentHistoryParams(user?.id ?? null), [user?.id]));
  const lessons = useMemo(() => {
    const now = Date.now();
    return (history.data ?? [])
      .filter((l) => !isExamLesson(l) && isUpcomingLesson(l, now))
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
      .slice(0, LESSONS_SHOWN);
  }, [history.data]);

  // «Esci» diretto come nella sala d'attesa: un tocco, poi l'avviso di sistema.
  const exit = () =>
    Alert.alert("Esci dall'account", 'Vuoi davvero uscire?', [
      { text: 'Annulla', style: 'cancel' },
      { text: 'Esci', style: 'destructive', onPress: () => signOut().catch(() => undefined) },
    ]);

  return (
    <View style={[s.root, { paddingTop: insets.top }]} testID="dossier-paused">
      <View style={s.top}>
        <MomentPill label="Esci" onPress={exit} testID="paused-exit" />
      </View>
      <ScrollView
        contentContainerStyle={s.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={V2.ink3} />}
      >
        <MomentBody
          art={one ? dossierStepArt(one.step) : VITA_ART.iscrizione}
          title={state.title}
          school={company ? { name: company.name, logoUrl: company.logoUrl ?? null, after: ' ha bloccato l’app' } : null}
          line={state.line ?? undefined}
          style={s.moment}
        />
        {one ? null : (
          <View style={s.pad}>
            <DossierList>
              {state.items.map((it) => (
                <DossierRow
                  key={it.step}
                  icon={dossierStepIcon(it.step)}
                  title={it.title}
                  detail={it.detail}
                  onPress={() => onOpen(it.step)}
                  testID={`paused-item-${it.step}`}
                />
              ))}
            </DossierList>
          </View>
        )}
        {/* Card condizionale: niente skeleton, entra crescendo se le guide arrivano dopo (design-system §4.3). */}
        <GrowIn show={lessons.length > 0}>
          <View style={s.lessons}>
            <SectionHeader title="Le tue guide" />
            {lessons.map((l) => (
              <View key={l.id} style={s.lessonGap}>
                <LessonRow lesson={l} next={false} />
              </View>
            ))}
          </View>
        </GrowIn>
      </ScrollView>
      <View style={[s.foot, { paddingBottom: Math.max(insets.bottom, ab(16)) + ab(8) }]}>
        <Button label={state.cta} variant="brand" onPress={onStart} testID="paused-cta" />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  top: { height: ab(56), paddingHorizontal: V2_GUTTER, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' },
  scroll: { paddingBottom: ab(32) },
  moment: { flex: 0, paddingTop: ab(24), paddingBottom: ab(8) },
  pad: { paddingHorizontal: V2_GUTTER, marginTop: ab(16) },
  lessons: { marginTop: ab(40) },
  lessonGap: { marginBottom: ab(16) },
  foot: { paddingHorizontal: V2_GUTTER, paddingTop: ab(12), borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: V2.line, backgroundColor: V2.bg },
});
