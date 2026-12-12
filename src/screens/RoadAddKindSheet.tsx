import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { FormSheet, Segmented } from '../components/v2';
import { RoadKindGrid } from '../components/road/RoadKindGrid';
import { V2_TYPE, ab } from '../theme/v2';
import * as Haptics from '../utils/haptics';
import { regloApi } from '../services/regloApi';
import { CUSTOM_KIND_PREFIX, shortMarkerLabel } from '../road/markerArt';
import { formatHm, makeClientId } from '../road/format';
import { useRoadSelector } from '../road/roadStore';
import { PercorsoEditCancelled, percorsoAdd, percorsoWrite, refreshRoadPercorso } from '../road/percorsoEdit';

type Item = { kind: string; label: string; short: string };
type Sentiment = 'good' | 'bad';

/**
 * REG-832 — «Aggiungi segnalazione» a guida finita, passo 2: cosa. La stessa
 * griglia di «Segnala» in guida: in testa il giudizio, un tocco sul tipo salva
 * e si torna al foglio «Percorso» con la riga nuova al suo orario (lo dà il
 * server, dal passaggio sul percorso). Nota e tratto si mettono poi dal «⋯».
 * v2 (12/12/2026): titolo a sinistra, ora e via in grigio, il giudizio col
 * selettore (da migliorare prima, come nel foglio «Segnalazione»), i tipi
 * nella griglia di Airbnb (`RoadKindGrid`); il tipo toccato resta scelto
 * mentre si salva, gli altri si spengono (niente spinner).
 */
export function RoadAddKindSheet() {
  const router = useRouter();
  const catalog = useRoadSelector((s) => s.catalog);
  const [point] = useState(() => percorsoAdd.get());
  const [sentiment, setSentiment] = useState<Sentiment>('bad');
  const [busy, setBusy] = useState<string | null>(null);

  if (!point) return <FormSheet testID="road-add-kind" />;

  const base: Item[] = catalog.base.map((b) => ({ kind: b.key, label: b.label, short: shortMarkerLabel(b.key, b.label) }));
  const custom: Item[] = catalog.custom.map((c) => ({ kind: `${CUSTOM_KIND_PREFIX}${c.id}`, label: c.label, short: c.label }));

  const commit = async (item: Item) => {
    if (busy) return;
    setBusy(item.kind);
    const clientId = makeClientId();
    try {
      await percorsoWrite(point.sessionId, (confirmOther) =>
        regloApi.addRoadMarker(point.sessionId, {
          clientId,
          kind: item.kind,
          label: item.label,
          lat: point.lat,
          lng: point.lng,
          street: point.street,
          sentiment,
          manual: true,
          ...(confirmOther ? { confirmOtherInstructor: true } : {}),
        }),
      );
    } catch (e) {
      setBusy(null);
      if (!(e instanceof PercorsoEditCancelled)) {
        Alert.alert('Segnalazione non aggiunta', e instanceof Error && e.message ? e.message : 'Riprova tra poco.');
      }
      return;
    }
    await refreshRoadPercorso();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    percorsoAdd.set(null);
    // Via questo foglio e il mirino sotto: resta il «Percorso» aggiornato.
    router.dismiss(2);
  };

  const lead = [point.atMs != null ? formatHm(point.atMs) : null, point.street].filter(Boolean).join(' · ');

  return (
    <FormSheet busy={busy != null} testID="road-add-kind">
      <Text style={s.title} accessibilityRole="header">Cosa è successo?</Text>
      {lead ? <Text style={s.lead}>{lead}</Text> : null}
      <View style={s.seg}>
        <Segmented
          options={[
            { value: 'bad', label: 'Da migliorare', testID: 'road-add-bad' },
            { value: 'good', label: 'Fatto bene', testID: 'road-add-good' },
          ]}
          value={sentiment}
          onChange={(v) => {
            if (busy) return;
            setSentiment(v);
          }}
        />
      </View>
      <RoadKindGrid
        items={base.map((b) => ({ kind: b.kind, label: b.short }))}
        onPick={(k) => {
          const item = base.find((b) => b.kind === k);
          if (item) void commit(item);
        }}
        disabled={busy != null}
        pendingKind={busy}
        testIDPrefix="road-add"
      />
      {custom.length ? (
        <>
          <Text style={s.section}>Della tua autoscuola</Text>
          <RoadKindGrid
            items={custom.map((c) => ({ kind: c.kind, label: c.short }))}
            onPick={(k) => {
              const item = custom.find((c) => c.kind === k);
              if (item) void commit(item);
            }}
            disabled={busy != null}
            pendingKind={busy}
            testIDPrefix="road-add"
          />
        </>
      ) : null}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  title: { ...V2_TYPE.title },
  lead: { ...V2_TYPE.callout, marginTop: ab(4) },
  seg: { marginTop: ab(24), marginBottom: ab(24) },
  section: { ...V2_TYPE.sectionTitle, marginTop: ab(28), marginBottom: ab(12) },
});
