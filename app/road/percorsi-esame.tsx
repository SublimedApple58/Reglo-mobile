import React, { useEffect, useState } from 'react';
import { V2 } from '../../src/theme/v2';
import { LoadingDots } from '../../src/components/v2/LoadingDots';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { FormSheet } from '../../src/components/v2';
import { RouteThumbV2, ThumbRow } from '../../src/components/road/RoadRowsV2';
import { V2_TYPE, ab } from '../../src/theme/v2';
import { SHEET_NIGHT, useSheetNight } from '../../src/theme/night';
import { formatKm } from '../../src/road/format';
import { examRoutesStore, useExamRouteGroups } from '../../src/road/examRoutesStore';
import { tryExamRoute } from '../../src/road/roadActions';
import type { RoadExamRoute } from '../../src/types/regloApi';

const MONTHS = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];

const dayOf = (iso: string | null | undefined) => {
  if (!iso) return null;
  const d = new Date(iso);
  if (d.toDateString() === new Date().toDateString()) return 'oggi';
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};
/**
 * R4c «Prova un percorso d'esame» (anteprima approvata da Tiziano il
 * 10/11/2026): i percorsi d'esame raggruppati per esaminatore (iniziali nelle
 * intestazioni, «Senza esaminatore» in fondo), miniatura sulla mappa vera con
 * la linea d'esame (oggi tratteggio grafite, 26/12/2026). Un tocco mette il percorso nel giro di questa guida.
 *
 * v2 (13/12/2026): titolo centrato, un titolo di sezione per esaminatore
 * (18/600, sotto il grigio «N percorsi · ultimo esame …»; via le iniziali in
 * rilievo), righe v2 con la miniatura 64 e il tracciato nero in SVG (DS
 * §1.1.2: le miniature nelle liste restano nere), tre puntini sulla riga che
 * sta entrando nel giro.
 */
export default function PercorsiEsameSheet() {
  const router = useRouter();
  const night = useSheetNight();
  const groups = useExamRouteGroups();
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => {
    void examRoutesStore.load();
  }, []);

  const pick = async (r: RoadExamRoute) => {
    if (busy) return;
    setBusy(r.id);
    const ok = await tryExamRoute(r.id);
    setBusy(null);
    if (ok) router.back();
  };

  const sub = (r: RoadExamRoute) =>
    [`${formatKm(r.lengthMeters)} km`, r.origin === 'exam' ? `registrato ${dayOf(r.examAt ?? r.createdAt) ?? ''}`.trim() : 'disegnato'].join(' · ');

  return (
    <FormSheet title="Prova un percorso d'esame" testID="road-exam-routes-sheet">
      {groups == null ? (
        <View style={s.loading}>
          <LoadingDots color={night ? SHEET_NIGHT.ink3 : V2.ink3} />
        </View>
      ) : groups.length === 0 ? (
        <Text style={[s.empty, night && { color: SHEET_NIGHT.ink3 }]}>
          Ancora nessun percorso d'esame. Si registrano con Road Exam dal foglio dell'esame.
        </Text>
      ) : (
        groups.map((g) => (
          <View key={g.key || 'none'}>
            <Text style={[s.gt, night && { color: SHEET_NIGHT.ink }]}>{g.name ?? 'Senza esaminatore'}</Text>
            <Text style={[s.gs, night && { color: SHEET_NIGHT.ink3 }]}>
              {[
                g.routes.length === 1 ? '1 percorso' : `${g.routes.length} percorsi`,
                g.name ? (g.lastExamAt ? `ultimo esame ${dayOf(g.lastExamAt)}` : null) : 'li assegna il titolare',
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            <View style={s.rows}>
              {g.routes.map((r) => (
                <ThumbRow
                  key={`${g.key}:${r.id}`}
                  leading={<RouteThumbV2 thumb={r.path} />}
                  title={r.name}
                  subtitle={sub(r)}
                  chevron={busy !== r.id}
                  trailing={busy === r.id ? <LoadingDots color={night ? SHEET_NIGHT.ink3 : V2.ink3} /> : undefined}
                  onPress={() => void pick(r)}
                  testID={`road-exam-route-${r.id}`}
                />
              ))}
            </View>
          </View>
        ))
      )}
      {/* v2 (piano 006): niente sottotitolo nella testata; la spiegazione sta in fondo, grigia. */}
      {groups?.length ? (
        <Text style={[s.note, night && { color: SHEET_NIGHT.ink3 }]}>Il percorso che scegli va nel giro di questa guida.</Text>
      ) : null}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  loading: { paddingVertical: 32, alignItems: 'center' },
  empty: { ...V2_TYPE.callout, paddingVertical: 8 },
  gt: { ...V2_TYPE.sectionTitle, marginTop: ab(24) },
  gs: { ...V2_TYPE.meta, marginTop: 2 },
  rows: { marginTop: ab(8) },
  note: { ...V2_TYPE.meta, marginTop: ab(16) },
});
