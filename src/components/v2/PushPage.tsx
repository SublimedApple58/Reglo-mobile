import React from 'react';
import { ScrollView, StyleSheet, Text, View, type ScrollViewProps } from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton } from './IconButton';
import { PageGutterCtx } from './List';
import { V2, V2_GUTTER, V2_TYPE, ab } from '../../theme/v2';

/**
 * Pagina spinta da destra (§4.1, push nativo), come le pagine interne di
 * Airbnb («Informazioni personali», «Pagamenti»): in alto a sinistra il
 * tasto indietro tondo grigio 40 (a destra, se serve, un comando dello stesso
 * tipo), il titolo grande 26/600 a sinistra NEL contenuto (scorre via), poi
 * il contenuto con il margine 24. Fondo bianco, niente card attorno.
 */
export function PushPage({
  title,
  lead,
  right,
  children,
  scrollProps,
  scrollRef,
  noBack,
  testID,
}: {
  title: string;
  lead?: string | null;
  right?: React.ReactNode;
  children: React.ReactNode;
  scrollProps?: Omit<ScrollViewProps, 'contentContainerStyle' | 'children'>;
  /** Per scorrere a una sezione (es. Disponibilità aperta da «Assenze»). */
  scrollRef?: React.RefObject<ScrollView | null>;
  /** Pagina di una tab (niente indietro): a destra resta solo il comando. */
  noBack?: boolean;
  testID?: string;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <View style={s.root} testID={testID}>
      <StatusBar style="dark" />
      <View style={[s.bar, { paddingTop: insets.top + 4 }]}>
        {noBack ? <View /> : <IconButton icon="chevron-back" onPress={() => router.back()} label="Indietro" testID="page-back" />}
        {right ?? null}
      </View>
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        {...scrollProps}
        contentContainerStyle={[s.content, { paddingBottom: insets.bottom + ab(48) }]}
      >
        <Text style={s.title} accessibilityRole="header">{title}</Text>
        {lead ? <Text style={s.lead}>{lead}</Text> : null}
        <PageGutterCtx.Provider value>{children}</PageGutterCtx.Provider>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: ab(16), paddingBottom: ab(8), backgroundColor: V2.bg },
  content: { paddingHorizontal: V2_GUTTER, paddingTop: ab(8) },
  title: { ...V2_TYPE.title, fontSize: 26, lineHeight: 32 },
  lead: { ...V2_TYPE.callout, marginTop: ab(8) },
});
