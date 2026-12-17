/**
 * Una guida di gruppo con posti liberi, aperta dalla card della pagina «Guide di gruppo» dell'allievo
 * (piano 016 fase 8). Rotta `/(tabs)/home/group-invite` (FORM_SHEET, altezza adattiva).
 *
 * Perché un form sheet e non lo zoom (§4.1): la card ha l'ombra e lo zoom parte da un elemento piatto;
 * al ritorno l'ombra sparirebbe e ricomparirebbe di scatto. Il foglio lascia la card ferma sotto.
 *
 * Contenuto: la nuvola dei posti in alto (come il 3D dei momenti), giorno e orario protagonisti, la riga
 * dei posti, poi istruttore (foto o iniziali) e auto in righe discrete. In fondo la CTA lime «Prendi il
 * posto» e «Non mi interessa»; se l'allievo non può prenderla, al posto delle CTA la frase del perché.
 * Niente optimistic update: il foglio si chiude solo se il server ha risposto bene.
 */
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image as PhotoImage } from 'expo-image';
import { useRouter } from 'expo-router';

import { Button, Face, FormSheet, LineIcon } from '../components/v2';
import { useInstructorPhotoUrl } from '../services/userPhotos';
import { V2, V2_TYPE, ab } from '../theme/v2';
import { V2_FONT } from '../theme/fonts';
import { SeatCloud, fmtDate, fmtTime, freeSeats, inviteDetails, readGroupInviteSheet, seatsWords } from './groupInviteShared';

export default function GroupInviteSheet() {
  const router = useRouter();
  // Fissato all'apertura dalla lista (vedi `setGroupInviteSheet`).
  const [data] = useState(readGroupInviteSheet);
  const [busy, setBusy] = useState<'accept' | 'decline' | null>(null);
  const photo = useInstructorPhotoUrl(data?.instructorId ?? null);

  if (!data) return <FormSheet testID="group-invite-sheet">{null}</FormSheet>;
  const { invite: inv, holdText } = data;
  const blocked = inv.bookable === false;
  const free = freeSeats(inv);
  const details = inviteDetails(inv);
  const name = inv.instructorName ?? 'Da assegnare';

  const answer = async (response: 'accept' | 'decline') => {
    setBusy(response);
    const ok = await data.respond(inv, response);
    setBusy(null);
    if (ok) router.back();
  };

  const cta = blocked ? (
    <Text style={s.hold} testID="group-invite-hold">
      {holdText}
    </Text>
  ) : (
    <View>
      {/* Lime: la CTA della barra fissa in fondo che compie l'azione chiave (§1.1.1). */}
      <Button
        label="Prendi il posto"
        variant="brand"
        onPress={() => answer('accept')}
        busy={busy === 'accept'}
        disabled={busy === 'decline'}
        testID="group-invite-accept"
      />
      <Button
        label="Non mi interessa"
        variant="plain"
        onPress={() => answer('decline')}
        busy={busy === 'decline'}
        disabled={busy === 'accept'}
        style={s.no}
        testID="group-invite-decline"
      />
    </View>
  );

  return (
    <FormSheet cta={cta} busy={busy !== null} footLine={false} testID="group-invite-sheet">
      <View style={s.top}>
        <SeatCloud instructorId={data.instructorId} name={name} capacity={inv.capacity} free={free} />
        <Text style={s.day} accessibilityRole="header">
          {fmtDate(inv.startsAt)}
        </Text>
        <Text style={s.time}>{fmtTime(inv.startsAt, inv.endsAt)}</Text>
        <Text style={s.seats}>{seatsWords(free)}</Text>
      </View>

      <View style={s.rows}>
        <View style={s.row}>
          <View style={s.lead}>
            <Face userId={null} name={name} size={ab(40)} />
            {photo ? <PhotoImage source={{ uri: photo }} style={s.photo} contentFit="cover" transition={150} accessibilityIgnoresInvertColors /> : null}
          </View>
          <View style={s.flex}>
            <Text style={s.label} numberOfLines={1}>{name}</Text>
            <Text style={s.sub}>L'istruttore della guida</Text>
          </View>
        </View>
        {details[0] ? (
          <View style={s.row}>
            <View style={s.lead}>
              <LineIcon name="car" />
            </View>
            <View style={s.flex}>
              <Text style={s.label} numberOfLines={1}>{details[0]}</Text>
              <Text style={s.sub}>{details[1] ?? (inv.kind === 'moto' ? 'Guida di gruppo in moto' : "L'auto della guida")}</Text>
            </View>
          </View>
        ) : null}
      </View>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  top: { alignItems: 'center', paddingTop: ab(8) },
  day: { fontFamily: V2_FONT.semibold, fontSize: ab(22), lineHeight: ab(28), color: V2.ink, marginTop: ab(20), textAlign: 'center' },
  time: { fontFamily: V2_FONT.regular, fontSize: ab(16), lineHeight: ab(22), color: V2.ink2, marginTop: ab(2) },
  seats: { fontFamily: V2_FONT.semibold, fontSize: ab(14), lineHeight: ab(18), color: V2.ink, marginTop: ab(4) },
  rows: { marginTop: ab(28), paddingBottom: ab(8) },
  row: { flexDirection: 'row', alignItems: 'center', gap: ab(16), minHeight: ab(64) },
  lead: { width: ab(40), height: ab(40), alignItems: 'center', justifyContent: 'center' },
  photo: { position: 'absolute', top: 0, left: 0, width: ab(40), height: ab(40), borderRadius: ab(20) },
  label: { ...V2_TYPE.body, color: V2.ink },
  sub: { ...V2_TYPE.meta },
  hold: { ...V2_TYPE.meta, textAlign: 'center', paddingVertical: ab(8) },
  no: { marginTop: ab(4) },
  flex: { flex: 1 },
});
