import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';

import { useSession } from '../context/SessionContext';
import { regloApi } from '../services/regloApi';
import { ToastNotice, ToastTone } from '../components/ToastNotice';
import { Button, Cascade, CascadeItem, EmptyState, PushPage, SkInvite } from '../components/v2';
import { V2, V2_TYPE, ab } from '../theme/v2';
import { MORALE_ART } from '../theme/moraleArt';
import { MOTO_LESSON_TYPE_LABELS, MOTO_LESSON_TYPE_HINTS } from '../utils/motoLessonType';
import { bookingHoldMessage, resolveStudentBookingPolicy } from '../utils/studentBookingPolicy';
import { formatDrivingTime } from '../utils/date';
import type { AutoscuolaStudent, GroupLessonInvite } from '../types/regloApi';

const normalize = (v: string | null | undefined) => (v ?? '').trim().toLowerCase();
const findLinkedStudent = (students: AutoscuolaStudent[], user: { name: string | null; email: string } | null) => {
  if (!user) return null;
  const byEmail = students.find((s) => normalize(s.email) === normalize(user.email));
  if (byEmail) return byEmail;
  const n = normalize(user.name);
  if (!n) return null;
  return students.find((s) => `${normalize(s.firstName)} ${normalize(s.lastName)}` === n) ?? null;
};

const pad2 = (n: number) => String(n).padStart(2, '0');
const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

const fmtDate = (startsAt: string) => {
  const d = new Date(startsAt);
  return cap(d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }));
};

const fmtTimeRange = (startsAt: string, endsAt: string | null) => {
  const s = new Date(startsAt);
  const start = `${pad2(s.getHours())}:${pad2(s.getMinutes())}`;
  if (!endsAt) return start;
  const e = new Date(endsAt);
  const end = `${pad2(e.getHours())}:${pad2(e.getMinutes())}`;
  const minutes = Math.round((e.getTime() - s.getTime()) / 60000);
  if (minutes <= 0) return `${start} – ${end}`;
  return `${start} – ${end} · ${formatDrivingTime(minutes)}`;
};

/** «1 posto libero su 4», «Ultimo posto libero». */
const seatsLabel = (inv: GroupLessonInvite) => {
  const free = Math.max(inv.openSeats ?? inv.capacity - inv.filledSeats, 0);
  if (free === 1) return `Ultimo posto libero su ${inv.capacity}`;
  return `${free} posti liberi su ${inv.capacity}`;
};

/** Testo quando l'allievo vede la guida ma non può prenderla (bookable false). */
const FALLBACK_HOLD = 'Per ora non puoi prendere questo posto dall’app. Chiedi in segreteria.';

const FADE = FadeIn.duration(200).reduceMotion(ReduceMotion.Never);

/**
 * «Guide di gruppo» dell'allievo: i posti liberi che può prendere (REG-639
 * clay, feature «solo eccezioni»). Se la modalità dell'autoscuola non consente
 * i posti di gruppo il server restituisce già l'elenco vuoto.
 *
 * v2 (piano 004 fase 5, 14/12/2026): pagina spinta `PushPage` (titolo grande
 * che scorre via, tondo indietro), una guida per blocco separato dal filo come
 * i viaggi di Airbnb (niente card con ombra): giorno 18/600, orario e
 * dettagli grigi, posti in nero; «Prendi il posto» nero e «Non mi interessa»
 * secondario grigio, affiancati.
 */
export const GroupLessonInvitesScreen = () => {
  const { user } = useSession();

  const [students, setStudents] = useState<AutoscuolaStudent[]>([]);
  const [studentsLoaded, setStudentsLoaded] = useState(false);
  const [invites, setInvites] = useState<GroupLessonInvite[]>([]);
  const [holdText, setHoldText] = useState<string>(FALLBACK_HOLD);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: ToastTone } | null>(null);

  const studentId = useMemo(() => findLinkedStudent(students, user)?.id ?? null, [students, user]);

  useEffect(() => {
    regloApi
      .getStudents()
      .then(setStudents)
      .catch(() => {})
      .finally(() => setStudentsLoaded(true));
  }, []);

  const load = useCallback(async (sid: string) => {
    try {
      // 100 (era 20): con 3-4 guide di gruppo al giorno il cap a 20 nascondeva
      // tutto oltre ~2 settimane (segnalazione Robatto, 2026-07-06).
      const res = await regloApi.getGroupLessonInvites(sid, 100);
      setInvites(res);
      // Perché non può prenderli, a parole: lo dice il server (bookingPolicy).
      if (res.some((i) => i.bookable === false)) {
        const opts = await regloApi.getBookingOptions(sid).catch(() => null);
        const hold = resolveStudentBookingPolicy(opts)?.hold ?? null;
        setHoldText(bookingHoldMessage(hold) ?? FALLBACK_HOLD);
      }
    } catch (e) {
      setToast({ text: e instanceof Error ? e.message : 'Errore nel caricamento', tone: 'danger' });
    }
  }, []);

  useEffect(() => {
    // Lo scheletro resta finché non sappiamo chi è l'allievo: altrimenti lo
    // stato vuoto lampeggia mentre getStudents() è ancora in volo.
    if (!studentsLoaded) return;
    if (!studentId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    load(studentId).finally(() => setLoading(false));
  }, [studentsLoaded, studentId, load]);

  const onRefresh = useCallback(async () => {
    if (!studentId) return;
    setRefreshing(true);
    await load(studentId);
    setRefreshing(false);
  }, [studentId, load]);

  const respond = useCallback(
    async (invite: GroupLessonInvite, response: 'accept' | 'decline') => {
      if (!studentId || pendingId) return;
      setPendingId(invite.inviteId);
      try {
        const res = await regloApi.respondGroupLessonInvite(invite.inviteId, { studentId, response });
        setInvites((prev) => prev.filter((i) => i.inviteId !== invite.inviteId));
        setToast({
          text: response === 'accept' && res.accepted ? 'Ci sei! Ti abbiamo iscritto alla guida.' : 'Va bene, non te la riproponiamo.',
          tone: 'success',
        });
      } catch (e) {
        setToast({ text: e instanceof Error ? e.message : 'Errore.', tone: 'danger' });
      } finally {
        setPendingId(null);
      }
    },
    [studentId, pendingId],
  );

  const bookableCount = invites.filter((i) => i.bookable !== false).length;
  const subtitle = loading
    ? null
    : invites.length === 0
      ? 'Posti liberi nelle guide di gruppo'
      : bookableCount === 0
        ? 'Per ora non puoi prenderli'
        : bookableCount === 1
          ? '1 posto che puoi prendere'
          : `${bookableCount} guide con posti liberi`;

  return (
    <View style={s.root}>
      <PushPage
        title="Guide di gruppo"
        lead={subtitle}
        testID="group-invites-list"
        scrollProps={{
          refreshControl: <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={V2.ink} colors={[V2.ink]} />,
        }}
      >
        {/* Skeleton col sistema unico (piano 013): due inviti alle stesse quote, poi ogni invito entra a cascata. */}
        <Cascade pending={loading}>
        {loading ? (
          <CascadeItem index={0} bones={<><SkInvite /><SkInvite divided /></>} />
        ) : invites.length === 0 ? (
          <Animated.View entering={FADE}>
            <EmptyState
              icon={MORALE_ART.piantina}
              title="Nessun posto libero, per ora"
              text="Quando si libera un posto in una guida di gruppo te lo diciamo con una notifica, e lo trovi qui."
              testID="group-invites-empty"
            />
          </Animated.View>
        ) : (
          invites.map((item, i) => (
            <CascadeItem
              key={item.inviteId}
              index={i}
              bones={<SkInvite divided={i > 0} details={inviteDetails(item).length} actions={item.bookable !== false} />}
            >
            <InviteCard
              invite={item}
              first={i === 0}
              holdText={holdText}
              pending={pendingId === item.inviteId}
              busy={pendingId !== null}
              onRespond={respond}
            />
            </CascadeItem>
          ))
        )}
        </Cascade>
      </PushPage>
      <ToastNotice message={toast?.text ?? null} tone={toast?.tone} onHide={() => setToast(null)} />
    </View>
  );
};

/**
 * Una guida di gruppo con posti liberi. Se l'allievo non può prenderla
 * (`bookable === false`) la card resta visibile ma spenta, senza CTA, e dice
 * perché con una frase (niente pillole).
 */
const InviteCard = React.memo(function InviteCard({
  invite: inv,
  first,
  holdText,
  pending,
  busy,
  onRespond,
}: {
  invite: GroupLessonInvite;
  first: boolean;
  holdText: string;
  pending: boolean;
  busy: boolean;
  onRespond: (invite: GroupLessonInvite, response: 'accept' | 'decline') => void;
}) {
  const blocked = inv.bookable === false;
  const details = inviteDetails(inv);

  return (
    <View style={[s.item, !first && s.divided]} testID={`group-invite-${inv.inviteId}`}>
      <View>
        <View style={blocked ? s.off : undefined} accessibilityState={{ disabled: blocked }}>
          <Text style={s.when}>{fmtDate(inv.startsAt)}</Text>
          <Text style={s.whenSub}>{fmtTimeRange(inv.startsAt, inv.endsAt)}</Text>
          <View style={s.details}>
            {details.map((d, i) => (
              <Text key={i} style={s.detail} numberOfLines={2}>
                {d}
              </Text>
            ))}
            <Text style={s.seats}>{seatsLabel(inv)}</Text>
          </View>
        </View>

        {blocked ? (
          <Text style={s.holdText} testID={`group-invite-hold-${inv.inviteId}`}>
            {holdText}
          </Text>
        ) : (
          <View style={s.actions}>
            <View style={s.flex}>
              <Button
                label="Non mi interessa"
                variant="secondary"
                size="medium"
                disabled={busy}
                onPress={() => onRespond(inv, 'decline')}
                testID={`group-invite-decline-${inv.inviteId}`}
              />
            </View>
            <View style={s.flex}>
              <Button
                label="Prendi il posto"
                size="medium"
                busy={pending}
                disabled={busy && !pending}
                onPress={() => onRespond(inv, 'accept')}
                testID={`group-invite-accept-${inv.inviteId}`}
              />
            </View>
          </View>
        )}
      </View>
    </View>
  );
});

/** Le righe grigie sotto l'orario (istruttore, veicolo o moto, tipo guida moto). */
function inviteDetails(inv: GroupLessonInvite): string[] {
  const details: string[] = [];
  if (inv.instructorName) details.push(`Con ${inv.instructorName}`);
  if (inv.kind === 'moto') details.push('La moto te la assegniamo noi');
  else if (inv.vehicleName) details.push(inv.vehicleName);
  if (inv.kind === 'moto' && inv.motoLessonType) {
    details.push(`${MOTO_LESSON_TYPE_LABELS[inv.motoLessonType]} · ${MOTO_LESSON_TYPE_HINTS[inv.motoLessonType]}`);
  }
  return details;
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  item: { paddingVertical: ab(24) },
  divided: { borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: V2.line },

  when: { ...V2_TYPE.headline },
  whenSub: { ...V2_TYPE.callout, marginTop: ab(2) },
  details: { marginTop: ab(12), gap: ab(2) },
  detail: { ...V2_TYPE.meta },
  seats: { ...V2_TYPE.body, marginTop: ab(4) },

  off: { opacity: 0.45 },
  holdText: { ...V2_TYPE.meta, marginTop: ab(16) },

  actions: { marginTop: ab(16), flexDirection: 'row', gap: ab(8) },
  flex: { flex: 1 },
});
