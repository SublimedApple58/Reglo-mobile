import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Link, useRouter, type Href } from 'expo-router';
import { PhotoLabel, PressableScale, ZoomHero } from '../../components/v2';
import { V2, V2_RADIUS, V2_TYPE, ab } from '../../theme/v2';
import { QUIZ_ZOOM } from './quizUi';

/**
 * Card piatta del quiz che si apre con lo ZOOM (§4.1): la foto (la copertina del quiz, scalata) si allarga nella
 * copertina della pagina; il testo resta sotto e non si muove. iOS: `Link.AppleZoom` nativo; Android: push.
 * Niente ombra (lo zoom vuole un elemento piatto). `onPressIn` precarica i dati della pagina PRIMA del tocco.
 */
export const QuizZoomCard = memo(function QuizZoomCard({
  href,
  cover,
  w,
  h,
  title,
  lines,
  label,
  big,
  onPressIn,
  accessibilityLabel,
  testID,
}: {
  href: Href;
  /** La copertina alla misura della pagina (`QuizCover`). */
  cover: React.ReactNode;
  w: number;
  h: number;
  title: string;
  lines: (string | null | undefined)[];
  /** Etichetta sulla foto (`PhotoLabel`), solo se vera e utile. */
  label?: string | null;
  /** Card protagonista: titolo 18/600 e righe 14 (Esperienze di Airbnb); nei caroselli 13. */
  big?: boolean;
  onPressIn?: () => void;
  accessibilityLabel: string;
  testID?: string;
}) {
  const router = useRouter();
  const photo = (
    <View collapsable={false} style={StyleSheet.flatten([s.photo, { width: w, height: h }])}>
      <ZoomHero w={w} h={h}>
        {cover}
      </ZoomHero>
      {label ? <PhotoLabel label={label} maxWidth={w * 0.62} /> : null}
    </View>
  );
  const shown = lines.filter(Boolean) as string[];
  const body = (
    <PressableScale
      onPress={QUIZ_ZOOM ? undefined : () => router.push(href)}
      onPressIn={onPressIn}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={{ width: w }}
      testID={testID}
    >
      {QUIZ_ZOOM ? <Link.AppleZoom>{photo}</Link.AppleZoom> : photo}
      <Text style={[big ? s.titleBig : s.title]} numberOfLines={1}>
        {title}
      </Text>
      {shown.map((l, i) => (
        <Text key={i} style={big ? s.lineBig : s.line} numberOfLines={1}>
          {l}
        </Text>
      ))}
    </PressableScale>
  );
  if (!QUIZ_ZOOM) return body;
  return (
    <Link href={href} asChild>
      {body}
    </Link>
  );
});

const s = StyleSheet.create({
  photo: { borderRadius: V2_RADIUS, overflow: 'hidden', backgroundColor: V2.fill },
  title: { ...V2_TYPE.caption, marginTop: ab(11) },
  line: { ...V2_TYPE.footnote },
  titleBig: { ...V2_TYPE.headline, fontSize: ab(16), lineHeight: ab(20), marginTop: ab(12) },
  lineBig: { ...V2_TYPE.meta, lineHeight: ab(20) },
});
