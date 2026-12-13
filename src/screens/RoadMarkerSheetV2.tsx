import React, { useState } from 'react';
import { SHEET_NIGHT, useSheetNight } from '../theme/night';
import { Alert, Image, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Button, FormSheet, ListRow, ListSection, Segmented } from '../components/v2';
import * as Haptics from '../utils/haptics';
import { markerArt } from '../road/markerArt';
import { formatHm } from '../road/format';
import { applyMarkerEdit, editSignature, markerEditHref, useEditedMarker, useMarkerEditTarget } from '../road/markerEdit';
import { studentSheetHref } from '../utils/studentSheetRoute';
import { lessonNoteStore } from '../stores/guideSheetsStore';
import { roadKindStore } from '../stores/roadKindStore';
import { ROAD_MARKER_EXTENTS, type UpdateRoadMarkerInput } from '../types/regloApi';
import { V2, V2_TYPE, ab } from '../theme/v2';

type Busy = null | 'sentiment' | 'kind' | 'note' | 'extent' | 'remove';

/**
 * v2 (12/12/2026) — foglio «Segnalazione» di una guida FINITA (REG-832: dal
 * «⋯» del foglio «Percorso» e di «Tutte le segnalazioni»). Stesse funzioni di
 * prima: giudizio, tipo, nota, punto o tratto, «Sposta sulla mappa», firma,
 * «Elimina segnalazione». Ogni modifica si salva subito (come prima: è la
 * correzione di un dato già registrato, niente «Salva»).
 *
 * Forma del foglio «Guida»: in alto il nome della segnalazione 25/600 con
 * l'ora e la via in grigio e l'icona 3D a destra (la miniatura di Airbnb);
 * «Com'è andata» col selettore; poi righe di dettaglio senza fili: Tipo e Nota
 * aprono il loro foglio, «Dove» ha il selettore, «Sposta sulla mappa» apre la
 * mappa; la firma in grigio; «Elimina segnalazione» rossa bordata nel footer
 * (foglio d'azione, §2.6).
 */
export function RoadMarkerSheetV2() {
  const router = useRouter();
  const target = useMarkerEditTarget();
  const marker = useEditedMarker();
  const [busy, setBusy] = useState<Busy>(null);
  // Anche durante la guida (13/12/2026): sopra Road di notte il foglio è scuro.
  const night = useSheetNight();

  // Eliminata (anche da un altro foglio) o target perso: foglio vuoto, si chiude.
  if (!target || !marker) return <FormSheet testID="road-marker-sheet" />;
  const stack = target.percorso?.stack ?? 'road';

  const save = async (what: Exclude<Busy, null>, change: { patch: UpdateRoadMarkerInput } | { remove: true }) => {
    if (busy) return false;
    setBusy(what);
    const ok = await applyMarkerEdit(target, change);
    setBusy(null);
    if (ok) Haptics.selectionAsync().catch(() => undefined);
    return ok;
  };

  const openKind = () => {
    roadKindStore.set({ value: marker.kind, onPick: (kind) => void save('kind', { patch: { kind } }) });
    router.push(studentSheetHref(stack, 'road-tipo') as never);
  };

  const openNote = () => {
    lessonNoteStore.set({
      value: marker.note ?? '',
      editable: true,
      placeholder: 'Cosa è successo',
      onDone: (next) => {
        const v = next.trim() ? next.trim() : null;
        if (v !== (marker.note?.trim() || null)) void save('note', { patch: { note: v } });
      },
    });
    router.push(studentSheetHref(stack, 'lesson-note') as never);
  };

  const onRemove = () =>
    Alert.alert(`Eliminare «${marker.label}»?`, 'Sparisce dal percorso e dai punti critici.', [
      { text: 'Annulla', style: 'cancel' },
      {
        text: 'Elimina',
        style: 'destructive',
        onPress: async () => {
          if (await save('remove', { remove: true })) router.back();
        },
      },
    ]);

  const lead = [formatHm(marker.recordedAt), marker.street].filter(Boolean).join(' · ');
  const signature = editSignature(marker.edited);
  const note = marker.note?.trim();
  const extent = String(marker.extentM ?? 0);

  return (
    <FormSheet
      busy={busy != null}
      cta={
        <Button
          label="Elimina segnalazione"
          variant="danger"
          busy={busy === 'remove'}
          disabled={busy != null && busy !== 'remove'}
          onPress={onRemove}
          testID="road-marker-remove"
        />
      }
      testID="road-marker-sheet"
    >
      <View style={s.head}>
        <View style={s.headTexts}>
          <Text style={[s.title, night && sn.ink]} accessibilityRole="header" numberOfLines={2}>{marker.label}</Text>
          {lead ? <Text style={[s.lead, night && sn.ink3]} numberOfLines={2}>{lead}</Text> : null}
        </View>
        <View style={[s.thumb, night && sn.thumb]}>
          <Image source={markerArt(marker.kind)} style={s.thumbImg} resizeMode="contain" />
        </View>
      </View>

      <Text style={[s.section, night && sn.ink]}>Com'è andata</Text>
      <Segmented
        options={[
          { value: 'bad', label: 'Da migliorare', testID: 'road-marker-bad' },
          { value: 'good', label: 'Fatto bene', testID: 'road-marker-good' },
        ]}
        value={marker.sentiment ?? null}
        onChange={(v) => {
          if (v === marker.sentiment || busy) return;
          void save('sentiment', { patch: { sentiment: v } });
        }}
      />

      <ListSection flush first detail style={s.rows}>
        <ListRow
          icon="flag"
          label="Tipo"
          subtitle={marker.label}
          chevron
          onPress={busy ? undefined : openKind}
          testID="road-marker-kind"
        />
        <ListRow
          icon="pencil"
          label="Nota"
          subtitle={note ? note : <Text style={[s.empty, night && sn.ink3]}>Aggiungi una nota</Text>}
          chevron
          onPress={busy ? undefined : openNote}
          testID="road-marker-note"
        />
        <ListRow
          icon="pin"
          label="Sposta sulla mappa"
          subtitle="Trascina la mappa sotto il mirino"
          chevron
          onPress={busy ? undefined : () => router.push(markerEditHref(target, 'sposta') as never)}
          testID="road-marker-move"
        />
      </ListSection>

      {/* R7: punto o tratto della strada percorsa. */}
      <Text style={[s.section, night && sn.ink]}>Dove</Text>
      <Segmented
        options={[
          { value: '0', label: 'Punto', testID: 'road-marker-point' },
          ...ROAD_MARKER_EXTENTS.map((v) => ({ value: String(v), label: `${v} m`, testID: `road-marker-extent-${v}` })),
        ]}
        value={extent}
        onChange={(v) => {
          const next = Number(v) || null;
          if (next === (marker.extentM ?? null) || busy) return;
          void save('extent', { patch: { extentM: next } });
        }}
      />

      {/* REG-832: chi l'ha toccata per ultimo e quando. */}
      {signature ? (
        <Text style={[s.signature, night && sn.ink3]} testID="road-marker-signature">
          {signature}
        </Text>
      ) : null}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: ab(16) },
  headTexts: { flex: 1, minWidth: 0 },
  title: { ...V2_TYPE.title },
  lead: { ...V2_TYPE.callout, marginTop: ab(4) },
  // La miniatura dell'alloggio di Airbnb: quadrato grigio tenue raggio 12, l'icona 3D dentro.
  thumb: { width: ab(64), height: ab(64), borderRadius: 12, backgroundColor: '#F7F7F7', alignItems: 'center', justifyContent: 'center' },
  thumbImg: { width: ab(44), height: ab(44) },
  section: { ...V2_TYPE.sectionTitle, marginTop: ab(28), marginBottom: ab(12) },
  rows: { marginTop: ab(16) },
  empty: { ...V2_TYPE.rowDetail, color: V2.ink3 },
  signature: { ...V2_TYPE.meta, marginTop: ab(24) },
});

const sn = StyleSheet.create({
  ink: { color: SHEET_NIGHT.ink },
  ink3: { color: SHEET_NIGHT.ink3 },
  thumb: { backgroundColor: SHEET_NIGHT.surface },
});
