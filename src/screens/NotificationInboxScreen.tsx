import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { iconFit } from '../components/v2/iconFit';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, interpolate, interpolateColor, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useSession } from '../context/SessionContext';
import { queryKeys } from '../hooks/queries/queryKeys';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { notificationEvents } from '../services/notificationEvents';
import { useFixDossier, useOpenDossierRequest } from '../components/fascicolo/DossierHomeEntry';
import { ACTIVATED_TITLE, activatedNotificationBody, redoNotificationBody, redoNotificationTitle } from '../fascicolo/requests';
import {
  loadInbox,
  saveInbox,
  markRead as storeMarkRead,
  markAllRead as storeMarkAllRead,
  dismissItem as storeDismissItem,
} from '../services/notificationStore';
import { NotificationItem, PersistedNotification } from '../types/notifications';
import type { StudentDossierPayload } from '../types/regloApi';
import { V2, V2_TYPE, ab } from '../theme/v2';
import { V2_FONT } from '../theme/fonts';
import { Cascade, CascadeItem, Face, IconButton, PushPage, SkNoticeRow, SkSectionTitle, SwipeToDelete, useCollapse, type Collapse } from '../components/v2';
import { MORALE_ART } from '../theme/moraleArt';
import { formatDay, formatTime } from '../utils/date';
import { EXAM_TIME_TBD_SHORT } from '../utils/examTime';
import { lessonEditedBody } from '../utils/lessonEdited';
import { openEditedLesson } from '../utils/openEditedLesson';
import { openPassaguida, openUpcomingLessons } from '../utils/openPassaguida';
import { pathNoun } from '../utils/license';
import { asExamKind, examLabel, examNounFor } from '../utils/examKind';
import { examFailedTitle, openExamFromNotification } from '../utils/examNotification';

/** REG-1005: l'unica icona dell'esame in tutta l'app (design-system §1.6). */
const EXAM_ART = require('../../assets/vita/esame.png');
// Esame di guida (anche le notizie di prima senza `examKind`): la strada d'esame, Tiziano 27/12/2026.
const DRIVING_EXAM_ART = require('../../assets/vita/esame-guida.png');
// Larga e bassa: si allarga nel tondo quanto la postazione è alta.
const DRIVING_EXAM_FIT = iconFit(DRIVING_EXAM_ART, ab(34), ab(40));

/** Le notizie che parlano di un esame: hanno l'icona dell'esame al posto del volto. */
function isExamNotice(item: PersistedNotification): boolean {
  switch (item.kind) {
    case 'exam_scheduled':
    case 'exam_failed':
    case 'theory_exam_countdown':
      return true;
    case 'appointment_rescheduled':
    case 'appointment_cancelled':
      return item.data?.isExam === true;
    default:
      return false;
  }
}

/** REG-1005: «Esame di teoria» / «Esame di guida»; senza `examKind` (posta di prima) «Esame». */
const examWord = (kind: unknown) => (kind === 'theory' || kind === 'driving' ? examLabel(kind) : 'Esame');

const getTitle = (item: PersistedNotification): string => {
  switch (item.kind) {
    case 'waitlist':
      return 'Slot liberato';
    case 'group_lesson_invite':
      return 'Guida di gruppo disponibile';
    case 'swap':
      return `${item.data.requestingStudentName} lascia una guida`;
    case 'confirmation':
      return `${item.data.acceptedByName} ha preso la tua guida`;
    case 'available_slots':
      return 'Guide disponibili';
    case 'holiday_declared':
      return 'Giorno festivo';
    case 'weekly_absence':
      return `${item.data.studentName ?? 'Un allievo'} assente`;
    // REG-742: avviso all'istruttore, il volto dell'allievo sta a sinistra.
    case 'student_booked':
      return item.data.isGroupLesson
        ? `${item.data.studentName} si è iscritto`
        : `${item.data.studentName} ha prenotato`;
    // Piano titolare/001 fase 4: la campanella del titolare (annullamenti degli allievi).
    case 'student_cancellation':
      return `${item.data.studentName} ha annullato`;
    // REG-830: un collega ha salvato una mia guida.
    case 'lesson_edited_by_colleague':
      return `Guida di ${item.data.studentName} modificata`;
    case 'sick_leave_cancelled':
      return 'Guida cancellata';
    // REG-604: lo stesso kind serve guide ed esami — il payload dice quale.
    // REG-1005: con `examKind` si dice quale esame; senza (posta di prima) resta «Esame».
    case 'appointment_rescheduled':
      return item.data.isExam ? `${examWord(item.data.examKind)} spostato` : 'Guida spostata';
    case 'appointment_cancelled':
      return item.data.isExam ? `${examWord(item.data.examKind)} annullato` : 'Guida annullata';
    case 'availability_published':
      return 'Disponibilità pubblicate';
    case 'appointment_location_changed':
      return item.data.isExam ? "Luogo dell'esame aggiornato" : 'Luogo guida aggiornato';
    case 'theory_exam_countdown':
      return item.data.offsetDays === 1
        ? 'Esame teoria domani'
        : `Esame teoria fra ${item.data.offsetDays} giorni`;
    case 'theory_quiz_inactivity':
      return 'Riprendi lo studio';
    case 'fascicolo_redo':
      // Piano 018: «Una cosa da caricare» se la segreteria chiede una voce che manca (`requestKind: missing`).
      return redoNotificationTitle(item.data);
    case 'fascicolo_activated':
      return ACTIVATED_TITLE;
    case 'fascicolo_approved':
      return 'Fascicolo approvato';
    case 'fascicolo_revoked':
      return 'Accesso sospeso';
    case 'license_path_started':
      return item.data.licenseCategory
        ? `Nuovo percorso: ${pathNoun(String(item.data.licenseCategory))}`
        : 'Nuovo percorso avviato';
    case 'student_phase_change':
      switch (item.data.toPhase) {
        case 'TEORIA':
          return 'Il tuo percorso è attivo!';
        case 'PRATICA':
          return 'Hai il foglio rosa!';
        case 'PATENTATO':
          return 'Sei patentato!';
        default:
          return 'Fase aggiornata';
      }
    case 'exam_ready_nudge':
      return item.data.count === 1
        ? "1 allievo pronto per l'esame"
        : `${item.data.count} allievi pronti per l'esame`;
    case 'exam_scheduled':
      if (item.data.reason === 'time_set') {
        return item.data.examKind ? `Orario dell'${examNounFor(item.data.examKind)} definito` : "Orario dell'esame definito";
      }
      return `${examWord(item.data.examKind)} fissato`;
    case 'exam_failed':
      return examFailedTitle(asExamKind(item.data.examKind));
    // REG-758: più guide fissate di fila arrivano in un avviso solo.
    case 'appointment_created':
      if (item.data.count > 1) return `${item.data.count} guide fissate`;
      return item.data.isGroupLesson ? 'Guida di gruppo fissata' : 'Guida fissata';
  }
};

/**
 * REG-604: «mer 14 ott · 09:00», oppure «mer 14 ott · orario da definire» per
 * l'esame di cui l'autoscuola non ha ancora fissato l'ora.
 *
 * `timeSet` manca sulle notifiche già in posta da prima del rilascio: in quel
 * caso si comporta come sempre e scrive l'ora.
 */
const whenLabel = (data: { startsAt: string; isExam?: boolean; timeSet?: boolean }) => {
  const giorno = formatDay(data.startsAt);
  if (data.isExam && data.timeSet === false) return `${giorno} · ${EXAM_TIME_TBD_SHORT}`;
  return `${giorno} · ${formatTime(data.startsAt)}`;
};

const getSubtitle = (item: PersistedNotification): string => {
  switch (item.kind) {
    case 'waitlist':
      return `${formatDay(item.data.slot.startsAt)} · ${formatTime(item.data.slot.startsAt)}`;
    case 'group_lesson_invite':
      return `${formatDay(item.data.startsAt)} · ${formatTime(item.data.startsAt)}`;
    case 'swap':
      return `${formatDay(item.data.appointment.startsAt)} · ${formatTime(item.data.appointment.startsAt)}`;
    case 'confirmation':
      return `${item.data.appointmentDate} alle ${item.data.appointmentTime}`;
    case 'available_slots':
      return formatDay(`${item.data.date}T00:00:00Z`);
    case 'holiday_declared':
      return formatDay(`${item.data.date}T00:00:00Z`);
    case 'weekly_absence':
      return `Settimana del ${formatDay(`${item.data.weekStart}T00:00:00Z`)}`;
    case 'sick_leave_cancelled':
      return `Istruttore ${item.data.instructorName ?? ''} in malattia`;
    // REG-604: l'orario si scrive solo se è stato definito. Un esame senza
    // orario porta la mezzanotte segnaposto, e qui diceva «· 00:00».
    case 'appointment_rescheduled': {
      const quando = whenLabel(item.data);
      return item.data.isExam ? `Esame spostato al ${quando}` : `Spostata al ${quando}`;
    }
    case 'appointment_cancelled':
      return whenLabel(item.data);
    case 'availability_published':
      return `Settimana del ${formatDay(`${item.data.weekStart}T00:00:00Z`)}`;
    case 'appointment_location_changed':
      return `${formatDay(item.data.startsAt)} · ${item.data.newLocationName}`;
    case 'exam_scheduled':
      return whenLabel({ ...item.data, isExam: true });
    case 'exam_failed':
      return item.data.startsAt ? `Esame del ${formatDay(item.data.startsAt)}` : '';
    case 'appointment_created':
      return item.data.count > 1 ? `La prima: ${whenLabel(item.data)}` : whenLabel(item.data);
    case 'student_booked':
      return item.data.isGroupLesson
        ? `Guida di gruppo · ${whenLabel(item.data)}`
        : whenLabel(item.data);
    case 'student_cancellation':
      return item.data.instructorName
        ? `${whenLabel(item.data)} · ${item.data.instructorName}`
        : whenLabel(item.data);
    case 'lesson_edited_by_colleague':
      return lessonEditedBody(item.data);
    case 'theory_exam_countdown':
      return item.data.theoryExamAt
        ? `Esame il ${formatDay(item.data.theoryExamAt)}`
        : 'Continua a esercitarti';
    case 'theory_quiz_inactivity':
      return `Sono ${item.data.inactiveDays} giorni che non studi`;
    case 'fascicolo_redo':
      // La frase pronta del server («Foto da rifare: il viso non si vede bene. …», «Foto da caricare. …»).
      return redoNotificationBody(item.data);
    case 'fascicolo_activated':
      return activatedNotificationBody(item.data);
    case 'fascicolo_approved':
      // REG-981: il via a fascicolo incompleto (solo dalla push: nel recupero non c'è).
      return item.data?.incomplete
        ? "Puoi entrare nell'app. Nel fascicolo manca ancora qualcosa: lo trovi in home."
        : "L'autoscuola ha approvato il tuo fascicolo.";
    case 'fascicolo_revoked':
      return "L'autoscuola ha sospeso il tuo accesso: completa il fascicolo per rientrare.";
    case 'license_path_started':
      return "L'autoscuola ha avviato il tuo nuovo percorso. Puoi prenotare le guide.";
    case 'student_phase_change':
      switch (item.data.toPhase) {
        case 'TEORIA':
          return "L'autoscuola ti ha attivato. Inizia a studiare!";
        case 'PRATICA':
          return 'Puoi prenotare le tue prime guide.';
        case 'PATENTATO':
          return 'Hai concluso il percorso. Complimenti!';
        default:
          return '';
      }
    case 'exam_ready_nudge':
      return 'Pronti da oltre 2 settimane, esame non ancora in agenda';
  }
};

// Le notifiche della Passaguida (`swap`, `confirmation`) aprono la tab o la
// guida, vedi `handleTap`. Gli altri tipi interattivi aprono ancora il loro
// cassetto (da togliere piano piano).
const opensDrawer = (kind: PersistedNotification['kind']): boolean =>
  kind === 'waitlist' || kind === 'available_slots';

// Group-lesson invites open a dedicated join screen (like the "Scambi" section),
// not the overlay drawer.
const opensGroupLessonInvites = (kind: PersistedNotification['kind']): boolean =>
  kind === 'group_lesson_invite';

/* ── Giorni ── */

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** «Oggi», «Ieri», poi «Lunedì 26 ottobre». */
const dayLabel = (iso: string): string => {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (dayKey(d) === dayKey(today)) return 'Oggi';
  if (dayKey(d) === dayKey(yesterday)) return 'Ieri';
  const label = d.toLocaleDateString('it-IT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(d.getFullYear() !== today.getFullYear() ? { year: 'numeric' } : null),
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
};

/** Le notifiche (già in ordine, dalla più recente) divise per giorno. */
const groupByDay = (list: PersistedNotification[]) => {
  const groups: { key: string; title: string; items: PersistedNotification[] }[] = [];
  for (const item of list) {
    const key = dayKey(new Date(item.receivedAt));
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.items.push(item);
    else groups.push({ key, title: dayLabel(item.receivedAt), items: [item] });
  }
  return groups;
};

/* ── Swipeable Card ── */

type CardProps = {
  item: PersistedNotification;
  /** Posto nell'entrata a cascata (piano 013): la riga porta i suoi ossi. */
  index: number;
  /** Stabili (useCallback): la riga è memo e non si ridisegna a ogni cambio. */
  onTap: (item: PersistedNotification) => void;
  onDismiss: (id: string) => void;
  /** Ultima riga del giorno: cancellandola si chiude il giorno intero (titolo compreso). */
  collapseGroup?: Collapse;
};

/**
 * La persona di cui parla la notifica (REG-639 «vita»): il suo volto sta a
 * sinistra della riga. Solo dove c'è davvero una persona; le altre righe
 * restano di solo testo (niente icone decorative).
 */
function personOf(item: NotificationItem): { userId: string | null; name: string } | null {
  switch (item.kind) {
    case 'swap':
      return { userId: item.data.requestingStudentId, name: item.data.requestingStudentName };
    case 'confirmation':
      return item.data.acceptedByName ? { userId: null, name: item.data.acceptedByName } : null;
    case 'weekly_absence':
      return item.data.studentName ? { userId: item.data.studentId, name: item.data.studentName } : null;
    case 'student_booked':
    case 'student_cancellation':
      return { userId: item.data.studentId, name: item.data.studentName };
    case 'lesson_edited_by_colleague':
      return { userId: item.data.studentId, name: item.data.studentName };
    default:
      return null;
  }
}

/**
 * Riga di notifica — v2 (fase Agenda-N, 13/12/2026), come i messaggi di
 * Airbnb: volto 48 se c'è una persona, titolo 16, sotto il dettaglio 14
 * grigio, ora a destra in grigio. Da leggere = titolo 600 #222; letta =
 * titolo 400 grigio. Niente card, niente puntini. Scorri a sinistra = elimina (`SwipeToDelete`, piano 022 J:
 * il gesto orizzontale vince sul tocco, la riga esce e lo spazio si chiude sul thread UI, poi esce dai dati).
 */
const NotificationCard = React.memo(({ item, index, onTap, onDismiss, collapseGroup }: CardProps) => {
  // Da leggere → letta (Tiziano 14/12/2026): niente scatti. 0 = da leggere, 1 = letta; titolo nero 600 e titolo
  // grigio 400 sovrapposti si incrociano, il volto sfuma al 60 %. 240 ms, uscita morbida, niente overshoot.
  const readSV = useSharedValue(item.read ? 1 : 0);
  useEffect(() => {
    readSV.value = withTiming(item.read ? 1 : 0, READ_TIMING);
  }, [item.read, readSV]);
  // Piano 011 (16/12/2026), misurato sui fotogrammi: prima il titolo 600 passa da nero a grigio (solo colore, una
  // scritta sola), poi grigio su grigio si scambia col 400. Con le due dissolvenze staccate il titolo passava per il
  // bianco (lampo); sovrapposte da nere si vedevano due scritte sfasate (i pesi hanno larghezze diverse).
  const unreadTitle = useAnimatedStyle(() => ({
    color: interpolateColor(readSV.value, [0, 0.55], [V2.ink, V2.ink2]),
    opacity: interpolate(readSV.value, [0.5, 1], [1, 0], 'clamp'),
  }));
  const readTitle = useAnimatedStyle(() => ({ opacity: interpolate(readSV.value, [0.45, 0.9], [0, 1], 'clamp') }));
  const faceStyle = useAnimatedStyle(() => ({ opacity: 1 - 0.4 * readSV.value }));

  const handleDelete = useCallback(() => onDismiss(item.id), [onDismiss, item.id]);
  const handlePress = useCallback(() => onTap(item), [onTap, item]);

  const title = getTitle(item);
  const subtitle = getSubtitle(item);
  // Il `kind` di una riga salvata è uno di quelli di `NotificationItem` (con 26 tipi TypeScript non lo verifica da solo).
  const person = personOf(item as NotificationItem);
  // REG-1005: le notizie d'esame hanno l'icona dell'esame al posto del volto, così il testo si allinea alle righe sotto.
  const examArt = !person && isExamNotice(item);
  // REG-830: «Guida di … modificata» è una frase intera (chi, cosa, quale
  // guida): tagliata non dice niente, quindi ha una riga in più.
  const roomy = item.kind === 'lesson_edited_by_colleague';

  return (
    <SwipeToDelete
      onPress={handlePress}
      onDelete={handleDelete}
      collapseGroup={collapseGroup}
      testID="inbox-row"
      accessibilityLabel={`${item.read ? '' : 'Da leggere. '}${title}${subtitle ? `, ${subtitle}` : ''}`}
    >
        <CascadeItem index={index} bones={<SkNoticeRow i={index} face={!!person || examArt} lines={subtitle ? 1 : 0} />}>
        <View style={styles.row}>
          {person ? (
            <Animated.View style={faceStyle}>
              <Face userId={person.userId} name={person.name} size={ab(48)} />
            </Animated.View>
          ) : examArt ? (
            <Animated.View style={[styles.art, faceStyle]}>
              <Image source={asExamKind(item.data?.examKind) === 'theory' ? EXAM_ART : DRIVING_EXAM_ART} style={asExamKind(item.data?.examKind) === 'theory' ? styles.artImg : DRIVING_EXAM_FIT} contentFit="contain" />
            </Animated.View>
          ) : null}
          <View style={styles.rowMain}>
            <View>
              <Animated.Text style={[styles.rowTitle, unreadTitle]} numberOfLines={roomy ? 2 : 1}>
                {title}
              </Animated.Text>
              <Animated.Text style={[styles.rowTitle, styles.rowTitleRead, styles.titleOver, readTitle]} numberOfLines={roomy ? 2 : 1}>
                {title}
              </Animated.Text>
            </View>
            {subtitle ? (
              <Text style={styles.rowSub} numberOfLines={roomy ? 3 : 2}>
                {subtitle}
              </Text>
            ) : null}
          </View>
          <Text style={styles.rowTime}>{formatTime(item.receivedAt)}</Text>
        </View>
        </CascadeItem>
    </SwipeToDelete>
  );
});

// Da leggere → letta (piano 007). Curva simmetrica: con easeOut il 60 % della corsa passava nei primi 60 ms e
// sembrava uno scatto.
const READ_TIMING = { duration: 280, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.Never };

type DayGroup = { key: string; title: string; items: PersistedNotification[] };

/** Spazio sopra il primo giorno e fra un giorno e l'altro (anche quello si chiude quando il giorno se ne va). */
const FIRST_SECTION_TOP = ab(24);
const SECTION_TOP = ab(32);

/** Un giorno = una sezione con la sua lista clay (l'ombra sta sulla lista, non sulle righe). */
const DaySection = React.memo(function DaySection({
  group,
  first,
  start,
  onTap,
  onDismiss,
}: {
  group: DayGroup;
  first: boolean;
  /** Indice in cascata della prima riga del giorno (il titolo sta subito prima). */
  start: number;
  onTap: (item: PersistedNotification) => void;
  onDismiss: (id: string) => void;
}) {
  // Cancellata l'ultima riga del giorno, si chiude il giorno intero (titolo e margine sopra) in una corsa sola.
  const section = useCollapse(first ? FIRST_SECTION_TOP : SECTION_TOP);
  const alone = group.items.length === 1;
  return (
    <Animated.View style={section.style} onLayout={section.onLayout}>
      <CascadeItem index={start} bones={<SkSectionTitle w={110} />}>
        <Text style={styles.sectionTitle} accessibilityRole="header">{group.title}</Text>
      </CascadeItem>
      {group.items.map((item, i) => (
        <NotificationCard
          key={item.id}
          item={item}
          index={start + 1 + i}
          onTap={onTap}
          onDismiss={onDismiss}
          collapseGroup={alone ? section.collapse : undefined}
        />
      ))}
    </Animated.View>
  );
});


/* ── Screen ── */

export const NotificationInboxScreen = ({ asTab = false }: { asTab?: boolean } = {}) => {
  const router = useRouter();
  const [items, setItems] = useState<PersistedNotification[]>([]);
  // Finché l'archivio (SecureStore) non è letto si vede lo skeleton, mai «Nessuna notifica» per un attimo.
  const [loaded, setLoaded] = useState(false);
  const itemsRef = useRef<PersistedNotification[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const updateItems = useCallback((newItems: PersistedNotification[]) => {
    const sorted = newItems.sort((a, b) => new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime());
    itemsRef.current = sorted;
    setItems(sorted);
  }, []);

  const reload = useCallback(async () => {
    const inbox = await loadInbox();
    updateItems(inbox);
    setLoaded(true);
  }, [updateItems]);

  useEffect(() => {
    reload();
  }, [reload]);

  useEffect(() => {
    return notificationEvents.onInboxUpdated(() => {
      reload();
    });
  }, [reload]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    notificationEvents.requestRefresh();
    setTimeout(async () => {
      await reload();
      setRefreshing(false);
    }, 1500);
  }, [reload]);

  const fixDossier = useFixDossier();
  const openRequest = useOpenDossierRequest();
  const queryClient = useQueryClient();
  const { activeCompanyId } = useSession();
  const handleTap = useCallback(
    async (item: PersistedNotification) => {
      const updated = storeMarkRead(itemsRef.current, item.id);
      updateItems(updated);
      await saveInbox(updated);
      notificationEvents.emitInboxUpdated();

      // Piano 008: un compagno lascia una guida → Passaguida su «Prendi» col
      // foglio di quella guida; un compagno ha preso la tua → Guide «In programma».
      if (item.kind === 'swap') {
        openPassaguida(router, { view: 'prendi', offerId: item.data.id });
        return;
      }
      if (item.kind === 'confirmation') {
        openUpcomingLessons(router);
        return;
      }

      // REG-865: «Una cosa da rifare» apre i passi rimandati, in fila. Se nel fascicolo in cache non c'è più
      // niente da rifare (già rifatto) si apre «Il tuo fascicolo», dove si vede a che punto è; se il fascicolo per
      // l'app è spento (già iscritto «da non disturbare») si resta qui. Mai il percorso che si richiude (26/12/2026).
      if (item.kind === 'fascicolo_redo') {
        // Piano 018: con le sole richieste della segreteria si va dritti al passo (o alla Home se è già fatto).
        if (openRequest(item.data)) return;
        if (fixDossier()) return;
        const cached = queryClient.getQueryData<StudentDossierPayload>(queryKeys.studentDossier(activeCompanyId));
        if (cached?.enabled) router.push('/(tabs)/home/fascicolo');
        return;
      }

      // REG-981: il via (anche a fascicolo incompleto) porta alla home, dove si vede cosa manca; il via tolto
      // rilegge il fascicolo e il cancello porta alla schermata di blocco.
      // Piano 018: «Completa il tuo fascicolo» porta alla Home, dove c'è la card.
      if (item.kind === 'fascicolo_approved' || item.kind === 'fascicolo_revoked' || item.kind === 'fascicolo_activated') {
        void queryClient.invalidateQueries({ queryKey: queryKeys.studentDossier(activeCompanyId) });
        router.navigate('/(tabs)/home');
        return;
      }

      // REG-1005: esame respinto → il dettaglio di quell'esame.
      if (item.kind === 'exam_failed') {
        openExamFromNotification(router, queryClient, item.data?.appointmentId);
        return;
      }

      // REG-830: si apre il foglio di QUELLA guida (dalla scheda dell'allievo).
      if (item.kind === 'lesson_edited_by_colleague') {
        openEditedLesson(router, item.data);
        return;
      }

      // Piano titolare/001 fase 4: l'annullamento di un allievo apre la sua scheda (la guida non c'è più).
      if (item.kind === 'student_cancellation') {
        if (item.data?.studentId) {
          router.push({
            pathname: '/(tabs)/notes/[studentId]',
            params: { studentId: item.data.studentId, name: item.data.studentName ?? '' },
          } as never);
        }
        return;
      }

      if (opensGroupLessonInvites(item.kind)) {
        // Piano 016 fase 2: la pagina si apre su QUELLA guida (prima in lista), o dice che non c'è più.
        const d = (item.data ?? {}) as { groupLessonId?: string; startsAt?: string };
        const target = {
          pathname: '/(tabs)/home/group-lesson-invites' as const,
          params: d.groupLessonId ? { focus: d.groupLessonId, at: d.startsAt ?? '' } : {},
        };
        if (asTab) router.push(target);
        else router.replace(target);
        return;
      }

      if (opensDrawer(item.kind)) {
        const notifItem: NotificationItem = {
          kind: item.kind,
          id: item.id,
          data: item.data,
        } as NotificationItem;
        // On the tab the overlay shows globally — no route to pop.
        if (!asTab) router.back();
        setTimeout(() => {
          notificationEvents.emitOpenDrawer(notifItem);
        }, 350);
      }
    },
    [router, updateItems, asTab, fixDossier, queryClient, activeCompanyId],
  );

  const handleDismiss = useCallback(
    async (id: string) => {
      const updated = storeDismissItem(itemsRef.current, id);
      updateItems(updated);
      await saveInbox(updated);
      notificationEvents.emitInboxUpdated();
    },
    [updateItems],
  );

  const handleMarkAllRead = useCallback(async () => {
    const updated = storeMarkAllRead(itemsRef.current);
    updateItems(updated);
    await saveInbox(updated);
    notificationEvents.emitInboxUpdated();
  }, [updateItems]);

  const visibleItems = items.filter((i) => !i.dismissed);
  const hasUnread = visibleItems.some((i) => !i.read);

  const groups = useMemo(() => groupByDay(items.filter((i) => !i.dismissed)), [items]);
  // Indice in cascata del titolo di ogni giorno: titolo, poi le sue righe, poi il giorno dopo.
  const starts = useMemo(() => {
    let n = 0;
    return groups.map((g) => {
      const at = n;
      n += 1 + g.items.length;
      return at;
    });
  }, [groups]);

  // Il comando resta montato e svanisce in opacità (220 ms) insieme alle righe che diventano lette: niente uscita
  // che cambia il layout della barra (piano 011, 16/12/2026).
  const markAllSV = useSharedValue(hasUnread ? 1 : 0);
  useEffect(() => {
    markAllSV.value = withTiming(hasUnread ? 1 : 0, READ_TIMING);
  }, [hasUnread, markAllSV]);
  const markAllStyle = useAnimatedStyle(() => ({ opacity: markAllSV.value }));
  const markAll = visibleItems.length > 0 ? (
    <Animated.View style={markAllStyle} pointerEvents={hasUnread ? 'auto' : 'none'} accessibilityElementsHidden={!hasUnread}>
      <IconButton bare icon="checkmark-done" onPress={handleMarkAllRead} label="Segna tutte come lette" testID="inbox-mark-all" />
    </Animated.View>
  ) : null;
  return (
    <GestureHandlerRootView style={styles.root}>
      <PushPage
        title="Notifiche"
        right={markAll}
        noBack={asTab}
        testID="inbox-list"
        scrollProps={{
          refreshControl: <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={V2.ink} />,
        }}
      >
        {/* Skeleton (piano 013): ogni titolo e ogni riga portano i loro ossi; prima della lettura, un giorno di
            righe al posto della lista. Una dissolvenza di 200 ms a tab a fuoco. */}
        <Cascade fast={items.length > 0} pending={!loaded}>
          {!loaded ? (
            <CascadeItem
              index={0}
              bones={
                <View style={styles.firstSection}>
                  <SkSectionTitle w={110} style={styles.boneTitle} />
                  {[0, 1, 2, 3, 4].map((i) => (
                    <SkNoticeRow key={i} i={i} face={i % 2 === 0} />
                  ))}
                </View>
              }
            />
          ) : groups.length === 0 ? (
            <CascadeItem index={0} style={styles.empty}>
              <Image source={MORALE_ART.aeroplanino} style={styles.emptyArt} contentFit="contain" />
              <Text style={styles.emptyTitle}>Nessuna notifica</Text>
            </CascadeItem>
          ) : (
            groups.map((g, i) => (
              <DaySection key={g.key} group={g} first={i === 0} start={starts[i]} onTap={handleTap} onDismiss={handleDismiss} />
            ))
          )}
        </Cascade>
      </PushPage>
    </GestureHandlerRootView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },

  /* Lista */
  firstSection: { marginTop: FIRST_SECTION_TOP },
  sectionTitle: { ...V2_TYPE.sectionTitle, marginBottom: ab(4) },
  boneTitle: { marginBottom: ab(4) },
  row: { flexDirection: 'row', alignItems: 'center', gap: ab(16), paddingVertical: ab(12), minHeight: ab(72), backgroundColor: V2.bg },
  rowMain: { flex: 1, minWidth: 0 },
  // Stesso posto e stessa misura del volto (48), riquadro grigio tondo come le miniature delle righe-card.
  art: { width: ab(48), height: ab(48), borderRadius: 999, backgroundColor: '#F7F7F7', alignItems: 'center', justifyContent: 'center' },
  artImg: { width: ab(34), height: ab(34) },
  rowTitle: { ...V2_TYPE.rowTitle },
  rowTitleRead: { fontFamily: V2_FONT.regular, color: V2.ink2 },
  titleOver: { position: 'absolute', top: 0, left: 0, right: 0 },
  rowSub: { ...V2_TYPE.rowDetail, fontSize: ab(14), lineHeight: ab(18), marginTop: 3 },
  rowTime: { ...V2_TYPE.meta, alignSelf: 'flex-start', marginTop: 2 },

  /* Vuoto */
  empty: { paddingTop: ab(64), alignItems: 'center' },
  emptyArt: { width: ab(96), height: ab(96) },
  emptyTitle: { ...V2_TYPE.rowTitle, fontSize: ab(18), marginTop: ab(16) },
});
