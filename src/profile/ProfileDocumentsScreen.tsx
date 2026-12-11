import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, { FadeIn } from 'react-native-reanimated';
import { ClayLargeTitleScroll } from '../components/ClayLargeTitle';
import { ClayPressable } from '../components/clay';
import { FadeImage } from '../components/FadeImage';
import { SkeletonBlock } from '../components/Skeleton';
import { useProfileRoutes } from '../components/StudentProfileParts';
import { useMyProfileData } from '../hooks/queries/useMyProfileData';
import { CLAY, CLAY_SHADOW } from '../theme/clay';
import type { ProfileDoc } from './profileDocs';
import { ProfileNote } from './ProfileList';

const LINES = ['100%', '100%', '70%', '100%', '40%'] as const;

function Tile({ doc, onOpen, onError }: { doc: ProfileDoc; onOpen?: () => void; onError: () => void }) {
  const cover = doc.pages[0]?.url ?? null;
  const art = (
    <View style={[s.thumb, CLAY_SHADOW.raise]}>
      <View style={s.thumbClip}>
        {doc.look === 'paper' || !cover ? (
          <View style={s.paper}>
            <View style={s.paperBar} />
            {LINES.map((w, i) => (
              <View key={i} style={[s.paperLine, { width: w }]} />
            ))}
          </View>
        ) : doc.look === 'signature' ? (
          <View style={s.signature}>
            <FadeImage source={{ uri: cover }} style={s.fill} resizeMode="contain" onError={onError} />
          </View>
        ) : (
          <FadeImage source={{ uri: cover }} style={s.fill} resizeMode="cover" onError={onError} />
        )}
        {doc.redo ? <View style={s.veil} /> : null}
      </View>
    </View>
  );
  const texts = (
    <>
      <Text style={s.title} numberOfLines={1}>
        {doc.title}
      </Text>
      <Text style={[s.subtitle, doc.redo && s.subtitleTodo]} numberOfLines={1}>
        {doc.subtitle}
      </Text>
    </>
  );
  if (!onOpen) {
    return (
      <View style={s.cell} testID={`profile-doc-${doc.key}`}>
        {art}
        {texts}
      </View>
    );
  }
  return (
    <ClayPressable
      onPress={onOpen}
      style={s.cell}
      accessibilityRole="button"
      accessibilityLabel={`${doc.title}, ${doc.subtitle}`}
      testID={`profile-doc-${doc.key}`}
    >
      {art}
      {texts}
    </ClayPressable>
  );
}

/**
 * REG-966 — «Documenti» (anteprime 09–12): le miniature di ciò che hai
 * caricato, due per riga; un tocco apre il visore a tutto schermo. Un
 * documento rimandato indietro ha il velo e «Da rifare» in nero.
 */
export function ProfileDocumentsScreen() {
  const router = useRouter();
  const routes = useProfileRoutes();
  const { docs, loading, retryImages } = useMyProfileData();
  const rows: ProfileDoc[][] = [];
  for (let i = 0; i < docs.length; i += 2) rows.push(docs.slice(i, i + 2));

  return (
    <View style={s.root}>
      <ClayLargeTitleScroll title="Documenti" onBack={() => router.back()} contentContainerStyle={s.content}>
        <View style={s.top} />
        {loading && !docs.length ? (
          <View style={s.row}>
            {[0, 1].map((i) => (
              <View key={i} style={s.cell}>
                <SkeletonBlock width="100%" height={104} radius={16} />
              </View>
            ))}
          </View>
        ) : (
          <Animated.View entering={FadeIn.duration(180)} style={s.grid}>
            {rows.map((pair, i) => (
              <View key={i} style={s.row}>
                {pair.map((doc) => (
                  <Tile
                    key={doc.key}
                    doc={doc}
                    onError={retryImages}
                    onOpen={
                      doc.pages.length
                        ? () => router.push({ pathname: routes.viewer, params: { doc: doc.key } } as never)
                        : undefined
                    }
                  />
                ))}
                {pair.length === 1 ? <View style={s.cell} /> : null}
              </View>
            ))}
            {/* Nota a 22 dall'ultima riga: 18 li dà già il `gap` della griglia. */}
            {docs.length ? (
              <ProfileNote top={4}>Tocca un documento per vederlo a tutto schermo.</ProfileNote>
            ) : (
              <ProfileNote top={0}>Qui trovi i documenti che hai caricato.</ProfileNote>
            )}
          </Animated.View>
        )}
      </ClayLargeTitleScroll>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: CLAY.bg },
  content: { paddingHorizontal: 16, paddingBottom: 140 },
  top: { height: 24 },
  grid: { gap: 18 },
  row: { flexDirection: 'row', gap: 14 },
  cell: { flex: 1, minWidth: 0 },
  thumb: { aspectRatio: 1.586, borderRadius: 16, backgroundColor: '#F3F3F3' },
  thumbClip: { flex: 1, borderRadius: 16, overflow: 'hidden' },
  fill: { width: '100%', height: '100%' },
  veil: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(255,255,255,0.55)' },
  paper: { flex: 1, backgroundColor: '#FFFFFF', paddingVertical: 9, paddingHorizontal: 10 },
  paperBar: { height: 6, width: '55%', backgroundColor: '#9A9A9A', borderRadius: 3, marginBottom: 9 },
  paperLine: { height: 4, backgroundColor: '#D9D9D9', borderRadius: 2, marginBottom: 6 },
  signature: { flex: 1, backgroundColor: '#FFFFFF', padding: 8 },
  title: { fontSize: 15, fontWeight: '600', color: CLAY.ink, marginTop: 10 },
  subtitle: { fontSize: 13, color: '#6A6A6A', marginTop: 2 },
  subtitleTodo: { color: CLAY.ink, fontWeight: '600' },
});
