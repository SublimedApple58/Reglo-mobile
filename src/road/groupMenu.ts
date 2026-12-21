import { ActionSheetIOS, Alert, Platform } from 'react-native';
import type { Router } from 'expo-router';
import type { RoadParticipant } from '../types/regloApi';
import type { InstructorMenuSpec } from '../components/schoolDay/InstructorMenu';
import { roadStore } from './roadStore';
import { roadNightNow, roadAlertStyle } from './night';
import { openGroupPagellino, participantLesson } from './pagellino';
import { openRoadNotes } from './roadNotes';
import { setRoadGroupParticipant } from './roadActions';
import { firstNameOf } from './group';
import { openActionPicker } from '../utils/actionPicker';

/**
 * REG-801 — le azioni sull'allievo in guida («⋯» in «Il gruppo»): Pagellino,
 * Nota, Ha finito. Foglio azioni nativo su iOS; su Android il foglio di scelta
 * v2 (`openActionPicker`), perché un Alert Android mostra al massimo 3 bottoni.
 */

/** Pagellino dell'allievo (stesso foglio, coi volti del gruppo in testa). */
export function openParticipantPagellino(router: Router, p: RoadParticipant, live: boolean, onSaved?: () => void) {
  openGroupPagellino(router, p.studentId, { showStayChip: live, onSaved });
}

/** Nota sulla guida dell'allievo (sul suo posto: la vede solo lui). */
export function openParticipantNotes(router: Router, p: RoadParticipant) {
  const st = roadStore.get();
  const lesson = st.summary?.lesson ?? st.session?.lesson;
  if (!lesson) return;
  void openRoadNotes(router, participantLesson(lesson, p));
}

/** «Ha finito»: conferma, poi il server chiude il suo resoconto a quell'ora. */
export function confirmParticipantLeft(p: RoadParticipant, onDone?: (ok: boolean) => void) {
  const first = firstNameOf(p.name);
  Alert.alert(
    `${first} ha finito?`,
    'Il suo resoconto si chiude adesso. La guida continua per gli altri.',
    [
      { text: 'Annulla', style: 'cancel' },
      { text: 'Ha finito', onPress: () => void setRoadGroupParticipant(p.appointmentId, 'left').then((ok) => onDone?.(ok)) },
    ],
    roadAlertStyle(),
  );
}

/**
 * Piano 020 fase 7c (tavola approvata da Tiziano il 18/12/2026): le stesse voci come menu nativo di iOS sulla riga
 * (`InstructorMenuTrigger`, come il menu degli istruttori in Agenda), con le icone a linea e senza «Annulla»: si
 * tocca fuori. Su Android il tocco resta `openParticipantMenu`.
 */
export function participantMenuSpec(router: Router, p: RoadParticipant, opts: { pagellino: boolean }): InstructorMenuSpec {
  return {
    title: '',
    actions: [
      ...(opts.pagellino
        ? [{ key: 'pagellino', title: 'Pagellino', icon: 'star' as const, onPress: () => openParticipantPagellino(router, p, true) }]
        : []),
      { key: 'nota', title: 'Nota', icon: 'pencil' as const, onPress: () => openParticipantNotes(router, p) },
      { key: 'fine', title: 'Ha finito', icon: 'flag' as const, onPress: () => confirmParticipantLeft(p) },
    ],
  };
}

export function openParticipantMenu(router: Router, p: RoadParticipant, opts: { pagellino: boolean }) {
  const items: Array<{ label: string; run: () => void }> = [
    ...(opts.pagellino ? [{ label: 'Pagellino', run: () => openParticipantPagellino(router, p, true) }] : []),
    { label: 'Nota', run: () => openParticipantNotes(router, p) },
    { label: 'Ha finito', run: () => confirmParticipantLeft(p) },
  ];
  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: p.name,
        options: [...items.map((i) => i.label), 'Annulla'],
        cancelButtonIndex: items.length,
        userInterfaceStyle: roadNightNow() ? 'dark' : 'light',
      },
      (i) => items[i]?.run(),
    );
    return;
  }
  // Android: foglio di scelta v2 nello stack di Road (un Alert mostrerebbe solo 3 bottoni e perderebbe «Pagellino»).
  openActionPicker(router, '/road', {
    title: p.name,
    actions: items.map((i) => ({ key: i.label, label: i.label, run: i.run })),
  });
}
