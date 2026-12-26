import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  runOnJS,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from '../../utils/haptics';
import type { AutoscuolaAppointmentWithRelations, InstructorBlock } from '../../types/regloApi';
import { useAutoscuolaSettings } from '../../hooks/queries/useAutoscuolaSettings';
import { AUTOMATIC_MARKER_WIDTH, resolveAgendaColorConfig, type AgendaColorConfig } from '../../utils/agendaColors';
import { EXAM_LOOK, NO_SHOW_INK, groupLook, agendaBlockShadow, blockLabel, guideLook, type AgendaLook } from '../../utils/agendaLook';
import { agendaVehicleLabel, showVehicleOnBlocks } from '../../utils/agendaVehicle';
import { BLOCK_PRESENTATION, blockKindOf, isExamPlaceholder } from '../../utils/weeklyAgenda';
import { EventFaces, eventFacesMinHeight, eventPeople, isGroupEmptySeat, type EventPerson } from '../agenda/EventFaces';
import { BlockTitle } from '../agenda/BlockTitle';
import { instructorShortName, layoutLanes, type LaneItem, type LaneOverflow } from '../../utils/agendaLanes';
import { agendaSlotSheetStore } from '../../stores/agendaSlotSheetStore';
import { useTabBarOverlap } from '../tabBarSpace';
import { Face } from '../v2/Face';
import { InstructorMenuTrigger, type InstructorMenuSpec } from './InstructorMenu';
import { StripeFill, PAUSE_EDGE } from '../agenda/StripeFill';
import { formatLessonType, resolveAppointmentTypes } from '../../utils/lessonTypes';
import { SkeletonPulse } from '../v2/Skeleton';
import { useReveal } from '../v2/reveal';
import { V2 } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';
import {
  GhostBlock, GhostVeil,
  GridBookableSurface,
  fmtLongDay,
  fmtMin,
  freeSegments,
  useGhostDraft,
  useGhostDurations,
  useGhostPage,
  type GhostColumn,
  type GhostGeometry,
  type GhostInfo,
} from '../agenda/ghost';
import { buildSchoolDay, emptyInstructorDay, minutesOf, toDateKey, unaccompaniedExams, type InstructorDay } from './schoolDayModel';
import { examKindOf, examLabel, examLabelForType, isAnyExam } from '../../utils/examKind';
import type { AvailWindow, SchoolDayViewProps, SchoolInstructor } from './types';
import { useStableCallback } from '../../hooks/useStableCallback';

/**
 * Vista Giorno dell'Agenda (v2, 13/12/2026, tavola fase6/31 sul calendario di
 * Airbnb Host). Due usi, stesso disegno:
 * - «Tutti» (REG-794): una colonna per istruttore che scorre in orizzontale; la
 *   fila dei volti (28, nome 12/600 sotto) resta ferma in alto e segue lo
 *   scorrimento sul thread UI. Si disegnano solo le colonne vicine.
 * - «La mia» (`single`): una colonna sola a tutta larghezza, blocchi grandi
 *   (nome e «08:30 – 09:30 · Manovre · Fiat Panda» a 15/19, padding 5/12).
 * Ore «08:00» 12/600 nere in una colonna da 60, un'ora alta 49, griglia fino a
 * 18 dal bordo destro, non disponibile grigio #F7F7F7, blocchi raggio 8.
 * Il fantasma crea per l'istruttore della colonna toccata.
 */

const FIRST_HOUR = 7;
const LAST_HOUR = 24;
const DAY_MIN = FIRST_HOUR * 60;
const DAY_MAX = LAST_HOUR * 60;
const ROW_H = 49;
/** Colonna delle ore: etichetta larga 46 allineata a destra, poi 14 d'aria. */
const GUTTER_W = 60;
const HOUR_LABEL_W = 46;
/**
 * Margine a sinistra delle colonne (Tiziano 14/12/2026): lo scroll orizzontale
 * taglia ai suoi bordi, e il blocco provvisorio sollevato, le ombre e il
 * pallino dell'ora sporgevano a sinistra. Lo scroll entra di tanto nello spazio
 * libero a destra delle ore (60 − 46 = 14 pt) e il contenuto rientra della
 * stessa misura: le colonne restano dove sono, ma niente viene tagliato.
 */
const EDGE_BLEED = 12;
/** Margine destro della griglia (tavola 31). */
const RIGHT_PAD = 18;
/** Colonna minima di «Tutti»: tre istruttori in vista su un telefono da 390. */
const MIN_COL_W = 104;
/** Testata, variante A «colonne ariose» (Tiziano 18/12/2026): 12 sopra, volto 28, 6, nome 16, 12 sotto. */
const HEAD_H = 74;
const TOP_PAD = 12;
const GRID_H = (LAST_HOUR - FIRST_HOUR) * ROW_H;
/** Sotto questa altezza il blocco grande sta su una riga sola. */
const ONE_LINE_UNDER = 44;
/** Corsie dentro una colonna (sovrapposizioni dello stesso istruttore, rare). */
const LANE_MIN_W = 40;
const LANE_GAP = 2;
const GROUP_CAPACITY = 3; // fallback — real capacity comes from the BE row annotation

const yOf = (min: number) => ((min - DAY_MIN) / 60) * ROW_H;
const tintShadow = agendaBlockShadow;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const spanOf = (startsAt: string, endsAt: string | null | undefined): [number, number] => {
  const sm = minutesOf(startsAt);
  const dur = endsAt ? (new Date(endsAt).getTime() - new Date(startsAt).getTime()) / 60000 : 60;
  return [sm, sm + Math.max(dur, 1)];
};
const studentName = (a: AutoscuolaAppointmentWithRelations) =>
  [a.student?.firstName, a.student?.lastName].filter(Boolean).join(' ') || 'Guida';
/** Tipi della guida a parole («Manovre»), senza il generico «Guida». */
const lessonTypesLabel = (a: AutoscuolaAppointmentWithRelations) =>
  resolveAppointmentTypes(a)
    .filter((x) => !isAnyExam(x) && !['guida', 'group_lesson'].includes(x.trim().toLowerCase()))
    .map(formatLessonType)
    .join(', ');

/* ------------------------------------------------------------------ */
/*  Testata di una colonna: volto e nome                               */
/* ------------------------------------------------------------------ */

// Solo volto e nome (Tiziano 18/12/2026: via «1 guida», «Libero», «Malattia» sotto il nome; malattia e ferie si
// vedono già come blocco tratteggiato nella colonna). Il tocco apre il menu dell'istruttore (Settimana, Chiama,
// Disponibilità, Assenze, Segna malattia).
const InstructorHead = React.memo(function InstructorHead({
  ins,
  left,
  width,
  onPress,
  menu,
}: {
  ins: SchoolInstructor;
  left: number;
  width: number;
  onPress: (id: string) => void;
  menu?: InstructorMenuSpec | null;
}) {
  const label = ins.isMe ? 'Tu' : instructorShortName(ins.name);
  return (
    <InstructorMenuTrigger
      menu={menu}
      onPress={() => onPress(ins.id)}
      // Il nome sta già in testa al menu: la voce resta corta (con «di Marco B.» andava a capo).
      primaryLabel={ins.isMe ? 'La tua settimana' : 'Settimana'}
      style={[s.head, { left, width }]}
      accessibilityRole="button"
      accessibilityLabel={ins.isMe ? 'La tua settimana' : `Settimana di ${ins.name}`}
      accessibilityHint={menu ? 'Apre il menu: settimana, chiama, disponibilità, assenze o malattia' : undefined}
      testID={`school-head-${ins.id}`}
    >
      <Face userId={ins.userId} name={ins.name} size={28} />
      <Text style={s.headName} numberOfLines={1}>{label}</Text>
    </InstructorMenuTrigger>
  );
});

/* ------------------------------------------------------------------ */
/*  Una colonna: disponibilità e impegni di un istruttore              */
/* ------------------------------------------------------------------ */

type ColumnProps = {
  colIdx: number;
  ins: SchoolInstructor;
  day: InstructorDay;
  date: Date;
  /** Fasce del giorno; `null` = nessun dato di disponibilità (tutto bianco). */
  avail: AvailWindow[] | null;
  colorConfig: AgendaColorConfig;
  showVehicle: boolean;
  onPressAppointment: (a: AutoscuolaAppointmentWithRelations) => void;
  onPressExam: (appts: AutoscuolaAppointmentWithRelations[]) => void;
  onPressGroupLesson: (groupLessonId: string) => void;
  onPressBlock?: (b: InstructorBlock) => void;
  /** Opacità dei blocchi all'arrivo dei dati (`useReveal`, fase 4). */
  revealStyle: ReturnType<typeof useAnimatedStyle>;
  colW: number;
  /** «La mia»: una colonna sola, blocchi grandi. */
  single: boolean;
};

const SchoolColumn = React.memo(function SchoolColumn({
  colIdx, ins, day, date, avail, colorConfig, showVehicle,
  onPressAppointment, onPressExam, onPressGroupLesson, onPressBlock, revealStyle, colW, single,
}: ColumnProps) {
  const router = useRouter();
  const x = colIdx * colW;
  // Rientro dei blocchi: 2 per lato nelle colonne di «Tutti», nessuno nella colonna sola.
  const inset = single ? 0 : 2;
  const inner = colW - inset * 2;

  // Corsie (come il calendario iOS) solo se lo stesso istruttore ha due impegni insieme.
  const lanes = useMemo(() => {
    const items: LaneItem[] = [];
    const detail = new Map<string, { start: number; end: number; text: string; open: () => void }>();
    const add = (key: string, [start, end]: [number, number], text: string, open: () => void) => {
      items.push({ key, start, end });
      detail.set(key, { start, end, text: `${text} · ${fmtMin(start)} – ${fmtMin(end)}`, open });
    };
    for (const a of day.guide) add(`g:${a.id}`, spanOf(a.startsAt, a.endsAt), studentName(a), () => onPressAppointment(a));
    for (const appts of day.exams) {
      const n = appts.filter((a) => !isExamPlaceholder(a)).length;
      add(`e:${appts[0].id}`, spanOf(appts[0].startsAt, appts[0].endsAt), `${examLabelForType(appts[0].type) ?? 'Esame'} · ${plural(n, 'allievo', 'allievi')}`, () => onPressExam(appts));
    }
    for (const g of day.groups) {
      const a0 = g.appts[0];
      add(`gr:${g.groupLessonId ?? a0.id}`, spanOf(a0.startsAt, a0.endsAt), 'Guida di gruppo', () => { if (g.groupLessonId) onPressGroupLesson(g.groupLessonId); });
    }
    for (const b of day.blocks) {
      const [sm, em] = blockSpan(b, date);
      if (em <= sm) continue;
      add(`b:${b.id}`, [sm, em], blockLabel(b.reason, BLOCK_PRESENTATION[blockKindOf(b.reason)].short), () => onPressBlock?.(b));
    }
    return { ...layoutLanes(items, Math.floor(inner / LANE_MIN_W)), detail };
  }, [day, date, onPressAppointment, onPressExam, onPressGroupLesson, onPressBlock, inner]);

  const box = (key: string) => {
    const p = lanes.places.get(key);
    if (!p) return null;
    const w = inner / p.lanes;
    return { left: x + inset + p.lane * w, width: p.lanes > 1 ? w - LANE_GAP : w, big: single && p.lanes === 1 };
  };
  // Un blocco occupa la sua durata meno 1 sopra e 1 sotto (tavola 31).
  const topOf = (sm: number) => yOf(sm) + 1;
  const hOf = (sm: number, em: number, min: number) => Math.max(yOf(em) - yOf(sm) - 2, min);

  const openSlot = useCallback((ov: LaneOverflow) => {
    const rows = ov.all
      .map((key) => ({ key, ...lanes.detail.get(key)! }))
      .sort((a, b) => a.start - b.start);
    if (!rows.length) return;
    Haptics.selectionAsync();
    agendaSlotSheetStore.set({
      title: fmtLongDay(date),
      subtitle: `${ins.name} · ${plural(rows.length, 'impegno', 'impegni')}`,
      rows: rows.map((r) => ({ key: r.key, instructorName: ins.name, instructorUserId: ins.userId, detail: r.text })),
      onPick: (key) => lanes.detail.get(key)?.open(),
    });
    router.push('/(tabs)/home/agenda-slot');
  }, [lanes, date, ins, router]);

  return (
    <>
      <View pointerEvents="none" style={[s.col, { left: x, width: colW }, colIdx === 0 && s.colFirst]} />
      {/* Libero bianco, non disponibile grigio (tavola 31): si grigia il
          complemento delle fasce. Senza dati di disponibilità: tutto bianco. */}
      {avail ? freeSegments(avail.map((w) => [w.startMinutes, w.endMinutes] as [number, number]), DAY_MIN, DAY_MAX).map(([sm, em], i) => (
        <View
          key={`off-${i}`}
          pointerEvents="none"
          style={[
            s.off,
            single
              ? { left: x, width: colW, top: yOf(sm) + 1, height: yOf(em) - yOf(sm) - 1 }
              : { left: x + (colIdx === 0 ? 0 : 1), width: colW - (colIdx === 0 ? 0 : 1), top: yOf(sm) + 1, height: yOf(em) - yOf(sm) - 1 },
          ]}
        />
      )) : null}

      {/* Impegni in un livello che entra in dissolvenza (zIndex 3 come i
          blocchi: sopra le fasce prenotabili, sotto fantasma e linea dell'ora). */}
      <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, s.revealLayer, revealStyle]}>

      {day.guide.map((a) => {
        const b = box(`g:${a.id}`);
        if (!b) return null;
        const [sm, em] = spanOf(a.startsAt, a.endsAt);
        return (
          <GuideBlock
            key={a.id}
            appt={a}
            look={guideLook(a, colorConfig)}
            top={topOf(sm)}
            height={hOf(sm, em, 22)}
            left={b.left}
            width={b.width}
            big={b.big}
            startMin={sm}
            endMin={em}
            vehicle={showVehicle ? agendaVehicleLabel(a) : null}
            onPress={onPressAppointment}
          />
        );
      })}

      {day.exams.map((appts) => {
        const a0 = appts[0];
        const b = box(`e:${a0.id}`);
        if (!b) return null;
        const [sm, em] = spanOf(a0.startsAt, a0.endsAt);
        const people = eventPeople(appts, isExamPlaceholder);
        const n = people.length;
        // Fase3b A (Tiziano 17/12/2026): titolo, ora, chi va all'esame come volti; nel giorno largo anche i nomi.
        return (
          <EventBlock
            key={`e-${a0.id}`}
            look={EXAM_LOOK}
            // Sotto i 72 pt resta «Esame» come prima (la teoria la dice il segno del libro).
            title={b.big ? examLabel(examKindOf(a0.type) ?? 'driving') : b.width < 72 ? 'Esame' : examLabel(examKindOf(a0.type) ?? 'driving', b.width < 96 ? 'short' : 'cell')}
            sign={examKindOf(a0.type) === 'theory' ? 'book' : undefined}
            sub={b.big ? `${fmtMin(sm)} – ${fmtMin(em)} · ${plural(n, 'allievo', 'allievi')}` : `${fmtMin(sm)} · ${plural(n, 'allievo', 'allievi')}`}
            people={people}
            top={topOf(sm)}
            height={hOf(sm, em, 22)}
            left={b.left}
            width={b.width}
            big={b.big}
            onPress={() => onPressExam(appts)}
          />
        );
      })}

      {day.groups.map(({ groupLessonId, appts }) => {
        const a0 = appts[0];
        const b = box(`gr:${groupLessonId ?? a0.id}`);
        if (!b) return null;
        const [sm, em] = spanOf(a0.startsAt, a0.endsAt);
        const moto = a0.groupLessonKind === 'moto';
        const people = eventPeople(appts, isGroupEmptySeat);
        const n = people.length;
        const cap = a0.groupLessonCapacity ?? GROUP_CAPACITY;
        const free = Math.max(0, cap - n);
        // Fase3b A (Tiziano 17/12/2026): «Gruppo», l'ora, i volti e i posti liberi come puntini.
        return (
          <EventBlock
            key={`gr-${groupLessonId ?? a0.id}`}
            look={groupLook(appts, colorConfig)}
            title={b.big ? (moto ? 'Guida di gruppo moto' : 'Guida di gruppo') : moto ? 'Gruppo moto' : 'Gruppo'}
            sub={
              b.big
                ? `${fmtMin(sm)} – ${fmtMin(em)} · ${free ? `${plural(free, 'posto libero', 'posti liberi')} su ${cap}` : 'al completo'}`
                : `${fmtMin(sm)} · ${n} di ${cap}`
            }
            people={people}
            free={free}
            top={topOf(sm)}
            height={hOf(sm, em, 22)}
            left={b.left}
            width={b.width}
            big={b.big}
            onPress={() => { if (groupLessonId) onPressGroupLesson(groupLessonId); }}
          />
        );
      })}

      {day.blocks.map((block) => {
        const b = box(`b:${block.id}`);
        if (!b) return null;
        const [sm, em] = blockSpan(block, date);
        const theory = blockKindOf(block.reason) === 'theory';
        const height = hOf(sm, em, 20);
        const short = BLOCK_PRESENTATION[blockKindOf(block.reason)].short;
        const label = blockLabel(block.reason, short);
        // Titolo scritto a mano: a capo tra parole, al posto dell'orario.
        const titled = blockKindOf(block.reason) === 'generic' && label !== short && height >= 30;
        return (
          <Pressable
            key={`b-${block.id}`}
            onPress={() => onPressBlock?.(block)}
            disabled={!onPressBlock}
            style={[s.block, b.big && s.blockBig, !theory && PAUSE_EDGE, theory && s.blockSolid, { top: topOf(sm), height, left: b.left, width: b.width }, height < (b.big ? ONE_LINE_UNDER : 30) && s.oneLine]}
          >
            {theory ? null : <StripeFill radius={8} />}
            {titled ? (
              <BlockTitle title={label} style={b.big ? { ...s.blockName, ...s.blockNameBig } : s.blockName} width={b.width - (b.big ? 16 : 12) - 2} height={height - 8 - 2} />
            ) : b.big ? (
              <Text style={[s.blockName, s.blockNameBig]} numberOfLines={1}>
                {label}
                {height < ONE_LINE_UNDER ? `  ${fmtMin(sm)} – ${fmtMin(em)}` : ''}
              </Text>
            ) : (
              <Text style={s.blockName} numberOfLines={1}>{label}</Text>
            )}
            {height >= ONE_LINE_UNDER && !titled ? (
              <Text style={[s.blockTime, b.big && s.blockTimeBig]} numberOfLines={1}>{fmtMin(sm)} – {fmtMin(em)}</Text>
            ) : null}
          </Pressable>
        );
      })}

      {lanes.overflows.map((ov, i) => {
        const w = inner / ov.lanes;
        return (
          <Pressable
            key={`more-${i}`}
            onPress={() => openSlot(ov)}
            accessibilityRole="button"
            accessibilityLabel={`Altri ${ov.hidden.length} impegni di ${ins.name}`}
            style={({ pressed }) => [
              s.more,
              { top: topOf(ov.start), height: hOf(ov.start, ov.end, 22), left: x + inset + ov.lane * w, width: w - LANE_GAP, opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <Text style={s.moreTx}>+{ov.hidden.length}</Text>
          </Pressable>
        );
      })}
      </Animated.View>
    </>
  );
});

/** Inizio e fine (minuti) di un blocco dentro la griglia del giorno; i blocchi di più giorni si tagliano. */
function blockSpan(b: InstructorBlock, date: Date): [number, number] {
  const dayStart = new Date(date); dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(dayStart); dayEnd.setDate(dayEnd.getDate() + 1);
  const bs = new Date(b.startsAt);
  const be = new Date(b.endsAt);
  const sm = bs <= dayStart ? DAY_MIN : Math.max(minutesOf(b.startsAt), DAY_MIN);
  const em = be >= dayEnd ? DAY_MAX : Math.min(minutesOf(b.endsAt) || DAY_MAX, DAY_MAX);
  return [sm, em];
}

/* ------------------------------------------------------------------ */
/*  Blocchi                                                            */
/* ------------------------------------------------------------------ */

/**
 * Guida. Colonna di «Tutti»: cognome (o nome e cognome se c'è posto) 12/600 e
 * sotto l'orario 11. Colonna sola (`big`): nome e cognome 15/600 e sotto
 * «08:30 – 09:30 · Manovre · Fiat Panda» 15/400, padding 5/12; sotto i 44 pt
 * tutto su una riga.
 */
const GuideBlock = React.memo(function GuideBlock({
  appt, look, top, height, left, width, startMin, endMin, vehicle, big, onPress,
}: {
  appt: AutoscuolaAppointmentWithRelations;
  look: AgendaLook;
  top: number; height: number; left: number; width: number;
  startMin: number; endMin: number;
  vehicle: string | null;
  big: boolean;
  onPress: (a: AutoscuolaAppointmentWithRelations) => void;
}) {
  const noShow = (appt.status ?? '').trim().toLowerCase() === 'no_show';
  const time = `${fmtMin(startMin)} – ${fmtMin(endMin)}`;
  const box = [
    s.blk,
    big && s.blkBig,
    { top, height, left, width, backgroundColor: look.wash, opacity: look.muted ? 0.7 : 1, boxShadow: tintShadow(look.glow) },
    look.ring ? { borderWidth: AUTOMATIC_MARKER_WIDTH, borderColor: look.ring } : null,
  ];
  const a11y = `${studentName(appt)}, ${time}${noShow ? ', assente' : ''}`;
  if (big) {
    const sub = [noShow ? null : time, lessonTypesLabel(appt) || null, vehicle].filter(Boolean).join(' · ');
    const oneLine = height < ONE_LINE_UNDER;
    return (
      <Pressable onPress={() => onPress(appt)} style={({ pressed }) => [...box, oneLine && s.oneLine, pressed && s.pressed]} accessibilityRole="button" accessibilityLabel={a11y}>
        {oneLine ? (
          <Text style={[s.bigName, { color: look.text }]} numberOfLines={1}>
            {studentName(appt)}{'  '}
            <Text style={[s.bigSub, { color: noShow ? NO_SHOW_INK : look.sub }]}>{noShow ? 'Assente' : sub}</Text>
          </Text>
        ) : (
          <>
            <Text style={[s.bigName, { color: look.text }]} numberOfLines={1}>{studentName(appt)}</Text>
            <Text style={[s.bigSub, { color: look.sub }]} numberOfLines={1}>
              {noShow ? <><Text style={s.absent}>Assente</Text>{sub ? ` · ${sub}` : ''}</> : sub}
            </Text>
          </>
        )}
      </Pressable>
    );
  }
  const compact = height < 30;
  const name = width < 90 ? (appt.student?.lastName || studentName(appt)) : studentName(appt);
  return (
    <Pressable onPress={() => onPress(appt)} style={({ pressed }) => [...box, compact && s.oneLine, pressed && s.pressed]} accessibilityRole="button" accessibilityLabel={a11y}>
      {compact ? (
        <Text style={[s.blkName, { color: look.text }]} numberOfLines={1}>
          {name}{' '}
          <Text style={[s.blkSub, { color: noShow ? NO_SHOW_INK : look.sub }]}>{noShow ? 'Assente' : fmtMin(startMin)}</Text>
        </Text>
      ) : (
        <>
          <Text style={[s.blkName, { color: look.text }]} numberOfLines={1}>{name}</Text>
          <Text style={[s.blkSub, { color: noShow ? NO_SHOW_INK : look.sub }]} numberOfLines={1}>
            {noShow ? 'Assente' : fmtMin(startMin)}
          </Text>
          {vehicle && height >= 52 ? (
            <Text style={[s.blkSub, { color: look.sub }]} numberOfLines={1}>{vehicle}</Text>
          ) : null}
        </>
      )}
    </Pressable>
  );
});

/** Esame e guida di gruppo: tipo a parole, conteggio e ora. */
const EventBlock = React.memo(function EventBlock({
  look, title, sub, top, height, left, width, big, onPress, people, free, sign,
}: {
  look: AgendaLook;
  title: string;
  /** REG-1005 (D7): segno dell'esame di teoria (libro) davanti al titolo. */
  sign?: 'book';
  sub: string;
  top: number; height: number; left: number; width: number;
  big: boolean;
  onPress: () => void;
  /** Chi c'è (gruppo, esame): volti sotto l'ora se il blocco è abbastanza alto (piano 018 fase 6, fase3b A). */
  people?: EventPerson[];
  /** Posti liberi del gruppo: puntini dopo i volti. */
  free?: number;
}) {
  const oneLine = height < (big ? ONE_LINE_UNDER : 30);
  const faces = !oneLine && !!people && (people.length > 0 || !!free) && height >= eventFacesMinHeight(big);
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        s.blk,
        big && s.blkBig,
        { top, height, left, width, backgroundColor: look.wash, boxShadow: tintShadow(look.glow) },
        oneLine && s.oneLine,
        pressed && s.pressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${sub}`}
    >
      {oneLine ? (
        <Text style={[big ? s.bigName : s.blkName, { color: look.text }]} numberOfLines={1}>
          {sign ? <Ionicons name={sign} size={11} color={look.text} /> : null}{sign ? ' ' : ''}{title}{big ? '  ' : ' '}
          <Text style={[big ? s.bigSub : s.blkSub, { color: look.sub }]}>{sub}</Text>
        </Text>
      ) : (
        <>
          <Text style={[big ? s.bigName : s.blkName, { color: look.text }]} numberOfLines={1}>
            {sign ? <Ionicons name={sign} size={11} color={look.text} /> : null}{sign ? ' ' : ''}{title}
          </Text>
          <Text style={[big ? s.bigSub : s.blkSub, { color: look.sub }]} numberOfLines={1}>{sub}</Text>
          {faces ? (
            <EventFaces
              people={people!}
              free={free}
              big={big}
              width={width - (big ? 16 : 10)}
              ink={look.text}
              fill={look.wash}
              names={big}
              nameColor={look.sub}
            />
          ) : null}
        </>
      )}
    </Pressable>
  );
});

/* ------------------------------------------------------------------ */
/*  Vista                                                              */
/* ------------------------------------------------------------------ */

export function SchoolDayColumns({
  date,
  instructors,
  appointments,
  instructorBlocks,
  availability,
  holidays,
  loading,
  refreshing,
  onRefresh: onRefreshRaw,
  onPressAppointment: onPressAppointmentRaw,
  onPressExam: onPressExamRaw,
  onPressGroupLesson: onPressGroupLessonRaw,
  onPressBlock: onPressBlockRaw,
  onPressInstructor: onPressInstructorRaw,
  instructorMenu,
  onCreateAt: onCreateAtRaw,
  createKinds,
  carColor,
  ghostResetKey,
  allowedDurations,
  onGhostActiveChange: onGhostActiveChangeRaw,
  single = false,
}: SchoolDayViewProps) {
  // Gestori a identità fissa (piano 021 fase 2): la schermata li ricrea a ogni disegno e rompevano il memo di
  // colonne, testate e blocchi; ora un ridisegno della schermata non ridisegna la griglia.
  const onRefresh = useStableCallback(onRefreshRaw);
  const onPressAppointment = useStableCallback(onPressAppointmentRaw);
  const onPressExam = useStableCallback(onPressExamRaw);
  const onPressGroupLesson = useStableCallback(onPressGroupLessonRaw);
  const onPressBlock = useStableCallback(onPressBlockRaw);
  const onPressInstructor = useStableCallback(onPressInstructorRaw);
  const onCreateAt = useStableCallback(onCreateAtRaw);
  const onGhostActiveChange = useStableCallback(onGhostActiveChangeRaw);
  const { width } = useWindowDimensions();
  const barOverlap = useTabBarOverlap();
  // Fase 4 «zero spinner»: skeleton v2 solo se non c'è ancora niente, poi i
  // blocchi entrano in dissolvenza sopra lo skeleton che sfuma (200 ms).
  const reveal = useReveal(loading && appointments.length === 0);
  const n = instructors.length;
  // Larghezza di colonna: la colonna sola prende tutto lo spazio; in «Tutti»
  // tre colonne in vista (104 su un telefono da 390), di più scorrono.
  const avail_W = width - GUTTER_W - RIGHT_PAD;
  const COL_W = single ? avail_W : Math.max(MIN_COL_W, Math.floor(avail_W / Math.max(1, Math.min(n, 3))));
  const dateKey = toDateKey(date);
  const model = useMemo(
    () => buildSchoolDay(date, instructors, appointments, instructorBlocks),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dateKey, instructors, appointments, instructorBlocks],
  );
  const dayOf = useCallback((id: string) => model.get(id) ?? emptyInstructorDay(), [model]);
  // REG-1005: esami senza accompagnatore (teoria): nessuna colonna, una riga sopra.
  const loose = useMemo(
    () => unaccompaniedExams(date, appointments),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dateKey, appointments],
  );

  // Colore dei blocchi = «Aspetto agenda» (un solo punto: agendaLook).
  const agendaSettings = useAutoscuolaSettings();
  const colorConfig = useMemo(() => resolveAgendaColorConfig(agendaSettings.data), [agendaSettings.data]);
  const showVehicle = showVehicleOnBlocks(agendaSettings.data);

  /* ── Ora corrente (linea nera), aggiornata ogni minuto ── */
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  const now = new Date(nowMs);
  const isToday = toDateKey(now) === dateKey;
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const showNow = isToday && nowMin >= DAY_MIN && nowMin <= DAY_MAX;

  /* ── Scorrimento orizzontale: testata che segue + colonne vicine ── */
  const scrollX = useSharedValue(0);
  const colWSV = useSharedValue(COL_W);
  useEffect(() => { colWSV.value = COL_W; }, [COL_W, colWSV]);
  const lastCol = useSharedValue(0);
  const [firstCol, setFirstCol] = useState(0);
  const inView = Math.ceil((width - GUTTER_W) / COL_W) + 1;
  /*
   * Fluidità (Tiziano 18/12/2026, iPhone 12: «la riga degli avatar scatta»): durante lo scorrimento niente lavoro
   * React se non serve. Con poche colonne (tutte già montate) lo scroll non tocca lo stato; con tante, solo il
   * cambio della finestra di colonne, mai la fila dei volti (memo, menu calcolati una volta sola).
   */
  const allMounted = n <= inView + 1;
  const allMountedSV = useSharedValue(allMounted);
  useEffect(() => { allMountedSV.value = allMounted; }, [allMounted, allMountedSV]);
  /*
   * La finestra di colonne montate si aggiorna SOLO a scorrimento finito: un ridisegno React durante lo scroll mette
   * in pausa gli aggiornamenti di Reanimated e la fila dei volti (tradotta da `scrollX`) restava ferma 2-4 fotogrammi
   * e poi saltava (misurato a video, 18/12). Per questo la finestra è larga una schermata in più per lato.
   */
  const settle = (x: number) => {
    'worklet';
    if (allMountedSV.value) return;
    const c = Math.max(0, Math.floor(x / colWSV.value));
    if (c !== lastCol.value) {
      lastCol.value = c;
      runOnJS(setFirstCol)(c);
    }
  };
  const onHScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      scrollX.value = e.contentOffset.x;
    },
    onMomentumEnd: (e) => {
      settle(e.contentOffset.x);
    },
    onEndDrag: (e) => {
      // Senza slancio (dito fermo prima di alzarsi) non arriva `onMomentumEnd`.
      if (Math.abs(e.velocity?.x ?? 0) < 0.05) settle(e.contentOffset.x);
    },
  });
  const headTrack = useAnimatedStyle(() => ({ transform: [{ translateX: -scrollX.value }] }));
  const fromCol = allMounted ? 0 : Math.max(0, firstCol - inView);
  const toCol = allMounted ? n - 1 : Math.min(n - 1, firstCol + 2 * inView);
  // La fila dei volti: menu (oggetti nuovi a ogni chiamata) calcolati una volta per elenco, fila in memo.
  const heads = useMemo(
    () =>
      instructors.map((ins, i) => (
        <InstructorHead
          key={ins.id}
          ins={ins}
          left={i * COL_W}
          width={COL_W}
          onPress={onPressInstructor}
          menu={instructorMenu?.(ins.id)}
        />
      )),
    [instructors, COL_W, onPressInstructor, instructorMenu],
  );
  const visible = useMemo(() => {
    const list: number[] = [];
    for (let i = fromCol; i <= toCol; i++) list.push(i);
    return list;
  }, [fromCol, toCol]);

  /* ── Fantasma: colonna = istruttore ── */
  const { defaultDur } = useGhostDurations(allowedDurations);
  const isOutside = useCallback((info: GhostInfo) => {
    const wins = (info.instructorId ? availability[info.instructorId]?.[toDateKey(info.date)] : null) ?? [];
    return !wins.some((w) => w.startMinutes <= info.startMin && w.endMinutes >= info.startMin + info.durMin);
  }, [availability]);
  const { handleGhostChange, dismissGhost, ghostDismissTick, bar } = useGhostDraft({
    createKinds, carColor, onCreateAt, isOutside, ghostResetKey, onGhostActiveChange, barOverlap,
  });
  const columnAt = useCallback((col: number): GhostColumn | undefined => {
    const ins = instructors[Math.max(0, Math.min(n - 1, col))];
    return ins ? { date, instructorId: ins.id, instructorName: ins.isMe ? 'Tu' : ins.name } : undefined;
  }, [instructors, n, date]);
  const ghost = useGhostPage({ dayMin: DAY_MIN, defaultDur, columnAt, onGhostChange: handleGhostChange, ghostDismissTick, onDismiss: dismissGhost });
  const geo = useMemo((): GhostGeometry => ({
    rowH: ROW_H, dayMin: DAY_MIN, dayMax: DAY_MAX,
    x0: 0, colW: COL_W, stride: COL_W, maxCol: Math.max(0, n - 1), edgeLabel: false,
  }), [n, COL_W]);
  const canBook = !!onCreateAt;

  // Spazi liberi di ogni colonna = la giornata meno gli impegni di quell'istruttore.
  const freeByCol = useMemo(() => instructors.map((ins) => {
    const d = dayOf(ins.id);
    const occ: Array<[number, number]> = [];
    for (const a of d.guide) if ((a.status ?? '').trim().toLowerCase() !== 'cancelled') occ.push(spanOf(a.startsAt, a.endsAt));
    for (const appts of d.exams) occ.push(spanOf(appts[0].startsAt, appts[0].endsAt));
    for (const g of d.groups) occ.push(spanOf(g.appts[0].startsAt, g.appts[0].endsAt));
    for (const b of d.blocks) occ.push(blockSpan(b, date));
    return freeSegments(occ, DAY_MIN, DAY_MAX);
  }), [instructors, dayOf, date]);
  useEffect(() => {
    ghost.gFree.value = freeByCol.map((segs) => segs.flat());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [freeByCol]);

  // Cambio di giorno: la bozza sparisce.
  const firstDate = useRef(true);
  useEffect(() => {
    if (firstDate.current) { firstDate.current = false; return; }
    dismissGhost();
  }, [dateKey, dismissGhost]);

  /* ── Scorrimento verticale: all'apertura e a ogni giorno, dove serve ── */
  const vRef = useRef<ScrollView>(null);
  const firstScroll = useRef(true);
  useEffect(() => {
    let target = 8 * 60;
    if (isToday) target = nowMin - 60;
    else {
      let first = Infinity;
      for (const d of model.values()) {
        for (const a of d.guide) first = Math.min(first, minutesOf(a.startsAt));
        for (const appts of d.exams) first = Math.min(first, minutesOf(appts[0].startsAt));
        for (const g of d.groups) first = Math.min(first, minutesOf(g.appts[0].startsAt));
      }
      if (Number.isFinite(first)) target = first - 30;
    }
    const y = Math.max(0, yOf(Math.max(DAY_MIN, target)));
    const animated = !firstScroll.current;
    firstScroll.current = false;
    requestAnimationFrame(() => vRef.current?.scrollTo({ y, animated }));
    // Solo al cambio di giorno (e quando arrivano i primi dati).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateKey, loading]);

  // Esami senza orario del giorno: una riga sopra le colonne.
  const timeless = useMemo(() => {
    const out: Array<{ ins: SchoolInstructor; appts: AutoscuolaAppointmentWithRelations[] }> = [];
    for (const ins of instructors) {
      const t = dayOf(ins.id).timeless;
      if (t.length) out.push({ ins, appts: t });
    }
    return out;
  }, [instructors, dayOf]);

  const hours = useMemo(() => Array.from({ length: LAST_HOUR - FIRST_HOUR + 1 }, (_, i) => FIRST_HOUR + i), []);
  const contentW = Math.max(n * COL_W + RIGHT_PAD, width - GUTTER_W);
  const holiday = holidays.has(dateKey);

  return (
    <View style={s.root}>
      {holiday || timeless.length || loose.length ? (
        <View style={s.notes}>
          {holiday ? <Text style={s.note}>Giorno festivo</Text> : null}
          {timeless.flatMap(({ ins, appts }) =>
            (['driving', 'theory'] as const).map((kind) => {
              const list = appts.filter((a) => (examKindOf(a.type) ?? 'driving') === kind);
              if (!list.length) return null;
              const k = list.filter((a) => !isExamPlaceholder(a)).length;
              return (
                <Pressable
                  key={`tl-${ins.id}-${kind}`}
                  onPress={() => onPressExam(list)}
                  style={({ pressed }) => [s.examRow, pressed && { opacity: 0.6 }]}
                  accessibilityRole="button"
                >
                  <Text style={s.note} numberOfLines={1}>
                    <Text style={s.noteStrong}>{examLabel(kind, 'cell')}</Text> · orario da definire · {ins.isMe ? 'tu' : instructorShortName(ins.name)} con {plural(k, 'allievo', 'allievi')}
                  </Text>
                </Pressable>
              );
            }),
          )}
          {loose.map((appts) => {
            const a0 = appts[0];
            // Una riga corta, sempre intera a 390 pt: tipo, ora, allievi (che sia senza
            // accompagnatore lo dice già il fatto che non sta in nessuna colonna).
            const k = appts.filter((a) => !isExamPlaceholder(a)).length;
            const when = a0.endsAt ? fmtMin(minutesOf(a0.startsAt)) : 'orario da definire';
            return (
              <Pressable
                key={`lo-${a0.id}`}
                onPress={() => onPressExam(appts)}
                style={({ pressed }) => [s.examRow, pressed && { opacity: 0.6 }]}
                accessibilityRole="button"
              >
                <Text style={s.note} numberOfLines={1}>
                  <Text style={s.noteStrong}>{examLabelForType(a0.type, 'cell')}</Text> · {when} · {plural(k, 'allievo', 'allievi')}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {/* Fila dei volti: ferma in alto, segue lo scorrimento orizzontale */}
      {single ? null : (
        <View style={s.headRow}>
          {canBook ? <GhostVeil shown={ghost.ghostOn} onPress={ghost.dismiss} style={{ zIndex: 5 }} /> : null}
          <View style={s.headClip}>
            <Animated.View style={[{ width: n * COL_W, height: HEAD_H }, headTrack]}>{heads}</Animated.View>
          </View>
        </View>
      )}

      <ScrollView
        ref={vRef}
        style={s.root}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: barOverlap + 110 }}
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={V2.ink} colors={[V2.ink]} /> : undefined}
      >
        <View style={{ flexDirection: 'row', height: GRID_H + TOP_PAD * 2 }}>
          {/* Colonna delle ore, ferma a sinistra */}
          <View style={s.gutter} pointerEvents="box-none">
            {hours.map((h) => (
              <Text key={h} pointerEvents="none" style={[s.hour, { top: TOP_PAD + yOf(h * 60) - 8 }]}>{String(h).padStart(2, '0')}</Text>
            ))}
            {canBook ? <GhostVeil shown={ghost.ghostOn} onPress={ghost.dismiss} /> : null}
          </View>

          <Animated.ScrollView
            horizontal
            onScroll={onHScroll}
            scrollEventThrottle={16}
            showsHorizontalScrollIndicator={false}
            snapToInterval={COL_W}
            decelerationRate="fast"
            scrollEnabled={!single && n * COL_W > avail_W + 1}
            nestedScrollEnabled
            style={{ marginLeft: -EDGE_BLEED }}
            contentContainerStyle={{ paddingLeft: EDGE_BLEED }}
            testID="school-day-columns"
          >
            <View style={{ width: contentW, height: GRID_H + TOP_PAD * 2 }}>
              <View style={[s.grid, { width: n * COL_W }]}>
                {visible.map((i) => {
                  const ins = instructors[i];
                  return (
                    <SchoolColumn
                      key={ins.id}
                      colIdx={i}
                      ins={ins}
                      day={dayOf(ins.id)}
                      date={date}
                      avail={availOf(availability[ins.id], dateKey)}
                      colorConfig={colorConfig}
                      showVehicle={showVehicle}
                      onPressAppointment={onPressAppointment}
                      onPressExam={onPressExam}
                      onPressGroupLesson={onPressGroupLesson}
                      onPressBlock={onPressBlock}
                      revealStyle={reveal.content}
                      colW={COL_W}
                      single={single}
                    />
                  );
                })}

                {/* Linee delle ore SOPRA il grigio del non disponibile (come in Settimana), sotto i blocchi (zIndex 3). */}
                {hours.map((h) => (
                  <View key={h} pointerEvents="none" style={[s.hline, { top: yOf(h * 60) }]} />
                ))}

                {/* Una sola superficie di tocco per tutte le colonne (spazi liberi da `gFree`, piano 021 fase 2). */}
                {canBook ? (
                  <GridBookableSurface geo={geo} page={ghost} cols={n} height={GRID_H} defaultDur={defaultDur} />
                ) : null}

                {/* Skeleton v2 (fase 4): blocchi grigio tenue che respirano */}
                {reveal.skeleton ? (
                  <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.revealLayer, reveal.bones]}>
                    <SkeletonPulse style={StyleSheet.absoluteFill}>
                      {SKELETON.filter((sk) => !single || sk.col === 0).map((sk, k) => (
                        <View
                          key={`sk-${k}`}
                          style={[s.skBlock, { top: yOf(sk.start) + 1, height: sk.h * ROW_H - 2, left: sk.col * COL_W + (single ? 0 : 2), width: COL_W - (single ? 0 : 4) }]}
                        />
                      ))}
                    </SkeletonPulse>
                  </Animated.View>
                ) : null}

                {canBook ? <GhostVeil shown={ghost.ghostOn} onPress={ghost.dismiss} /> : null}
                {ghost.ghostOn && canBook ? <GhostBlock geo={geo} page={ghost} onDismiss={dismissGhost} /> : null}

                {showNow ? (
                  <View pointerEvents="none" style={[s.nowLine, { top: yOf(nowMin) - 1 }]}>
                    <View style={s.nowDot} />
                  </View>
                ) : null}
              </View>
            </View>
          </Animated.ScrollView>
        </View>
      </ScrollView>

      {bar}
    </View>
  );
}

/**
 * Fasce di un istruttore nel giorno. Se per lui ci sono dati della settimana,
 * un giorno senza fasce è tutto non disponibile (grigio); senza alcun dato,
 * `null` = tutto bianco.
 */
const NO_WINDOWS: AvailWindow[] = [];
function availOf(byDay: Record<string, AvailWindow[]> | undefined, key: string): AvailWindow[] | null {
  if (!byDay || Object.keys(byDay).length === 0) return null;
  return byDay[key] ?? NO_WINDOWS;
}
const SKELETON = [
  { col: 0, start: 8 * 60, h: 1 }, { col: 0, start: 9 * 60, h: 1 }, { col: 0, start: 11 * 60, h: 1.5 },
  { col: 1, start: 8 * 60 + 30, h: 1 }, { col: 1, start: 10 * 60, h: 1 }, { col: 1, start: 12 * 60, h: 1 },
  { col: 2, start: 9 * 60, h: 1.5 }, { col: 2, start: 11 * 60, h: 1 },
];

const s = StyleSheet.create({
  root: { flex: 1 },
  notes: { paddingHorizontal: 24, paddingTop: 10, paddingBottom: 2, gap: 6 },
  note: { fontSize: 14, lineHeight: 18, fontWeight: '400', color: V2.ink2 },
  noteStrong: { color: V2.ink, fontWeight: '600' },
  examRow: { paddingVertical: 2 },
  // Fila dei volti (tavola 31): volto 28 centrato, nome 12/600 sotto, filo.
  headRow: {
    height: HEAD_H,
    paddingLeft: GUTTER_W,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EBEBEB',
  },
  headClip: { flex: 1, overflow: 'hidden' },
  head: {
    position: 'absolute',
    top: 0,
    height: HEAD_H,
    alignItems: 'center',
    paddingTop: 12,
    paddingHorizontal: 4,
  },
  // Nome 12/500 (variante A, misure di Airbnb: era 14 e stretto), niente riga di stato sotto (18/12/2026).
  headName: { fontFamily: V2_FONT.medium, fontSize: 12, lineHeight: 16, color: V2.ink, marginTop: 6 },
  gutter: { width: GUTTER_W, backgroundColor: '#FFFFFF' },
  // «08» 10/400 grigio come in Settimana, allineato a destra, centrato sulla riga dell'ora.
  hour: {
    position: 'absolute',
    left: 0,
    width: HOUR_LABEL_W,
    textAlign: 'right',
    fontSize: 10,
    lineHeight: 16,
    fontWeight: '400',
    color: V2.ink2,
    fontVariant: ['tabular-nums'],
  },
  grid: { position: 'absolute', top: TOP_PAD, left: 0, height: GRID_H },
  hline: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: '#EBEBEB' },
  col: {
    position: 'absolute',
    top: 0,
    height: GRID_H,
    borderLeftWidth: 1,
    borderLeftColor: '#F2F2F2',
  },
  colFirst: { borderLeftWidth: 0 },
  off: { position: 'absolute', backgroundColor: '#F7F7F7' },
  pressed: { opacity: 0.8 },
  // Blocco basso: una riga sola centrata, senza padding verticale.
  oneLine: { paddingTop: 0, paddingBottom: 0, paddingVertical: 0, justifyContent: 'center' },
  // Blocco: raggio 8, niente bordo, ombra in tinta (resa «brillante»).
  blk: {
    position: 'absolute',
    borderRadius: 8,
    paddingHorizontal: 5,
    paddingVertical: 4,
    overflow: 'hidden',
    zIndex: 3,
  },
  // Misure sulla scala della card avviso (14/13) e uguali alla Settimana: nome 12/600, orario 11/400 (Tiziano 14/12/2026, coerenza interna).
  blkBig: { paddingHorizontal: 8, paddingVertical: 4, justifyContent: 'flex-start' },
  blkName: { fontSize: 12, fontWeight: '600', lineHeight: 15 },
  blkSub: { fontSize: 11, fontWeight: '400', lineHeight: 14, fontVariant: ['tabular-nums'] },
  bigName: { fontSize: 12, fontWeight: '600', lineHeight: 15 },
  bigSub: { fontSize: 11, fontWeight: '400', lineHeight: 14, fontVariant: ['tabular-nums'] },
  absent: { color: NO_SHOW_INK, fontWeight: '600' },
  // Pausa e blocchi istruttore: righine grigie (StripeFill), niente bordo.
  block: {
    position: 'absolute',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingTop: 4,
    overflow: 'hidden',
    zIndex: 3,
  },
  blockBig: { paddingHorizontal: 8, paddingTop: 4 },
  blockSolid: { backgroundColor: '#FFFFFF', overflow: 'visible', boxShadow: agendaBlockShadow('rgba(17,17,17,0.10)') },
  blockName: { fontSize: 12, fontWeight: '400', color: V2.ink2, lineHeight: 15 },
  blockNameBig: { fontSize: 12, lineHeight: 15 },
  blockTimeBig: { fontSize: 11, lineHeight: 14 },
  blockTime: { fontSize: 11, fontWeight: '400', color: V2.ink2, lineHeight: 14, fontVariant: ['tabular-nums'] },
  more: {
    position: 'absolute',
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 3,
    boxShadow: agendaBlockShadow('rgba(17,17,17,0.10)'),
  },
  moreTx: { fontSize: 12, fontWeight: '600', color: V2.ink },
  revealLayer: { zIndex: 3 },
  skBlock: { position: 'absolute', borderRadius: 8, backgroundColor: V2.fill },
  // Linea dell'ora: 2 nera col pallino da 8 a sinistra.
  // Adesso: come la settimana, filo verde scuro e pallino lime col bordo verde scuro.
  nowLine: { position: 'absolute', left: 0, right: 0, height: 1.5, backgroundColor: V2.onBrand, zIndex: 10 },
  // Pallino dentro la colonna (14/12/2026): a sinistra del bordo veniva tagliato a metà.
  // Lime pieno senza bordo scuro (Tiziano 14/12): anello bianco fra il lime e il filo verde scuro.
  nowDot: { position: 'absolute', left: 0, top: -5.25, width: 12, height: 12, borderRadius: 6, backgroundColor: V2.brand, borderWidth: 2, borderColor: V2.bg },
});
