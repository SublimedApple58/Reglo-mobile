# 003 — Tab «Guide» dell'allievo in v2 (tavola 82) e i suoi fogli

Parte del piano 001 (design system v2). Branch/worktree `ui-v2-maplibre`, solo commit locali.

## Obiettivo

La tab «Guide» dell'allievo 1:1 con la tavola 82 approvata da Tiziano il 13/12/2026
(`/tmp/hiro-anteprime/ui-v2/guide-allievo/82-capsule-e-lime.png`): capsule «Fatte |
In programma» in cima (scelta #383838, mai lime), righe con miniatura (B), lime solo
in tre punti: voce attiva della tab bar, giorno della PROSSIMA guida nel cerchio lime,
puntino lime su «Fatte» e sulla guida col pagellino nuovo. Poi i 5 fogli che si
aprono da lì, ricorsivamente, con la scelta motivata zoom / foglio / push.

## Fasi

1. **La tab** — `StudentGuideScreen` in v2: via copertina e clay, capsule trascinabili
   con haptic (estese in `ScopeCapsules`, usate anche dall'Agenda), «Guide» grande,
   card «Come stai andando», riepilogo, mesi, righe 76 con miniatura 64, card data per
   «In programma», puntino «pagellino nuovo» (salvato sul telefono), skeleton della
   stessa forma, dissolvenza fra gli elenchi. Catture finali della tab affiancate
   alla tavola 82.
2. **Tavola dei 5 fogli** — `guide/lesson` (guida fatta), `guide/level` (Come stai
   andando), `lesson-detail` (guida in programma, condiviso con la home),
   `group-lesson-detail` (posto di gruppo, condiviso), `road-map` (mappa a tutto
   schermo) e le loro foglie: oggi con la X su ciò che si toglie/sposta, dopo in v2,
   scelta zoom/foglio/push motivata. Ok di Tiziano.
3. **Codice dei fogli** — dalla tavola approvata, foglie comprese; catture finali
   affiancate in `/tmp/hiro-anteprime/ui-v2/guide-allievo/finale/`; simulatore e
   Metro spenti.

## Stato

- **Fatto**: fase 1 (13/12 sera) — tab in v2, capsule trascinabili condivise con l'Agenda,
  `guideSeenStore`, `RowCard lead`, doc aggiornate. Finali affiancate alla tavola 82 in
  `/tmp/hiro-anteprime/ui-v2/guide-allievo/finale/01-fatte.png`, `02-in-programma.png`,
  `03-caricamento.png` (allievo6 su staging; pagellino, 3 guide future e tracciati finti
  dall'harness locale `app/dev/guide.tsx`, mai in commit).
- **In corso**: —
- **Prossimo passo**: fase 2, la tavola dei 5 fogli (oggi con la X / dopo, scelta
  zoom/foglio/push motivata) in `/tmp/hiro-anteprime/ui-v2/guide-allievo/`, poi ok di Tiziano.
- **Decisioni**:
  - Capsule = `Capsules` (ex `ScopeCapsules` dell'Agenda, spostata in `src/components/v2/`),
    rese trascinabili (la capsula sotto il dito si accende, haptic a ogni cambio, scelta
    al rilascio): una sola capsula in tutta l'app.
  - «Pagellino nuovo» = guida fatta con pagellino o nota condivisi che l'allievo non ha
    ancora aperto. Al primo avvio tutto ciò che c'è già conta come visto (niente pioggia
    di puntini). AsyncStorage `guide.seenPagellino.<userId>`.
  - Righe 76 come la tavola (passo delle righe di dettaglio v2), non 80.
  - La tab bar resta quella nativa di oggi (Home · Guide · Profilo): la tavola la disegna
    a 4 voci solo come contesto, non fa parte di questo lavoro.
  - Codice dell'offerta (5be8489) fermo finché Tiziano non sceglie fra tavola 64 e 65.
- **File toccati**: `src/screens/StudentGuideScreen.tsx`, `src/components/v2/Capsules.tsx`
  (da `src/components/agenda/ScopeCapsules.tsx`), `src/components/v2/RowCard.tsx`,
  `src/components/v2/index.ts`, `src/screens/IstruttoreHomeScreen.tsx`,
  `src/stores/guideSeenStore.ts`, `docs/features/student-tabs.md`,
  `docs/features/agenda-istruttore.md`, `docs/impact-map.md`.
