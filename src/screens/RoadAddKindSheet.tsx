import React, { useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { FormSheet } from '../components/SheetScaffold';
import { ClaySegmented } from '../components/clay';
import { CLAY, CLAY_SHADOW } from '../theme';
import * as Haptics from '../utils/haptics';
import { regloApi } from '../services/regloApi';
import { CUSTOM_KIND_PREFIX, markerArt, shortMarkerLabel } from '../road/markerArt';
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
 */
export function RoadAddKindSheet() {
  const router = useRouter();
  const catalog = useRoadSelector((s) => s.catalog);
  const [point] = useState(() => percorsoAdd.get());
  const [sentiment, setSentiment] = useState<Sentiment>('bad');
  const [busy, setBusy] = useState<string | null>(null);

  if (!point) return <FormSheet title="Cosa è successo?" testID="road-add-kind" />;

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

  const renderGrid = (items: Item[]) => (
    <View style={s.grid}>
      {items.map((item) => (
        <Pressable
          key={item.kind}
          onPress={() => void commit(item)}
          disabled={busy != null}
          style={s.tile}
          accessibilityRole="button"
          accessibilityLabel={item.label}
          testID={`road-add-${item.kind}`}
        >
          {({ pressed }) => (
            <>
              <View style={[s.sq, pressed ? [CLAY_SHADOW.sink, s.sqPressed] : CLAY_SHADOW.raiseSm]}>
                {busy === item.kind ? (
                  <ActivityIndicator size="small" color={CLAY.ink3} />
                ) : (
                  <Image source={markerArt(item.kind)} style={s.sqImg} resizeMode="contain" />
                )}
              </View>
              <Text style={s.tileTx} numberOfLines={2}>{item.short}</Text>
            </>
          )}
        </Pressable>
      ))}
    </View>
  );

  return (
    <FormSheet
      title={sentiment === 'good' ? 'Cosa è andato bene?' : 'Cosa è da migliorare?'}
      subtitle={[point.street, point.atMs != null ? formatHm(point.atMs) : null].filter(Boolean).join(' · ') || undefined}
      busy={busy != null}
      testID="road-add-kind"
    >
      <ClaySegmented
        options={[
          { value: 'good' as Sentiment, label: 'Fatto bene', testID: 'road-add-good' },
          { value: 'bad' as Sentiment, label: 'Da migliorare', testID: 'road-add-bad' },
        ]}
        value={sentiment}
        onChange={(v) => {
          if (busy) return;
          setSentiment(v);
        }}
      />
      <View>
        {renderGrid(base)}
        {custom.length ? (
          <>
            <Text style={s.sec}>Della tua autoscuola</Text>
            <View style={{ marginTop: 10 }}>{renderGrid(custom)}</View>
          </>
        ) : null}
      </View>
    </FormSheet>
  );
}

// Stesse misure della griglia di «Segnala» (`app/road/segnala.tsx`).
const s = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 20, rowGap: 16, marginHorizontal: -3 },
  tile: { width: '25%', alignItems: 'center', gap: 8, paddingHorizontal: 3 },
  sq: { width: 74, height: 74, borderRadius: 24, backgroundColor: CLAY.surface, alignItems: 'center', justifyContent: 'center' },
  sqPressed: { transform: [{ scale: 0.96 }] },
  sqImg: { width: 48, height: 48 },
  tileTx: { fontSize: 12.5, fontWeight: '400', color: CLAY.ink2, textAlign: 'center', lineHeight: 15, letterSpacing: -0.1 },
  sec: { fontSize: 13, fontWeight: '500', color: CLAY.ink3, marginTop: 22, letterSpacing: -0.05 },
});
