import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, SharedValue } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSession } from '../context/SessionContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ClayLargeTitle, ClayLargeTitleScroll, ClayNavBar, useLargeTitleScroll } from '../components/ClayLargeTitle';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import { notificationEvents } from '../services/notificationEvents';
import { useFixDossier } from '../components/fascicolo/DossierHomeEntry';
import {
  loadInbox,
  saveInbox,
  markRead as storeMarkRead,
  markAllRead as storeMarkAllRead,
  dismissItem as storeDismissItem,
} from '../services/notificationStore';
import { NotificationItem, PersistedNotification } from '../types/notifications';
import { CLAY } from '../theme/clay';
import { MORALE_ART } from '../theme/moraleArt';
import { Avatar, CLAY_ROW_PRESSED, ClayEmpty, ClayIconButton, ClayList, ClaySection, clayRowPadding, markClayRow } from '../components/clay';
import { formatDay, formatTime } from '../utils/date';
import { EXAM_TIME_TBD_SHORT } from '../utils/examTime';
import { lessonEditedBody } from '../utils/lessonEdited';
import { openEditedLesson } from '../utils/openEditedLesson';
import { pathNoun } from '../utils/license';

/** Rosso solo per il testo delle azioni distruttive (§0). */
const DESTRUCTIVE = '#C13515';

const getTitle = (item: PersistedNotification): string => {
  switch (item.kind) {
    case 'waitlist':
      return 'Slot liberato';
    case 'group_lesson_invite':
      return 'Guida di gruppo disponibile';
    case 'swap':
      return `${item.data.requestingStudentName} cerca un sostituto`;
    case 'confirmation':
      return `${item.data.acceptedByName} ti sostituisce`;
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
    // REG-830: un collega ha salvato una mia guida.
    case 'lesson_edited_by_colleague':
      return `Guida di ${item.data.studentName} modificata`;
    case 'sick_leave_cancelled':
      return 'Guida cancellata';
    // REG-604: lo stesso kind serve guide ed esami — il payload dice quale.
    case 'appointment_rescheduled':
      return item.data.isExam ? 'Esame spostato' : 'Guida spostata';
    case 'appointment_cancelled':
      return item.data.isExam ? 'Esame annullato' : 'Guida annullata';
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
      return 'Una cosa da rifare';
    case 'fascicolo_approved':
      return 'Fascicolo approvato';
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
      return item.data.reason === 'time_set' ? "Orario dell'esame definito" : 'Esame fissato';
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
    case 'appointment_created':
      return item.data.count > 1 ? `La prima: ${whenLabel(item.data)}` : whenLabel(item.data);
    case 'student_booked':
      return item.data.isGroupLesson
        ? `Guida di gruppo · ${whenLabel(item.data)}`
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
      // La frase pronta del server («Foto da rifare: il viso non si vede bene. …»).
      return typeof item.data?.message === 'string' && item.data.message.trim()
        ? item.data.message.trim()
        : "L'autoscuola ti ha rimandato indietro una voce del fascicolo.";
    case 'fascicolo_approved':
      return "L'autoscuola ha approvato il tuo fascicolo.";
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

// Swap-related notifications (a swap offer or a swap-accepted confirmation) open
// the dedicated "Scambi" section. The other interactive kinds still open their
// overlay drawer (being phased out gradually).
const isSwapRelated = (kind: PersistedNotification['kind']): boolean =>
  kind === 'swap' || kind === 'confirmation';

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
  /** Stabili (useCallback): la riga è memo e non si ridisegna a ogni cambio. */
  onTap: (item: PersistedNotification) => void;
  onDismiss: (id: string) => void;
  /** Li imposta `ClayList`. */
  divider?: boolean;
  first?: boolean;
  last?: boolean;
};

const RightAction = ({ drag, onPress }: { drag: SharedValue<number>; onPress: () => void }) => {
  const animStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, -drag.value / 80),
  }));
  return (
    <Pressable onPress={onPress} style={styles.swipeActionPressable} accessibilityRole="button" accessibilityLabel="Elimina notifica">
      <Animated.View style={[styles.swipeAction, animStyle]}>
        <Ionicons name="trash-outline" size={18} color={DESTRUCTIVE} />
        <Text style={styles.swipeActionText}>Elimina</Text>
      </Animated.View>
    </Pressable>
  );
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
      return { userId: item.data.studentId, name: item.data.studentName };
    case 'lesson_edited_by_colleague':
      return { userId: item.data.studentId, name: item.data.studentName };
    default:
      return null;
  }
}

/**
 * Riga di notifica (REG-639 clay): niente icona né puntino. Da leggere =
 * titolo nero 600; letta = titolo 500 grigio. Ora a destra (il giorno è
 * nel titolo della sezione). Scorri verso sinistra per eliminarla.
 */
const NotificationCard = React.memo(({ item, onTap, onDismiss, divider, first, last }: CardProps) => {
  const swipeableRef = useRef<any>(null);

  const handleDelete = useCallback(() => {
    swipeableRef.current?.close();
    onDismiss(item.id);
  }, [onDismiss, item.id]);

  const title = getTitle(item);
  const subtitle = getSubtitle(item);
  const person = personOf(item);
  // REG-830: «Guida di … modificata» è una frase intera (chi, cosa, quale
  // guida): tagliata non dice niente, quindi ha una riga in più.
  const roomy = item.kind === 'lesson_edited_by_colleague';

  return (
    <View>
      {divider ? <View style={styles.divider} /> : null}
      <ReanimatedSwipeable
        ref={swipeableRef}
        friction={2}
        rightThreshold={80}
        renderRightActions={(_, drag) => <RightAction drag={drag} onPress={handleDelete} />}
        onSwipeableOpen={(direction) => {
          if (direction === 'right') onDismiss(item.id);
        }}
        overshootRight={false}
      >
        <Pressable
          onPress={() => onTap(item)}
          style={({ pressed }) => [styles.row, clayRowPadding({ first, last }, 13), pressed && CLAY_ROW_PRESSED]}
          accessibilityRole="button"
          accessibilityLabel={`${item.read ? '' : 'Da leggere. '}${title}${subtitle ? `, ${subtitle}` : ''}`}
        >
          {person ? (
            <View style={item.read ? styles.faceRead : undefined}>
              <Avatar userId={person.userId} name={person.name} size={40} />
            </View>
          ) : null}
          <View style={styles.rowMain}>
            <Text style={[styles.rowTitle, item.read && styles.rowTitleRead]} numberOfLines={roomy ? 2 : 1}>
              {title}
            </Text>
            {subtitle ? (
              <Text style={styles.rowSub} numberOfLines={roomy ? 3 : 2}>
                {subtitle}
              </Text>
            ) : null}
          </View>
          <Text style={styles.rowTime}>{formatTime(item.receivedAt)}</Text>
        </Pressable>
      </ReanimatedSwipeable>
    </View>
  );
});
markClayRow(NotificationCard);

type DayGroup = { key: string; title: string; items: PersistedNotification[] };

/** Un giorno = una sezione con la sua lista clay (l'ombra sta sulla lista, non sulle righe). */
const DaySection = React.memo(function DaySection({
  group,
  first,
  onTap,
  onDismiss,
}: {
  group: DayGroup;
  first: boolean;
  onTap: (item: PersistedNotification) => void;
  onDismiss: (id: string) => void;
}) {
  return (
    <ClaySection title={group.title} style={first ? styles.firstSection : undefined}>
      <ClayList>
        {group.items.map((item) => (
          <NotificationCard key={item.id} item={item} onTap={onTap} onDismiss={onDismiss} />
        ))}
      </ClayList>
    </ClaySection>
  );
});

const groupKey = (g: DayGroup) => g.key;

/* ── Screen ── */

export const NotificationInboxScreen = ({ asTab = false }: { asTab?: boolean } = {}) => {
  const { autoscuolaRole } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<PersistedNotification[]>([]);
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
  const handleTap = useCallback(
    async (item: PersistedNotification) => {
      const updated = storeMarkRead(itemsRef.current, item.id);
      updateItems(updated);
      await saveInbox(updated);
      notificationEvents.emitInboxUpdated();

      // Swap-related (offer or accepted confirmation) → open the "Scambi"
      // section (no drawer). From the tab we push (keep the tab in the stack);
      // from the pushed route we replace (don't stack the inbox underneath).
      // REG-786: gli scambi hanno la loro tab.
      if (isSwapRelated(item.kind)) {
        router.navigate('/(tabs)/swaps');
        return;
      }

      // REG-865: «Una cosa da rifare» apre i passi rimandati, in fila (se nel
      // frattempo è stato tutto rifatto il percorso si richiude da solo).
      if (item.kind === 'fascicolo_redo') {
        fixDossier();
        return;
      }

      // REG-830: si apre il foglio di QUELLA guida (dalla scheda dell'allievo).
      if (item.kind === 'lesson_edited_by_colleague') {
        openEditedLesson(router, item.data);
        return;
      }

      if (opensGroupLessonInvites(item.kind)) {
        if (asTab) router.push('/(tabs)/home/group-lesson-invites');
        else router.replace('/(tabs)/home/group-lesson-invites');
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
    [router, updateItems, asTab, fixDossier],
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
  const unreadCount = visibleItems.filter((i) => !i.read).length;
  const isInstructorApp = autoscuolaRole === 'INSTRUCTOR' || autoscuolaRole === 'INSTRUCTOR_OWNER';

  const groups = useMemo(() => groupByDay(items.filter((i) => !i.dismissed)), [items]);

  const subtitle = hasUnread
    ? unreadCount === 1 ? '1 novità da leggere' : `${unreadCount} novità da leggere`
    : visibleItems.length ? 'Sei in pari, hai letto tutto' : 'Sei in pari';
  const goBack = () => (router.canGoBack() ? router.back() : router.navigate('/(tabs)/home'));
  const markAll = hasUnread ? (
    <ClayIconButton
      icon={<Ionicons name="checkmark-done" size={20} color={CLAY.ink} />}
      onPress={handleMarkAllRead}
      accessibilityLabel="Segna tutte come lette"
      testID="inbox-mark-all"
    />
  ) : null;
  const refreshControl = <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={CLAY.ink} />;
  const { scrollY, onScroll } = useLargeTitleScroll();
  const renderGroup = useCallback(
    ({ item, index }: { item: DayGroup; index: number }) => (
      <DaySection group={item} first={index === 0} onTap={handleTap} onDismiss={handleDismiss} />
    ),
    [handleTap, handleDismiss],
  );
  const largeTitle = <ClayLargeTitle title="Notifiche" subtitle={subtitle} />;
  const emptyState = (
    <Animated.View entering={FadeIn.duration(250)} style={styles.empty}>
      <ClayEmpty
        icon={MORALE_ART.aeroplanino}
        title="Nessuna notifica"
        text="Quando si libera un posto o cambia una tua guida, te lo diciamo qui."
      />
    </Animated.View>
  );
  const list = (
    <>
        {groups.length === 0 ? (
          <Animated.View entering={FadeIn.duration(250)} style={styles.empty}>
            <ClayEmpty
              icon={MORALE_ART.aeroplanino}
              title="Nessuna notifica"
              text="Avvisi su guide, scambi e disponibilità compariranno qui."
            />
          </Animated.View>
        ) : (
          groups.map((g, i) => (
            <ClaySection key={g.key} title={g.title} style={i === 0 ? styles.firstSection : undefined}>
              <ClayList>
                {g.items.map((item) => (
                  <NotificationCard key={item.id} item={item} onTap={handleTap} onDismiss={handleDismiss} />
                ))}
              </ClayList>
            </ClaySection>
          ))
        )}
    </>
  );

  // App istruttore: la barra a titolo grande che collassa (REG-639). Nella app
  // istruttore «Notifiche» si apre dalla campanella: l'indietro c'è sempre.
  if (isInstructorApp) {
    return (
      <GestureHandlerRootView style={styles.rootPlain}>
        <ClayLargeTitleScroll
          title="Notifiche"
          subtitle={subtitle}
          onBack={goBack}
          actions={markAll}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 60 }]}
          refreshControl={refreshControl}
        >
          {list}
        </ClayLargeTitleScroll>
      </GestureHandlerRootView>
    );
  }

  // App allievo: stessa testata a titolo grande che collassa (§0.5) e lista
  // virtualizzata per giorni (§15). Dalla tab non c'è l'indietro.
  return (
    <GestureHandlerRootView style={styles.root}>
      <ClayNavBar title="Notifiche" scrollY={scrollY} onBack={asTab ? undefined : goBack} actions={markAll} />
      <Animated.FlatList
        data={groups}
        keyExtractor={groupKey}
        renderItem={renderGroup}
        ListHeaderComponent={largeTitle}
        ListEmptyComponent={emptyState}
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, styles.listPad, { paddingBottom: insets.bottom + 60 }]}
        initialNumToRender={6}
        windowSize={7}
        refreshControl={refreshControl}
        testID="inbox-list"
      />
    </GestureHandlerRootView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: CLAY.bg },
  rootPlain: { flex: 1, backgroundColor: CLAY.bg },

  /* Lista */
  content: { paddingHorizontal: 20 },
  listPad: { paddingTop: 4 },
  firstSection: { marginTop: 18 },
  // §0.7: divisore assoluto in alto, rientrato di 18, 0.5 pt (hairlineWidth non si disegna).
  divider: { position: 'absolute', top: 0, left: 18, right: 18, height: 0.5, backgroundColor: 'rgba(17,17,17,0.12)', zIndex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 18 },
  rowMain: { flex: 1, minWidth: 0 },
  faceRead: { opacity: 0.55 },
  rowTitle: { fontSize: 16.5, fontWeight: '600', color: CLAY.ink, letterSpacing: -0.25 },
  rowTitleRead: { fontWeight: '500', color: CLAY.ink3 },
  rowSub: { fontSize: 13.5, lineHeight: 18, color: CLAY.ink3, marginTop: 3 },
  rowTime: { fontSize: 13.5, color: CLAY.ink3, alignSelf: 'flex-start', marginTop: 2 },

  /* Scorri per eliminare: testo rosso su bianco, niente bottone pieno. */
  swipeActionPressable: { width: 84 },
  swipeAction: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  swipeActionText: { fontSize: 12, fontWeight: '600', color: DESTRUCTIVE },

  /* Vuoto */
  empty: { paddingTop: 40 },
});
