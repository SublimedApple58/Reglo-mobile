import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View, type NativeSyntheticEvent, type TextLayoutEventData, type TextStyle } from 'react-native';
import { layoutBlockTitle } from '../../utils/blockTitleLayout';

type Props = {
  title: string;
  /** Stile del titolo alla dimensione piena: servono `fontSize` e `lineHeight`. */
  style: TextStyle;
  /** Spazio disponibile dentro il blocco (già tolti bordo e margini). */
  width: number;
  height: number;
  minScale?: number;
};

const SPACE_PROBES = ['x x', 'xx'];

/**
 * Titolo di un blocco istruttore su più righe: a capo solo tra parole, un po'
 * più piccolo se una parola non entra, «…» solo oltre (vedi
 * `utils/blockTitleLayout.ts`). Le parole si misurano una volta con un testo
 * invisibile; finché la misura non c'è si vede la riga singola troncata.
 */
export function BlockTitle({ title, style, width, height, minScale = 0.75 }: Props) {
  const words = useMemo(() => title.split(/\s+/).filter(Boolean), [title]);
  const flat = StyleSheet.flatten(style);
  const fontSize = flat.fontSize ?? 10;
  const lineHeight = flat.lineHeight ?? fontSize * 1.3;
  const probe = useMemo(() => [...words, ...SPACE_PROBES].join('\n'), [words]);
  const [measured, setMeasured] = useState<{ key: string; widths: number[]; space: number } | null>(null);
  const key = `${probe}|${fontSize}`;

  const onLayout = (e: NativeSyntheticEvent<TextLayoutEventData>) => {
    const ls = e.nativeEvent.lines;
    if (ls.length < words.length + 2) return;
    const widths = ls.slice(0, words.length).map((l) => l.width);
    const space = Math.max(0, ls[words.length].width - ls[words.length + 1].width);
    setMeasured({ key, widths, space });
  };

  const layout =
    measured && measured.key === key && width > 0
      ? layoutBlockTitle({
          words,
          widths: measured.widths,
          spaceWidth: measured.space,
          available: width,
          availableHeight: height,
          lineHeight,
          minScale,
        })
      : null;

  return (
    <View>
      {measured?.key !== key ? (
        <Text style={[style, styles.probe]} onTextLayout={onLayout}>
          {probe}
        </Text>
      ) : null}
      {layout ? (
        layout.lines.map((line, i) => (
          <Text
            key={i}
            style={[style, { fontSize: fontSize * layout.scale, lineHeight: lineHeight * layout.scale }]}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {line}
          </Text>
        ))
      ) : (
        <Text style={style} numberOfLines={1} ellipsizeMode="tail">
          {title}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  probe: { position: 'absolute', opacity: 0, width: 2000, left: 0, top: 0 },
});
