import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, { FadeOut } from 'react-native-reanimated';
import { Bone, PushPage, SkeletonPulse } from '../components/v2';
import {
  DOSSIER_ART,
  DOSSIER_ICON,
  DOSSIER_FADE,
  DossierHeroCard,
  DossierList,
  DossierRow,
  DossierSectionTitle,
} from '../components/fascicolo/DossierParts';
import { DossierFixCard, useFixDossier } from '../components/fascicolo/DossierHomeEntry';
import { studentProgress } from '../fascicolo/doneMoment';
import { dossierFixes, extraRedos, redoRowTitle } from '../fascicolo/redo';
import { useMyDossier } from '../hooks/queries/useMyDossier';
import { useDoneMoment } from '../fascicolo/useDoneMoment';
import {
  DOSSIER_HERO_COPY,
  dossierHero,
  dossierItemOpens,
  dossierScreenFor,
  firstOpenField,
} from '../fascicolo/links';
import { V2, ab } from '../theme/v2';
import type { StudentDossierItem, StudentDossierItemKey } from '../types/regloApi';

const TITLE = 'Il tuo fascicolo';

/**
 * «Il tuo fascicolo» (REG-862; v2 = piano 009, anteprime fascicolo/01 e 02):
 * pagina spinta `PushPage`, riga grigia col conto, UNA riga-card per la
 * prossima cosa da fare (o «Da sistemare» con il motivo fra virgolette), poi
 * «Da fare» e «Fatti» a righe tipo Profilo. Le voci senza schermata non hanno
 * freccia e non si toccano.
 *
 * `focus` (REG-877): aperta da un link diretto a una voce che non si apre
 * ancora, la schermata scorre fino a quella riga e la segna con un velo.
 */
export function FascicoloScreen({ focus }: { focus?: StudentDossierItemKey | null }) {
  const router = useRouter();
  const query = useMyDossier();
  const [refreshing, setRefreshing] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const rowY = useRef<Partial<Record<StudentDossierItemKey, number>>>({});
  const scrolled = useRef(false);

  const data = query.data;
  // m13: finita l'ultima voce, il momento finale.
  useDoneMoment(data);
  const dossier = data && data.enabled ? data : null;

  // Modulo spento (o tolto mentre la schermata era aperta): si torna alla home.
  useEffect(() => {
    if (data && !data.enabled) router.replace('/(tabs)/home');
  }, [data, router]);

  const open = useCallback(
    (item: StudentDossierItem) => {
      const target = dossierScreenFor(item.key, firstOpenField(item));
      if (target) router.push(target);
    },
    [router],
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await query.refetch();
    setRefreshing(false);
  };

  // «Da sistemare» (REG-865): le voci rimandate dalla segreteria stanno in cima,
  // nella card protagonista (con la frase della segreteria); nell'elenco hanno «Da rifare»
  // in nero. Il tocco apre i passi da rifare, in fila.
  const extraDocuments = dossier?.extraDocuments ?? [];
  const fixes = useMemo(() => (dossier ? dossierFixes(dossier.items, extraRedos(dossier.extraDocuments)) : []), [dossier]);
  const fix = useFixDossier();
  const rejected = (item: StudentDossierItem) => (item.redo?.length ?? 0) > 0;
  const hero = dossier && fixes.length === 0 ? dossierHero(dossier.items) : null;
  const heroIsPermit = hero?.key === 'identity_document' && firstOpenField(hero) === 'residencePermit';
  // Anteprima 02: la voce rimandata sta anche in «Da fare», in cima, con «Da rifare» in nero sotto.
  const todo = dossier
    ? [
        ...dossier.items.filter(rejected),
        ...dossier.items.filter((i) => i.state === 'todo' && i.key !== hero?.key && !rejected(i)),
      ]
    : [];
  // «Fatti» = la parte dell'allievo è fatta, anche se la segreteria la sta guardando
  // («In verifica») o aspetta il genitore: come in «In attesa di conferma» e nel conto in cima.
  const done = dossier ? dossier.items.filter((i) => i.state !== 'todo' && !rejected(i)) : [];
  const extraOpen = extraDocuments.filter((d) => d.state === 'todo' && !d.redo);
  const extraClosed = extraDocuments.filter((d) => d.state !== 'todo');
  const progress = dossier ? studentProgress(dossier.items) : null;

  // REG-877: posizioni per scorrere fino alla voce del link (corpo → sezione → riga).
  const pos = useRef<{ body?: number; section: Partial<Record<StudentDossierItemKey, number>>; viewH?: number; contentH?: number }>({
    section: {},
  });
  const tryScroll = () => {
    if (!focus || scrolled.current) return;
    const p = pos.current;
    const sectionY = p.section[focus];
    const r = rowY.current[focus];
    if (p.body === undefined || sectionY === undefined || r === undefined || !p.viewH || !p.contentH) return;
    scrolled.current = true;
    const target = Math.min(Math.max(0, p.body + sectionY + r - 160), Math.max(0, p.contentH - p.viewH));
    setTimeout(() => scrollRef.current?.scrollTo({ y: target, animated: true }), 250);
  };
  const onRowLayout = (key: StudentDossierItemKey) => (e: LayoutChangeEvent) => {
    rowY.current[key] = e.nativeEvent.layout.y;
    tryScroll();
  };
  const onSectionLayout = (keys: StudentDossierItemKey[]) => (e: LayoutChangeEvent) => {
    for (const k of keys) pos.current.section[k] = e.nativeEvent.layout.y;
    tryScroll();
  };

  const row = (item: StudentDossierItem) => (
      <DossierRow
        key={item.key}
        icon={DOSSIER_ICON[item.key]}
        onLayout={onRowLayout(item.key)}
        title={redoRowTitle(item)}
        // Il motivo sta nella card «Da sistemare» in cima: nella riga non si ripete.
        detail={rejected(item) ? null : item.detail}
        value={rejected(item) ? 'Da rifare' : item.value}
        strong={item.state === 'todo' || rejected(item)}
        highlighted={focus === item.key}
        noChevron={item.state !== 'todo' && !rejected(item)}
        closed={item.state !== 'todo' && !rejected(item)}
        onPress={rejected(item) && fixes.length > 0 ? fix : dossierItemOpens(item) ? () => open(item) : undefined}
        testID={`dossier-row-${item.key}`}
      />
  );

  return (
    <PushPage
      title={TITLE}
      lead={dossier ? `${progress!.done} di ${progress!.total} · arriva da solo all'autoscuola` : null}
      leadPending={!dossier}
      scrollRef={scrollRef}
      scrollProps={{
        onLayout: (e) => {
          pos.current.viewH = e.nativeEvent.layout.height;
          tryScroll();
        },
        onContentSizeChange: (_w, h) => {
          pos.current.contentH = h;
          tryScroll();
        },
        refreshControl: <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={V2.ink2} />,
      }}
      testID="dossier-screen"
    >
      {!dossier ? (
        // Lo scheletro ha la forma della pagina: la riga-card, una sezione, due righe.
        <Animated.View exiting={FadeOut.duration(150)} style={s.body}>
          <SkeletonPulse>
            <Bone w="100%" h={ab(80)} r={20} />
            <Bone w={ab(80)} h={18} style={s.skSection} />
            <View style={s.skRow}>
              <Bone w={24} h={24} r={6} />
              <Bone w="46%" h={16} />
            </View>
            <View style={s.skRow}>
              <Bone w={24} h={24} r={6} />
              <Bone w="58%" h={16} />
            </View>
          </SkeletonPulse>
        </Animated.View>
      ) : (
        <Animated.View
          entering={DOSSIER_FADE}
          style={s.body}
          onLayout={(e) => {
            pos.current.body = e.nativeEvent.layout.y;
            tryScroll();
          }}
        >
          {fixes.length > 0 ? <DossierFixCard fixes={fixes} onFix={fix} /> : null}
          {hero ? (
            <DossierHeroCard
              art={DOSSIER_ART[hero.key]}
              // Documento fatto, manca il permesso di soggiorno: la card lo dice.
              title={heroIsPermit ? 'Il permesso di soggiorno' : DOSSIER_HERO_COPY[hero.key].title}
              line={heroIsPermit ? 'Fotografa il davanti e il dietro' : DOSSIER_HERO_COPY[hero.key].line}
              onStart={() => open(hero)}
            />
          ) : null}

          {todo.length || extraOpen.length ? (
            <>
              <DossierSectionTitle>Da fare</DossierSectionTitle>
              <View onLayout={onSectionLayout(todo.map((i) => i.key))}>
                <DossierList>
                  {todo.map(row)}
                  {/* REG-965: i documenti in più rimandati. */}
                  {extraOpen.map((d) => (
                    <DossierRow
                      key={d.requirement}
                      icon="document"
                      title={d.label}
                      value="Da rifare"
                      strong
                      onPress={fix}
                      testID={`dossier-row-${d.requirement}`}
                    />
                  ))}
                </DossierList>
              </View>
            </>
          ) : null}

          {done.length || extraClosed.length ? (
            <>
              <DossierSectionTitle>Fatti</DossierSectionTitle>
              <View onLayout={onSectionLayout(done.map((i) => i.key))}>
                <DossierList>
                  {done.map(row)}
                  {/* Ricaricati: li guarda la segreteria. */}
                  {extraClosed.map((d) => (
                    <DossierRow key={d.requirement} icon="document" title={d.label} value="In verifica" testID={`dossier-row-${d.requirement}`} />
                  ))}
                </DossierList>
              </View>
            </>
          ) : null}
        </Animated.View>
      )}
    </PushPage>
  );
}

const s = StyleSheet.create({
  // La riga-card sta 22 sotto la riga grigia (anteprima 01).
  body: { paddingTop: ab(22) },
  skSection: { marginTop: ab(40), marginBottom: ab(12) },
  skRow: { flexDirection: 'row', alignItems: 'center', gap: ab(16), height: ab(72) },
});
