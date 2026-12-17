import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';

import { useQueryClient } from '@tanstack/react-query';
import { useSession } from '../context/SessionContext';
import { regloApi } from '../services/regloApi';
import { ToastNotice, ToastTone } from '../components/ToastNotice';
import { Cascade, CascadeItem, EmptyState, PressableScale, PushPage, SkInvite } from '../components/v2';
import { V2, V2_TYPE, ab } from '../theme/v2';
import { V2_FONT } from '../theme/fonts';
import { MORALE_ART } from '../theme/moraleArt';
import { bookingHoldMessage, resolveStudentBookingPolicy } from '../utils/studentBookingPolicy';
import type { AutoscuolaInstructor, AutoscuolaStudent, GroupLessonInvite } from '../types/regloApi';

import { SeatCloud, fmtDate, fmtTime, freeSeats, seatsWords, setGroupInviteSheet } from './groupInviteShared';

const PERSONE = require('../../assets/icons3d-ai/persone.png');

const normalize = (v: string | null | undefined) => (v ?? '').trim().toLowerCase();
const findLinkedStudent = (students: AutoscuolaStudent[], user: { name: string | null; email: string } | null) => {
  if (!user) return null;
  const byEmail = students.find((s) => normalize(s.email) === normalize(user.email));
  if (byEmail) return byEmail;
  const n = normalize(user.name);
  if (!n) return null;
  return students.find((s) => `${normalize(s.firstName)} ${normalize(s.lastName)}` === n) ?? null;
};





/** Il sottotitolo conta le GUIDE (piano 016 fase 2: prima diceva «1 posto» contando le guide). */
export const invitesLead = (invites: Pick<GroupLessonInvite, 'bookable'>[]): string | null => {
  if (invites.length === 0) return null;
  const n = invites.filter((i) => i.bookable !== false).length;
  if (n === 0) return 'Per ora non puoi prenderli';
  return n === 1 ? '1 guida con posti liberi' : `${n} guide con posti liberi`;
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
export const GroupLessonInvitesScreen = ({ focus = null, focusAt = null }: { focus?: string | null; focusAt?: string | null } = {}) => {
  const { user } = useSession();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [students, setStudents] = useState<AutoscuolaStudent[]>([]);
  const [studentsLoaded, setStudentsLoaded] = useState(false);
  const [invites, setInvites] = useState<GroupLessonInvite[]>([]);
  const [holdText, setHoldText] = useState<string>(FALLBACK_HOLD);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: ToastTone } | null>(null);

  const studentId = useMemo(() => findLinkedStudent(students, user)?.id ?? null, [students, user]);
  // L'id dell'istruttore (per la foto) arriva con l'invito (REG-980). Ripiego per i backend vecchi o se manca:
  // lo si ricava dal nome con la lista istruttori, che l'allievo legge già in Home.
  const [instructors, setInstructors] = useState<AutoscuolaInstructor[]>([]);
  useEffect(() => {
    regloApi.getInstructors().then(setInstructors).catch(() => {});
  }, []);
  const instructorIdByName = useMemo(() => {
    const m = new Map<string, string>();
    for (const i of instructors) if (i.name) m.set(normalize(i.name), i.id);
    return m;
  }, [instructors]);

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
    async (invite: GroupLessonInvite, response: 'accept' | 'decline'): Promise<boolean> => {
      if (!studentId || pendingId) return false;
      setPendingId(invite.inviteId);
      try {
        const res = await regloApi.respondGroupLessonInvite(invite.inviteId, { studentId, response });
        setInvites((prev) => prev.filter((i) => i.inviteId !== invite.inviteId));
        // La riga di «In programma» e, se l'ha presa, la guida nuova.
        queryClient.invalidateQueries({ queryKey: ['groupLessonInvites'] });
        if (response === 'accept') queryClient.invalidateQueries({ queryKey: ['appointments'] });
        setToast({
          text: response === 'accept' && res.accepted ? 'Ci sei! Ti abbiamo iscritto alla guida.' : 'Va bene, non te la riproponiamo.',
          tone: 'success',
        });
        return true;
      } catch (e) {
        setToast({ text: e instanceof Error ? e.message : 'Errore.', tone: 'danger' });
        return false;
      } finally {
        setPendingId(null);
      }
    },
    [studentId, pendingId, queryClient],
  );

  const subtitle = loading ? null : invitesLead(invites);
  // Dalla notifica: quella guida in cima; se non c'è più (piena, scaduta, non adatta) lo diciamo in una riga.
  const shown = useMemo(() => {
    if (!focus) return invites;
    const hit = invites.find((i) => i.groupLessonId === focus);
    return hit ? [hit, ...invites.filter((i) => i !== hit)] : invites;
  }, [invites, focus]);
  const missing = !loading && !!focus && !invites.some((i) => i.groupLessonId === focus);
  const missText = missing
    ? `La guida di gruppo${focusAt ? ` di ${fmtDate(focusAt).toLowerCase()}` : ''} non è più disponibile per te.`
    : null;

  // Tocco sulla card = il foglio di quella guida (piano 016 fase 8, form sheet: vedi `GroupInviteSheet`).
  // Stabile (useCallback) perché le card in memo non si ridisegnino a ogni stato della pagina.
  const openInvite = useCallback(
    (invite: GroupLessonInvite, instructorId: string | null) => {
      setGroupInviteSheet({ invite, instructorId, holdText, respond });
      router.push('/(tabs)/home/group-invite');
    },
    [holdText, respond, router],
  );

  return (
    <View style={s.root}>
      <PushPage
        title="Guide di gruppo"
        lead={invites.length ? null : subtitle}
        testID="group-invites-list"
        scrollProps={{
          refreshControl: <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={V2.ink} colors={[V2.ink]} />,
        }}
      >
        {/* Skeleton col sistema unico (piano 013): due inviti alle stesse quote, poi ogni invito entra a cascata. */}
        <Cascade pending={loading}>
        {loading ? (
          <CascadeItem index={0} bones={<SkInvite hero />} />
        ) : invites.length === 0 ? (
          <Animated.View entering={FADE}>
            <EmptyState
              icon={MORALE_ART.piantina}
              title="Nessun posto libero, per ora"
              text={`${missText ? `${missText} ` : ''}Quando si libera un posto in una guida di gruppo te lo diciamo con una notifica, e lo trovi qui.`}
              testID="group-invites-empty"
            />
          </Animated.View>
        ) : (
          <>
          {/* Piano 016 fase 8 (proposta C di Tiziano): gli omini del gruppo UNA volta sola, accanto al conto delle
              guide come una piccola copertina; le card sotto restano compatte, 2–3 per schermata. */}
          <Animated.View entering={FADE} style={s.hero}>
            <Text style={[s.heroLead, s.flex]}>{subtitle}</Text>
            <Image source={PERSONE} style={s.heroArt} resizeMode="contain" accessibilityIgnoresInvertColors />
          </Animated.View>
          {missText ? (
            <Animated.View entering={FADE}>
              <Text style={s.miss} testID="group-invites-missing">{missText}</Text>
            </Animated.View>
          ) : null}
          {/* Card del riferimento Airbnb («Upcoming availability») in lista: due guide per schermata, la pagina
              piena (il carosello lasciava mezza pagina vuota con una guida sola in vista). */}
          {shown.map((item, i) => (
            <CascadeItem key={item.inviteId} index={i} bones={<SkInvite />}>
              <InviteCard
                invite={item}
                instructorId={item.instructorId ?? (item.instructorName ? instructorIdByName.get(normalize(item.instructorName)) ?? null : null)}
                holdText={holdText}
                onOpen={openInvite}
              />
            </CascadeItem>
          ))}
          </>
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
  instructorId,
  holdText,
  onOpen,
}: {
  invite: GroupLessonInvite;
  instructorId: string | null;
  holdText: string;
  onOpen: (invite: GroupLessonInvite, instructorId: string | null) => void;
}) {
  const blocked = inv.bookable === false;
  const free = freeSeats(inv);
  const seats = seatsWords(free);

  // Card-slot delle Esperienze di Airbnb (misurata sul riferimento alla stessa scala): bianca con l'ombra morbida,
  // raggio 28, contenuto centrato: giorno 17/600, orario 16 grigio, posti 13/600, poi la nuvola di cerchi.
  // Tocco: scala 0,98 sul thread UI (`PressableScale`, solo transform: l'ombra non si ricrea), poi il foglio.
  return (
    <PressableScale
      onPress={() => onOpen(inv, instructorId)}
      accessibilityRole="button"
      accessibilityLabel={`${fmtDate(inv.startsAt)}, ${fmtTime(inv.startsAt, inv.endsAt)}, ${seats}${inv.instructorName ? `, con ${inv.instructorName}` : ''}`}
      style={s.card}
      testID={`group-invite-${inv.inviteId}`}
    >
      <View style={[s.cardIn, blocked && s.off]}>
        <Text style={s.when} numberOfLines={1}>{fmtDate(inv.startsAt)}</Text>
        <Text style={s.whenSub} numberOfLines={1}>{fmtTime(inv.startsAt, inv.endsAt)}</Text>
        <Text style={s.seatsText} numberOfLines={1}>{blocked ? holdText : seats}</Text>
        <SeatCloud instructorId={instructorId} name={inv.instructorName ?? 'Istruttore'} capacity={inv.capacity} free={free} style={s.cloud} />
      </View>
    </PressableScale>
  );
});


const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  hero: { flexDirection: 'row', alignItems: 'center', gap: ab(12), marginTop: -ab(8), marginBottom: ab(12) },
  heroLead: { ...V2_TYPE.callout },
  heroArt: { width: ab(84), height: ab(84) },
  // Ombra del riferimento: morbida e larga, senza filo sul bordo.
  card: { borderRadius: ab(28), backgroundColor: V2.bg, marginBottom: ab(20), boxShadow: [{ offsetX: 0, offsetY: 2, blurRadius: 12, color: 'rgba(0,0,0,0.05)' }, { offsetX: 0, offsetY: 10, blurRadius: 36, color: 'rgba(0,0,0,0.08)' }] },
  cardIn: { alignItems: 'center', paddingTop: ab(38), paddingBottom: ab(32), paddingHorizontal: ab(16) },
  cloud: { marginTop: ab(18) },
  seatsText: { fontFamily: V2_FONT.semibold, fontSize: ab(13), lineHeight: ab(18), color: V2.ink, marginTop: ab(2) },

  when: { fontFamily: V2_FONT.semibold, fontSize: ab(17), lineHeight: ab(24), color: V2.ink },
  whenSub: { fontFamily: V2_FONT.regular, fontSize: ab(16), lineHeight: ab(22), color: V2.ink2, marginTop: ab(2) },

  miss: { ...V2_TYPE.callout, paddingTop: ab(8), paddingBottom: ab(8) },
  off: { opacity: 0.45 },
  holdText: { ...V2_TYPE.meta, marginTop: ab(12) },

  flex: { flex: 1 },
});
