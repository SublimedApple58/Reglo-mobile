import React, { memo, useCallback, useMemo } from 'react';
import { FlatList, StyleSheet, Text, View, type ListRenderItem } from 'react-native';
import { PressableScale } from '../v2';
import { V2, V2_GAP, V2_GUTTER, V2_TYPE, ab } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';
import { QUIZ_COVER_BG } from '../../screens/quiz/quizUi';
import type { TheoryBlock, TheorySource, TheorySourceQuote } from '../../types/regloApi';
import { TheoryFigure } from './TheoryFigure';
import { quoteLabel } from './theoryText';

export type TheorySignBlock = Extract<TheoryBlock, { type: 'sign' }>;

/**
 * Il corpo di una lezione di teoria (piano 025 §2.2), uguale nella pagina del tema e nel foglio «Ripassa il tema».
 * In verticale come la scheda di un'Esperienza di Airbnb: ogni `heading` apre una sezione separata dal filo; i segnali
 * di fila diventano un carosello di card piatte («Dove dormirai»); «Ricorda» sono righe numerate senza riquadro.
 * Tutto statico e in memo: nessun lavoro React mentre si scorre.
 */
export const TheoryBlocks = memo(function TheoryBlocks({
  blocks,
  sources,
  onSign,
  onQuote,
}: {
  blocks: TheoryBlock[];
  sources: TheorySource[];
  /** Tocco su un segnale: il suo foglio. */
  onSign: (sign: TheorySignBlock) => void;
  /** Tocco sul riferimento di una regola: il foglio Fonti su quella citazione. */
  onQuote: (quote: TheorySourceQuote) => void;
}) {
  const parts = useMemo(() => groupBlocks(blocks), [blocks]);
  const sourceById = useMemo(() => new Map(sources.map((x) => [x.id, x])), [sources]);
  return (
    <View>
      {parts.map((p, i) => {
        switch (p.kind) {
          case 'heading':
            return (
              <View key={i}>
                {i > 0 ? <View style={s.divider} /> : null}
                <Text style={s.heading} accessibilityRole="header">
                  {p.text}
                </Text>
              </View>
            );
          case 'recall':
            return (
              <View key={i}>
                {i > 0 ? <View style={s.divider} /> : null}
                <Text style={s.heading} accessibilityRole="header">
                  {p.title}
                </Text>
                <View style={s.recall}>
                  {p.items.map((it, n) => (
                    <View key={n} style={[s.recallRow, n < p.items.length - 1 && s.recallLine]}>
                      <Text style={s.recallNum}>{n + 1}</Text>
                      <Text style={s.recallText}>{it}</Text>
                    </View>
                  ))}
                </View>
              </View>
            );
          case 'signs':
            return <SignRail key={i} signs={p.signs} onSign={onSign} />;
          case 'block':
            return <Block key={i} block={p.block} sourceById={sourceById} onQuote={onQuote} />;
        }
      })}
    </View>
  );
});

type Part =
  | { kind: 'heading'; text: string }
  | { kind: 'recall'; title: string; items: string[] }
  | { kind: 'signs'; signs: TheorySignBlock[] }
  | { kind: 'block'; block: Exclude<TheoryBlock, { type: 'heading' } | { type: 'sign' }> };

/** Segnali consecutivi in un carosello; «Ricorda» + elenco in righe numerate. */
function groupBlocks(blocks: TheoryBlock[]): Part[] {
  const out: Part[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.type === 'sign') {
      const last = out[out.length - 1];
      if (last?.kind === 'signs') last.signs.push(b);
      else out.push({ kind: 'signs', signs: [b] });
    } else if (b.type === 'heading') {
      const next = blocks[i + 1];
      if (/^ricorda\b/i.test(b.text.trim()) && next?.type === 'bullets') {
        out.push({ kind: 'recall', title: b.text, items: next.items });
        i++;
      } else {
        out.push({ kind: 'heading', text: b.text });
      }
    } else {
      out.push({ kind: 'block', block: b });
    }
  }
  return out;
}

function Block({
  block,
  sourceById,
  onQuote,
}: {
  block: Extract<Part, { kind: 'block' }>['block'];
  sourceById: Map<string, TheorySource>;
  onQuote: (q: TheorySourceQuote) => void;
}) {
  switch (block.type) {
    case 'text':
      return <Text style={s.p}>{block.text}</Text>;
    case 'bullets':
      return (
        <View style={s.bullets}>
          {block.items.map((it, n) => (
            <View key={n} style={s.bulletRow}>
              <Text style={s.bulletDot}>•</Text>
              <Text style={s.bulletText}>{it}</Text>
            </View>
          ))}
        </View>
      );
    case 'image':
      return (
        <View>
          <View style={s.figBox}>{block.media ? <TheoryFigure media={block.media} size={ab(170)} /> : null}</View>
          {block.caption ? <Text style={s.caption}>{block.caption}</Text> : null}
        </View>
      );
    case 'rule':
      return (
        <View>
          <Text style={s.p}>{block.text}</Text>
          <Text
            style={s.ruleRef}
            onPress={() => onQuote(block.source)}
            suppressHighlighting
            accessibilityRole="link"
            accessibilityHint="Apre le fonti della lezione"
          >
            {quoteLabel(block.source.ref, sourceById.get(block.source.sourceId))}
          </Text>
        </View>
      );
    case 'quizTrap':
      return <Text style={s.p}>{`Nei quiz: ${block.text}`}</Text>;
    case 'quizRef':
      if (!block.question) return null;
      return (
        <View>
          {block.question.media ? (
            <View style={s.figBox}>
              <TheoryFigure media={block.question.media} size={ab(170)} />
            </View>
          ) : null}
          <Text style={s.p}>{block.question.questionText}</Text>
          <Text style={s.quizAnswer}>{block.question.correctAnswer ? 'Vero.' : 'Falso.'}</Text>
        </View>
      );
  }
}

const SIGN_W = ab(132);

/** Carosello dei segnali: card piatte quadrate (figura sul fondo caldo, nome sotto su due righe) → foglio. */
function SignRail({ signs, onSign }: { signs: TheorySignBlock[]; onSign: (sign: TheorySignBlock) => void }) {
  const render = useCallback<ListRenderItem<TheorySignBlock>>(({ item }) => <SignCard sign={item} onSign={onSign} />, [onSign]);
  return (
    <FlatList
      horizontal
      data={signs}
      keyExtractor={signKey}
      renderItem={render}
      showsHorizontalScrollIndicator={false}
      style={s.rail}
      contentContainerStyle={s.railRow}
      ItemSeparatorComponent={RailGap}
      snapToInterval={SIGN_W + V2_GAP}
      decelerationRate="fast"
      removeClippedSubviews={false}
    />
  );
}

const signKey = (b: TheorySignBlock, i: number) => `${b.r2Key}-${i}`;
const RailGap = () => <View style={{ width: V2_GAP }} />;

const SignCard = memo(function SignCard({ sign, onSign }: { sign: TheorySignBlock; onSign: (sign: TheorySignBlock) => void }) {
  return (
    <PressableScale onPress={() => onSign(sign)} accessibilityRole="button" accessibilityLabel={sign.name} style={{ width: SIGN_W }}>
      <View style={s.signPhoto}>{sign.media ? <TheoryFigure media={sign.media} size={Math.round(SIGN_W * 0.62)} /> : null}</View>
      <Text style={s.signName} numberOfLines={2}>
        {sign.name}
      </Text>
    </PressableScale>
  );
});

const s = StyleSheet.create({
  divider: { height: StyleSheet.hairlineWidth * 2, backgroundColor: V2.line, marginVertical: ab(32) },
  heading: { ...V2_TYPE.sectionTitle },
  p: { ...V2_TYPE.body, marginTop: ab(12) },
  bullets: { marginTop: ab(12), gap: ab(8) },
  bulletRow: { flexDirection: 'row', gap: ab(10) },
  bulletDot: { ...V2_TYPE.body },
  bulletText: { ...V2_TYPE.body, flex: 1 },
  figBox: {
    marginTop: ab(16),
    height: ab(210),
    borderRadius: ab(12),
    backgroundColor: QUIZ_COVER_BG,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  caption: { ...V2_TYPE.footnote, marginTop: ab(8) },
  ruleRef: { ...V2_TYPE.meta, color: V2.ink, textDecorationLine: 'underline', marginTop: ab(6), alignSelf: 'flex-start' },
  quizAnswer: { ...V2_TYPE.body, marginTop: ab(4) },
  recall: { marginTop: ab(8) },
  recallRow: { flexDirection: 'row', gap: ab(16), paddingVertical: ab(16) },
  recallLine: { borderBottomWidth: StyleSheet.hairlineWidth * 2, borderBottomColor: V2.line },
  recallNum: { ...V2_TYPE.body, fontFamily: V2_FONT.semibold, width: ab(14) },
  recallText: { ...V2_TYPE.body, flex: 1 },
  rail: { marginTop: ab(20), marginHorizontal: -V2_GUTTER },
  railRow: { paddingHorizontal: V2_GUTTER },
  signPhoto: {
    width: SIGN_W,
    height: SIGN_W,
    borderRadius: ab(16),
    backgroundColor: QUIZ_COVER_BG,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  signName: { ...V2_TYPE.caption, fontFamily: V2_FONT.medium, fontSize: ab(14), lineHeight: ab(18), marginTop: ab(8) },
});
