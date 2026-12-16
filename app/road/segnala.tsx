import React, { useMemo, useState } from 'react';
import { Alert, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import * as Haptics from '../../src/utils/haptics';
import { roadStore, useRoadSelector, type RoadSentiment } from '../../src/road/roadStore';
import { Button, FormSheet, Segmented, TextField } from '../../src/components/v2';
import { V2, V2_RADIUS_SMALL, V2_TYPE, ab } from '../../src/theme/v2';
import { recordRoadMarker } from '../../src/road/roadActions';
import { CUSTOM_KIND_PREFIX, markerArt, shortMarkerLabel } from '../../src/road/markerArt';
import { formatHm } from '../../src/road/format';
import { SHEET_NIGHT, useSheetNight } from '../../src/theme/night';
import { GroupWhoRow } from '../../src/components/road/GroupParts';
import { currentDriverId, defaultMarkTarget, firstNameOf, presentOf } from '../../src/road/group';

type Item = { kind: string; label: string; short: string };

/**
 * REG-638 — «Cosa è da migliorare?» / «Cosa è andato bene?». In testa il segno
 * (fatto bene / da migliorare), che resta per la sessione. Form sheet nativo che abbraccia il contenuto
 * (FORM_SHEET, §13.2.1: la radice è lo scroll del foglio). Tocco = segnala subito sul punto in cui sei e chiude;
 * pressione lunga = prima una nota (Alert.prompt su iOS, campo qui su Android).
 *
 * v2 (13/12/2026): titolo centrato accanto alla X, segmentato v2 trascinabile,
 * tessere come le categorie di Airbnb (icona 3D su quadrato grigio tenue,
 * raggio 12, nome 13 sotto), niente rilievo clay né frase di servizio.
 */
export default function SegnalaSheet() {
  const router = useRouter();
  // Ricca 7: di notte tessere e testi scuri come il foglio.
  const night = useSheetNight();
  const catalog = useRoadSelector((s) => s.catalog);
  const street = useRoadSelector((s) => s.street);
  const sentimentMode = useRoadSelector((s) => s.sentimentMode);
  const good = sentimentMode === 'good';
  const setMode = (m: RoadSentiment) => {
    if (m === sentimentMode) return;
    Haptics.selectionAsync().catch(() => undefined);
    roadStore.setSentimentMode(m);
  };
  const [noteFor, setNoteFor] = useState<Item | null>(null);
  const [note, setNote] = useState('');
  const [openedAt] = useState(() => new Date().toISOString());

  // REG-801: nei gruppi la segnalazione è di UN allievo. In testa i presenti:
  // chi è alla guida è già scelto (auto), altrimenti l'ultimo scelto (moto).
  const group = useRoadSelector((s) => s.session?.mode === 'group');
  const participants = useRoadSelector((s) => s.participants);
  const turns = useRoadSelector((s) => s.turns);
  const lastTarget = useRoadSelector((s) => s.markTarget);
  const present = useMemo(() => presentOf(participants), [participants]);
  const [picked, setPicked] = useState<string | null>(null);
  const target = group
    ? picked && present.some((p) => p.studentId === picked)
      ? picked
      : defaultMarkTarget({ participants, turns, last: lastTarget })
    : null;
  const driver = group ? currentDriverId(turns) : null;
  const driverName = driver ? present.find((p) => p.studentId === driver)?.name ?? null : null;

  const base: Item[] = catalog.base.map((b) => ({ kind: b.key, label: b.label, short: shortMarkerLabel(b.key, b.label) }));
  const custom: Item[] = catalog.custom.map((c) => ({
    kind: `${CUSTOM_KIND_PREFIX}${c.id}`,
    label: c.label,
    short: c.label,
  }));

  const commit = (item: Item, withNote?: string | null) => {
    if (group && !target) {
      // Nessuno scelto (moto, prima segnalazione): prima l'allievo.
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    void recordRoadMarker({
      kind: item.kind,
      label: item.label,
      note: withNote ?? null,
      sentiment: sentimentMode,
      openedAt: Date.parse(openedAt),
      ...(target ? { studentId: target } : {}),
    });
    router.back();
  };

  const onLongPress = (item: Item) => {
    Haptics.selectionAsync().catch(() => undefined);
    if (Platform.OS === 'ios') {
      Alert.prompt(
        item.label,
        'Aggiungi una nota alla segnalazione.',
        [
          { text: 'Annulla', style: 'cancel' },
          { text: 'Segna', onPress: (text?: string) => commit(item, text ?? null) },
        ],
        'plain-text',
        undefined,
        undefined,
        { userInterfaceStyle: night ? 'dark' : 'light' },
      );
      return;
    }
    setNote('');
    setNoteFor(item);
  };

  const renderGrid = (items: Item[]) => (
    <View style={s.grid}>
      {items.map((item) => (
        <Pressable
          key={item.kind}
          onPress={() => commit(item)}
          onLongPress={() => onLongPress(item)}
          delayLongPress={380}
          style={s.tile}
          accessibilityRole="button"
          accessibilityLabel={item.label}
          testID={`road-mk-${item.kind}`}
        >
          {({ pressed }) => (
            <>
              {/* Icona sul fondo, come le categorie di Airbnb (niente quadrato grigio, 16/12/2026); premuta si stringe appena. */}
              <View style={[s.sq, night && n.sq, pressed && s.sqPressed]}>
                <Image source={markerArt(item.kind)} style={s.sqImg} resizeMode="contain" />
              </View>
              <Text style={[s.tileTx, night && n.ink2]} numberOfLines={2}>{item.short}</Text>
            </>
          )}
        </Pressable>
      ))}
    </View>
  );

  return (
    <FormSheet
      title={good ? 'Cosa è andato bene?' : 'Cosa è da migliorare?'}
      testID="road-segnala-sheet"
    >

      {group ? (
        <GroupWhoRow
          people={present}
          value={target}
          onChange={setPicked}
          hint={driverName ? `${firstNameOf(driverName)} è alla guida` : target ? null : 'Di chi è?'}
        />
      ) : null}

      <Segmented
        options={[
          { value: 'good' as RoadSentiment, label: 'Fatto bene', testID: 'road-sentiment-good' },
          { value: 'bad' as RoadSentiment, label: 'Da migliorare', testID: 'road-sentiment-bad' },
        ]}
        value={sentimentMode}
        onChange={setMode}
      />

      <View>
        {renderGrid(base)}
        {custom.length ? (
          <>
            <Text style={[s.sec, night && n.ink3]}>Della tua autoscuola</Text>
            <View style={{ marginTop: 10 }}>{renderGrid(custom)}</View>
          </>
        ) : null}

        {noteFor ? (
          <View style={s.noteBox}>
            <Text style={[s.noteTitle, night && n.ink]}>{noteFor.label}: aggiungi una nota</Text>
            <TextField
              label="Nota"
              value={note}
              onChangeText={setNote}
              placeholder="Cosa è successo"
              autoFocus
              multiline
              maxLength={500}
              style={s.noteInput}
            />
            <View style={s.noteActions}>
              <Button size="medium" variant="secondary" label="Annulla" onPress={() => setNoteFor(null)} style={s.noteBtn} />
              <Button size="medium" label="Segna" onPress={() => commit(noteFor, note)} style={s.noteBtn} />
            </View>
          </View>
        ) : null}
      </View>
      {/* v2 (piano 006): dove e quando non stanno in testata: in fondo, grigi. */}
      <Text style={[s.where, night && n.ink3]} testID="road-segnala-where">{['Qui', street, formatHm(openedAt)].filter(Boolean).join(' · ')}</Text>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: ab(20), rowGap: ab(16), marginHorizontal: -4 },
  tile: { width: '25%', alignItems: 'center', gap: ab(8), paddingHorizontal: 4 },
  // Icona 3D trasparente sul fondo, niente riquadro grigio dietro (Tiziano 16/12/2026: niente box nel box).
  sq: { width: ab(72), height: ab(72), alignItems: 'center', justifyContent: 'center' },
  sqPressed: { transform: [{ scale: 0.96 }], opacity: 0.85 },
  sqImg: { width: ab(60), height: ab(60) },
  tileTx: { ...V2_TYPE.footnote, color: V2.ink, textAlign: 'center' },
  sec: { ...V2_TYPE.sectionTitle, marginTop: ab(24) },
  where: { ...V2_TYPE.meta, marginTop: ab(20) },
  noteBox: { marginTop: ab(20), gap: ab(12) },
  noteTitle: { ...V2_TYPE.rowTitle },
  noteInput: { minHeight: ab(56), textAlignVertical: 'top' },
  noteActions: { flexDirection: 'row', gap: ab(10) },
  noteBtn: { flex: 1 },
});

const n = StyleSheet.create({
  sq: {},
  ink: { color: SHEET_NIGHT.ink },
  ink2: { color: SHEET_NIGHT.ink2 },
  ink3: { color: SHEET_NIGHT.ink3 },
});
