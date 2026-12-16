import React from 'react';
import { ImageSourcePropType, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';

import type { RoadBriefing, RoadFreeVehicle } from '../../types/regloApi';
import { car34Art, markerArt, ROAD_ASSETS } from '../../road/markerArt';
import { Face } from '../v2';
import { RouteTile, ZoneTile } from '../studentLesson/RouteThumb';
import { trackRegion } from './RoadTabParts';
import { V2, V2_RADIUS_SMALL, V2_THUMB, V2_TYPE, ab } from '../../theme/v2';
import { SHEET_NIGHT, useSheetNight } from '../../theme/night';

/**
 * v2 (12/12/2026) — righe della tab Road e dei fogli di avvio, come i viaggi
 * passati e le righe del profilo di Airbnb: niente card né fili, miniatura
 * quadrata 64 raggio 12 su grigio tenue (icona 3D o tracciato in SVG, mai una
 * mappa), titolo 16/600, sotto il grigio 14, a destra il numero o la freccia.
 */

type Line = RoadBriefing['lines'][number];

/** Miniatura: quadrato grigio tenue 64 col suo contenuto al centro. */
export function Thumb({ children, small }: { children: React.ReactNode; small?: boolean }) {
  // Sopra Road di notte (`SheetNightContext`) il grigio tenue diventa scuro.
  const night = useSheetNight();
  return <View style={[s.thumb, small && s.thumbSmall, night && sn.thumb]}>{children}</View>;
}

/** Icona 3D (segnalazione, Road) dentro la miniatura. */
/** `small`: miniatura 48 raggio 10 con l'icona 32 (righe dei punti critici, tavola 46 A). */
export function ThumbArt({ source, small }: { source: ImageSourcePropType; small?: boolean }) {
  // Icona 3D trasparente sul fondo, niente riquadro grigio dietro (Tiziano 16/12/2026: niente box nel box).
  return (
    <View style={[s.artSlot, small && s.artSlotSmall]}>
      <Image source={source} style={small ? s.thumbArtSmall : s.thumbArt} contentFit="contain" />
    </View>
  );
}

/**
 * Tracciato della guida in SVG; senza percorso la tessera della zona col pin della casa. Le stesse miniature delle
 * righe dell'allievo (`RouteTile`/`ZoneTile`, piano 007).
 */
export function RouteThumbV2({ thumb }: { thumb: Array<[number, number]> }) {
  return trackRegion(thumb) ? (
    <RouteTile track={thumb} size={V2_THUMB.row} />
  ) : (
    <Thumb>
      <ZoneTile size={V2_THUMB.row} />
    </Thumb>
  );
}

export function ThumbRow({
  leading,
  title,
  subtitle,
  todo,
  aside,
  chevron = true,
  selected,
  trailing,
  dimmed,
  onPress,
  testID,
}: {
  leading: React.ReactNode;
  title: string;
  subtitle?: React.ReactNode;
  /** Sottotitolo nero: c'è qualcosa da fare («Pagellino da compilare»). */
  todo?: boolean;
  /** Numero a destra sulla riga del titolo. */
  aside?: string | null;
  chevron?: boolean;
  /** Spunta a destra (scelta in una lista). */
  selected?: boolean;
  /** Un segno a destra (glifo del briefing). */
  trailing?: React.ReactNode;
  dimmed?: boolean;
  onPress?: () => void;
  testID?: string;
}) {
  const night = useSheetNight();
  const body = (
    <>
      {leading}
      <View style={s.texts}>
        <Text style={[s.title, night && sn.ink]} numberOfLines={1}>{title}</Text>
        {subtitle == null || subtitle === '' ? null : typeof subtitle === 'string' ? (
          <Text style={[s.sub, night && sn.ink3, todo && (night ? sn.ink : s.subTodo)]} numberOfLines={2}>{subtitle}</Text>
        ) : (
          <View style={s.subNode}>{subtitle}</View>
        )}
      </View>
      {aside ? <Text style={[s.aside, night && sn.ink]}>{aside}</Text> : null}
      {trailing}
      {selected ? <Ionicons name="checkmark" size={22} color={night ? SHEET_NIGHT.ink : V2.ink} accessibilityLabel="scelta" /> : null}
      {chevron && onPress && !selected ? <Ionicons name="chevron-forward" size={20} color={night ? SHEET_NIGHT.ink3 : V2.ink2} /> : null}
    </>
  );
  if (!onPress) {
    return (
      <View style={[s.row, dimmed && s.dimmed]} testID={testID}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [s.row, dimmed && s.dimmed, pressed && s.pressed]}
      accessibilityRole="button"
      accessibilityLabel={title}
      testID={testID}
    >
      {body}
    </Pressable>
  );
}

/** Allievo: volto 48, nome, il dettaglio in grigio, freccia. */
export const PersonRowV2 = React.memo(function PersonRowV2({
  id,
  name,
  detail,
  onPick,
  testID = 'road-free-student',
}: {
  id: string;
  name: string;
  detail?: string | null;
  onPick?: (id: string) => void;
  testID?: string;
}) {
  return (
    <ThumbRow
      leading={<Face userId={id} name={name} size={ab(48)} />}
      title={name}
      subtitle={detail ?? undefined}
      onPress={onPick ? () => onPick(id) : undefined}
      testID={testID}
    />
  );
});

/** Auto: l'auto 3D nel suo colore, nome, targa e cambio, spunta se scelta. */
export function VehicleRowV2({
  vehicle,
  detail,
  selected,
  onPress,
}: {
  vehicle: RoadFreeVehicle;
  detail: string;
  selected?: boolean;
  onPress?: () => void;
}) {
  return (
    <ThumbRow
      leading={
        <Thumb>
          <Image source={car34Art(vehicle.carColor)} style={s.car} contentFit="contain" />
        </Thumb>
      }
      title={vehicle.name}
      subtitle={detail}
      selected={selected}
      dimmed={vehicle.busy}
      onPress={onPress}
      testID="road-vehicle"
    />
  );
}

/** Il briefing in righe: icona 3D, voce, dettaglio; a destra il segno in nero. */
export function BriefingRowsV2({ lines }: { lines: Line[] }) {
  return (
    <View>
      {lines.map((l) => (
        <ThumbRow
          key={`${l.kind}-${l.label}`}
          leading={<ThumbArt source={markerArt(l.kind)} />}
          title={l.label}
          subtitle={l.detail ? l.detail[0].toUpperCase() + l.detail.slice(1) : undefined}
          chevron={false}
          trailing={
            l.tone === 'bad' ? (
              <Ionicons name="arrow-up" size={18} color={V2.ink} accessibilityLabel="da migliorare" />
            ) : l.tone === 'good' ? (
              <Ionicons name="checkmark" size={19} color={V2.ink} accessibilityLabel="fatta bene" />
            ) : null
          }
          testID="road-briefing-row"
        />
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: ab(16), paddingVertical: ab(10), minHeight: 44 },
  pressed: { opacity: 0.55 },
  dimmed: { opacity: 0.45 },
  thumb: {
    width: V2_THUMB.row,
    height: V2_THUMB.row,
    borderRadius: V2_RADIUS_SMALL,
    overflow: 'hidden',
    backgroundColor: '#F7F7F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbSmall: { width: ab(48), height: ab(48), borderRadius: 10 },
  artSlot: { width: V2_THUMB.row, height: V2_THUMB.row, alignItems: 'center', justifyContent: 'center' },
  artSlotSmall: { width: ab(48), height: ab(48) },
  thumbArt: { width: ab(48), height: ab(48) },
  thumbArtSmall: { width: ab(40), height: ab(40) },
  car: { width: ab(54), height: ab(44) },
  texts: { flex: 1, minWidth: 0 },
  title: { ...V2_TYPE.rowTitle },
  sub: { ...V2_TYPE.rowDetail, fontSize: ab(14), lineHeight: ab(18), marginTop: 3 },
  subTodo: { color: V2.ink },
  subNode: { marginTop: 3 },
  aside: { ...V2_TYPE.rowTitle, fontVariant: ['tabular-nums'] },
});

const sn = StyleSheet.create({
  thumb: { backgroundColor: SHEET_NIGHT.surface },
  ink: { color: SHEET_NIGHT.ink },
  ink3: { color: SHEET_NIGHT.ink3 },
});
