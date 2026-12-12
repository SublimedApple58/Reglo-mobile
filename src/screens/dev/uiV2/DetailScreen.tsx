import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { V2, V2_GUTTER, V2_MOTION, V2_TYPE } from '../../../theme/v2';
import { Bone, Button, Card, RowCard, SkeletonPulse, ZoomDetail } from '../../../components/v2';
import { RouteArt } from './RouteArt';
import { CardText, LessonHero } from './LessonCard';
import { DEMO_META, DemoLessonExtra, extraKey, fetchExtra, lessonById, localStore, useLocal, withLocal } from './data';

/**
 * Dettaglio della guida: nasce dalla card con lo zoom (`ZoomDetail`: nativo su
 * iOS, Reanimated su Android). Qui c'è solo il contenuto.
 */
export function UiV2DetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const local = useLocal();
  const base = lessonById(id);
  const lesson = base ? withLocal(base, local) : undefined;
  if (!lesson) return null;
  return (
    <ZoomDetail id={lesson.id} hero={<LessonHero lesson={lesson} />} cardFooter={<CardText lesson={lesson} />}>
      <DetailBody lessonId={lesson.id} onMove={() => router.push({ pathname: '/dev/ui-v2-sposta', params: { id: lesson.id } })} />
    </ZoomDetail>
  );
}

/**
 * Corpo del dettaglio. Ciò che la card sa (nome, ora, auto, luogo) c'è subito;
 * il resto arriva dalla cache o dal prefetch partito al tocco, e solo se manca
 * ancora si vede lo skeleton con la forma vera.
 */
function DetailBody({ lessonId, onMove }: { lessonId: string; onMove: () => void }) {
  const local = useLocal();
  const base = lessonById(lessonId)!;
  const lesson = withLocal(base, local);
  const extra = useQuery({ queryKey: extraKey(lessonId), queryFn: () => fetchExtra(lessonId), staleTime: 60_000, meta: DEMO_META });
  const dayLabel = lesson.day === 'oggi' ? 'Oggi' : 'Domani';
  const [keysTip, setKeysTip] = useState(true);

  return (
    <View style={s.body}>
      <Text style={s.title}>{lesson.student}</Text>
      <Text style={s.when}>
        {dayLabel} · {lesson.start}–{lesson.end}
      </Text>
      <Text style={s.meta}>
        {lesson.vehicle} · {lesson.place}
      </Text>

      {/* Una sola card protagonista: ciò che c'è da fare. */}
      {lesson.due ? (
        <Card style={s.hero2}>
          <Text style={s.heroLabel}>Da pagare</Text>
          <Text style={s.heroValue}>{lesson.due} €</Text>
          <Button label="Segna come pagata" onPress={() => localStore.markPaid(lessonId)} style={{ marginTop: 16 }} />
        </Card>
      ) : null}

      <View style={s.rows}>
        <Row label="Presenza" value="Presente" />
        {lesson.due ? null : <Row label="Pagamento" value="Pagata" />}
        <Row label="Durata" value="1 h" last />
      </View>

      {/* Righe-card stile «Check-in / Ordina la spesa» (riferimenti Airbnb):
          miniatura a sinistra, titolo, una riga grigia, ombra leggera. */}
      <Text style={s.section}>Prima della guida</Text>
      <View style={s.rowCards}>
        <RowCard
          thumb={<RouteArt route={lesson.route} map={lesson.map} width={60} height={60} />}
          title="Punto d'incontro"
          subtitle={`${lesson.place} · 10 minuti prima`}
        />
        <RowCard icon={DOCUMENTI} title="Documenti da portare" subtitle="Foglio rosa e documento d'identità" />
        {keysTip ? (
          <RowCard
            tone="suggestion"
            icon={CHIAVI}
            title="Ritira le chiavi della Panda"
            subtitle="In segreteria, entro le 8:45"
            onDismiss={() => setKeysTip(false)}
          />
        ) : null}
      </View>

      <Text style={s.section}>Percorso dell'allievo</Text>
      {extra.data ? (
        <ExtraBlock extra={extra.data} />
      ) : (
        <SkeletonPulse>
          <Bone w={180} h={20} />
          <Bone w="100%" h={8} r={4} style={{ marginTop: 12 }} />
          <Bone w={220} h={15} style={{ marginTop: 12 }} />
          <View style={{ marginTop: 28, gap: 18 }}>
            {[0, 1].map((i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 14 }}>
                <Bone w={44} h={17} />
                <Bone w={240} h={17} />
              </View>
            ))}
          </View>
        </SkeletonPulse>
      )}

      <Button label="Sposta la guida" variant="secondary" onPress={onMove} style={{ marginTop: 32 }} />
    </View>
  );
}

function ExtraBlock({ extra }: { extra: DemoLessonExtra }) {
  const pct = Math.min(1, extra.hoursDone / extra.hoursTotal);
  const done = `${Math.floor(extra.hoursDone)} h${extra.hoursDone % 1 ? ` ${Math.round((extra.hoursDone % 1) * 60)}` : ''}`;
  return (
    <FadeInView>
        <Text style={s.hours}>
          {done} <Text style={s.hoursOf}>di {extra.hoursTotal} h obbligatorie</Text>
        </Text>
        <View style={s.bar}>
          <View style={[s.barFill, { width: `${pct * 100}%` }]} />
        </View>
        <Text style={s.meta}>Ultima guida: {extra.lastLesson}</Text>
        {extra.notes.length ? (
          <View style={{ marginTop: 22 }}>
            {extra.notes.map((n, i) => (
              <View key={i} style={[s.note, i === extra.notes.length - 1 && { borderBottomWidth: 0 }]}>
                <Text style={s.noteAt}>{n.at}</Text>
                <Text style={s.noteText}>{n.text}</Text>
              </View>
            ))}
          </View>
        ) : null}
    </FadeInView>
  );
}

/** Dati arrivati: dissolvenza di 200 ms, nient'altro. */
function FadeInView({ children }: { children: React.ReactNode }) {
  const o = useSharedValue(0);
  useEffect(() => {
    o.value = withTiming(1, V2_MOTION.fade);
  }, [o]);
  const a = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={a}>{children}</Animated.View>;
}

function Row({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[s.row, last && { borderBottomWidth: 0 }]}>
      <Text style={s.rowLabel}>{label}</Text>
      <Text style={s.rowValue}>{value}</Text>
    </View>
  );
}

const DOCUMENTI = require('../../../../assets/icons3d-ai/contratto.png');
const CHIAVI = require('../../../../assets/icons3d-ai/chiavi.png');

const s = StyleSheet.create({
  rowCards: { gap: 12 },
  body: { paddingHorizontal: V2_GUTTER, paddingTop: 24 },
  title: { ...V2_TYPE.title },
  when: { ...V2_TYPE.body, marginTop: 6, fontVariant: ['tabular-nums'] },
  meta: { ...V2_TYPE.callout, marginTop: 4 },
  hero2: { marginTop: 24 },
  heroLabel: { ...V2_TYPE.footnote },
  heroValue: { fontSize: 34, fontWeight: '600', color: V2.ink, letterSpacing: -0.6, marginTop: 2, fontVariant: ['tabular-nums'] },
  rows: { marginTop: 20 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 52,
    borderBottomWidth: 0.5,
    borderBottomColor: V2.line,
  },
  rowLabel: { ...V2_TYPE.body },
  rowValue: { ...V2_TYPE.body, color: V2.ink2 },
  section: { ...V2_TYPE.headline, marginTop: 32, marginBottom: 14 },
  hours: { fontSize: 22, fontWeight: '600', color: V2.ink, letterSpacing: -0.3 },
  hoursOf: { fontSize: 15, fontWeight: '400', color: V2.ink2, letterSpacing: 0 },
  bar: { height: 8, borderRadius: 4, backgroundColor: V2.fill, marginTop: 12, marginBottom: 12, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4, backgroundColor: V2.lime },
  note: {
    flexDirection: 'row',
    gap: 14,
    paddingVertical: 14,
    borderBottomWidth: 0.5,
    borderBottomColor: V2.line,
  },
  noteAt: { ...V2_TYPE.callout, color: V2.ink3, width: 44, fontVariant: ['tabular-nums'] },
  noteText: { ...V2_TYPE.body, flex: 1, fontSize: 16 },
});
