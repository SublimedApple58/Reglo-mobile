import React, { useEffect, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { FadeImage } from '../components/FadeImage';
import { useProfileRoutes } from '../components/StudentProfileParts';
import { Bone, Cascade, CascadeItem, PushPage, SkeletonPulse } from '../components/v2';
import { useMyProfileData } from '../hooks/queries/useMyProfileData';
import { V2, V2_TYPE, ab } from '../theme/v2';
import type { ProfileDoc } from './profileDocs';

const LINES = ['100%', '100%', '70%', '100%', '40%'] as const;
/** Zoom nativo di iOS 18 (`Link.AppleZoom`): la miniatura piatta diventa il visore. Altrove dissolvenza. */
const ZOOM = Platform.OS === 'ios';
/** Formato tessera (ID-1, 85,6 × 54 mm): carta d'identità, tessera sanitaria, permesso. */
const CARD_ASPECT = 85.6 / 54;

/**
 * Dove sta l'immagine nel visore (che la mostra intera, `contain`, al centro):
 * lo zoom allinea la miniatura a QUESTO riquadro e non a tutto lo schermo, così
 * la miniatura si allarga nel documento invece di passare da un rettangolo alto.
 */
function useViewerRect(doc: ProfileDoc) {
  const { width, height } = useWindowDimensions();
  const cover = doc.pages[0]?.url ?? null;
  const [aspect, setAspect] = useState(doc.look === 'signature' ? 2 : CARD_ASPECT);
  useEffect(() => {
    if (!ZOOM || !cover || doc.look !== 'photo') return;
    let alive = true;
    Image.getSize(cover, (w, h) => alive && w > 0 && h > 0 && setAspect(w / h), () => undefined);
    return () => {
      alive = false;
    };
  }, [cover, doc.look]);
  const w = doc.look === 'signature' ? width - 48 : Math.min(width, height * aspect);
  const h = w / aspect;
  return { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h };
}
const RADIUS = 12;

/** La miniatura: foto del documento, foglio disegnato (contratto) o firma su bianco. Piatta, senza ombra. */
function Thumb({ doc, onError }: { doc: ProfileDoc; onError: () => void }) {
  const cover = doc.pages[0]?.url ?? null;
  return (
    <View collapsable={false} style={s.thumb}>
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
  );
}

function Tile({ doc, href, onError }: { doc: ProfileDoc; href: string | null; onError: () => void }) {
  const router = useRouter();
  const [pressed, setPressed] = useState(false);
  const rect = useViewerRect(doc);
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
  if (!href) {
    return (
      <View style={s.cell} testID={`profile-doc-${doc.key}`}>
        <Thumb doc={doc} onError={onError} />
        {texts}
      </View>
    );
  }
  const tile = (
    <Pressable
      onPress={ZOOM ? undefined : () => router.push(href as never)}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={s.cell}
      accessibilityRole="button"
      accessibilityLabel={`${doc.title}, ${doc.subtitle}`}
      testID={`profile-doc-${doc.key}`}
    >
      <View style={StyleSheet.flatten([s.cellInner, pressed && s.pressed])}>
        {ZOOM ? (
          <Link.AppleZoom alignmentRect={rect}>
            <Thumb doc={doc} onError={onError} />
          </Link.AppleZoom>
        ) : (
          <Thumb doc={doc} onError={onError} />
        )}
        {texts}
      </View>
    </Pressable>
  );
  if (!ZOOM) return tile;
  return (
    <Link href={href as never} asChild>
      {tile}
    </Link>
  );
}

/**
 * REG-966 — «Documenti»: le miniature di ciò che hai caricato, due per riga.
 * Un documento rimandato indietro ha il velo e «Da rifare» in nero.
 *
 * v2 (piano 004 fase 2): pagina spinta, miniature PIATTE a raggio 12 con il
 * testo sotto a 13 come le foto di Airbnb (titolo 13/600, riga grigia 13/400).
 * Il tocco apre il visore a tutto schermo con lo ZOOM nativo su iOS: la
 * miniatura è l'elemento piatto che diventa il documento grande (§4.1).
 */
export function ProfileDocumentsScreen() {
  const routes = useProfileRoutes();
  const { docs, loading, retryImages } = useMyProfileData();
  const rows: ProfileDoc[][] = [];
  for (let i = 0; i < docs.length; i += 2) rows.push(docs.slice(i, i + 2));

  return (
    <PushPage title="Documenti" testID="profile-documents-screen">
      {loading && !docs.length ? (
        <SkeletonPulse>
          <View style={[s.row, s.first]}>
            {[0, 1].map((i) => (
              <View key={i} style={s.cell}>
                <View style={s.thumb} />
                <View style={s.boneText}>
                  <Bone w={90} h={12} r={6} />
                  <Bone w={60} h={11} r={5.5} />
                </View>
              </View>
            ))}
          </View>
        </SkeletonPulse>
      ) : (
        <Cascade fast>
          <View style={[s.grid, s.first]}>
            {rows.map((pair, i) => (
              <CascadeItem key={i} index={i} style={s.row}>
                {pair.map((doc) => (
                  <Tile
                    key={doc.key}
                    doc={doc}
                    onError={retryImages}
                    href={doc.pages.length ? `${routes.viewer}?doc=${encodeURIComponent(doc.key)}` : null}
                  />
                ))}
                {pair.length === 1 ? <View style={s.cell} /> : null}
              </CascadeItem>
            ))}
          </View>
          <CascadeItem index={rows.length}>
            <Text style={s.note}>
              {docs.length ? 'Tocca un documento per vederlo a tutto schermo.' : 'Qui trovi i documenti che hai caricato.'}
            </Text>
          </CascadeItem>
        </Cascade>
      )}
    </PushPage>
  );
}

const s = StyleSheet.create({
  first: { marginTop: ab(24) },
  grid: { gap: ab(24) },
  row: { flexDirection: 'row', gap: ab(12) },
  cell: { flex: 1, minWidth: 0 },
  cellInner: { flex: 1 },
  pressed: { opacity: 0.7 },
  thumb: { aspectRatio: 1.586, borderRadius: RADIUS, overflow: 'hidden', backgroundColor: V2.fill },
  boneText: { gap: 6, marginTop: ab(10) },
  fill: { width: '100%', height: '100%' },
  veil: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(255,255,255,0.55)' },
  paper: { flex: 1, paddingVertical: 9, paddingHorizontal: 10 },
  paperBar: { height: 6, width: '55%', backgroundColor: '#B0B0B0', borderRadius: 3, marginBottom: 9 },
  paperLine: { height: 4, backgroundColor: '#DDDDDD', borderRadius: 2, marginBottom: 6 },
  signature: { flex: 1, backgroundColor: '#FFFFFF', margin: 1, borderRadius: RADIUS - 1, padding: 8 },
  title: { ...V2_TYPE.caption, marginTop: ab(10) },
  subtitle: { ...V2_TYPE.footnote },
  subtitleTodo: { color: V2.ink },
  note: { ...V2_TYPE.meta, marginTop: ab(28) },
});
