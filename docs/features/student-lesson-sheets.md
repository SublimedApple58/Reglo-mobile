# Guide dell'allievo: pagina della guida fatta e fogli condivisi con la home

Design system v2, tavola 90 approvata da Tiziano il 13/12/2026 (piano
`plans/design-system/003-tab-guide-allievo.md`, fase 3). Regola di §4.1: si
apre come pagina ciò che ha un contenuto lungo e arriva da una riga, si apre
come foglio un dettaglio corto. Un foglio apre solo un altro foglio. La mappa
da muovere col dito va sempre a tutto schermo.

| Cosa | Rotta | Come si apre | Perché |
|------|-------|--------------|--------|
| Guida fatta (tab Guide) | `guide/lesson` → `StudentDoneLessonSheet` | **zoom** su iOS (fase 4, tavole 91–92), push da destra su Android | la miniatura del percorso (piatta) diventa la copertina mappa (`Link.AppleZoom` → `Link.AppleZoomTarget`); senza percorso la riga intera diventa la pagina, senza copertina |
| Guida passata aperta dalla home | `home/lesson-detail` → `DoneLessonSheetView mode="sheet"` | FormSheet v2 | dalla home resta un foglio: stesso contenuto, mappa piatta in cima |
| Come stai andando | `guide/level` | FormSheet v2 adattivo, senza CTA | lista corta da leggere |
| Guida in programma | `home/lesson-detail` (anche `guide/`) | FormSheet v2 | dettaglio corto con due azioni |
| Posto di gruppo | `home/group-lesson-detail` (anche `guide/`) | FormSheet v2 (prima `TALL_SHEET` con X a mano) | dettaglio corto con un'azione |
| Mappa del percorso | `home|guide/road-map` | `guide` su iOS: **secondo zoom** dalla copertina (push, tab bar coperta con `useTabBarCover`); altrove `fullScreenModal` | si muove col dito; si chiude con la X |

## Pezzi condivisi
`src/components/studentLesson/V2LessonParts.tsx`:
- `SectionHead`: titolo 18/600, a destra un numero o una frase grigia 14.
- `ScoreRow`: voce del pagellino a passo 76: etichetta 16/400, sotto la parola («Da rivedere», «Da rifinire» in nero perché resta da fare; «Bene» in grigio) con la data facoltativa, a destra 5 barre 22×6 nere su `#EBEBEB`. Niente arancio.
- `PersonRow`: volto 48 (`Face`), nome, riga grigia, telefono nel tondo grigio 40 (`IconButton`).
- `PlaceRow`: riga di dettaglio con icona pin; con coordinate precise tutta la riga apre Mappe (chevron).
Restano in `LessonSheetParts.tsx` le funzioni (`openInMaps`, `placeCoords`, `firstName`, `lessonNoteTitle`, `MarkerRows`), usate ancora da altri fogli.

## Guida fatta (pagina)
Copertina con la mappa Road (alta 300, il foglio bianco ci sale sopra di 24 con gli angoli tondi; tocco → `road-map`), back tondo bianco 40 flottante in alto a sinistra (grigio se non c'è copertina). Poi titolo 26/600 «Martedì 10 novembre», riga «Guida · 16:40–16:55 · con Chiara», numeri in una fila piatta fra due fili (km / min / da ripassare; in piazzale min / da ripassare / fatti bene), esito («Assente» rosso, «Annullata» e «L'esito lo segna il tuo istruttore.» grigi), riga «Da pagare», «Il pagellino di …» (voci deboli in cima, «2 su 4 bene»), «La nota di …», «Da ripassare» / «Fatto bene» (icone 3D delle segnalazioni, tocco → mappa), «La guida» (istruttore, auto, sede, «Pagata»). Senza Road niente copertina. Sulla copertina il tondo bianco «espandi» in basso a destra dice che la mappa si apre. Durante lo zoom sotto la mappa viva c'è il tracciato disegnato della miniatura (`RouteArt`, `CoverRoute`): la mappa compare 200 ms dopo l'arrivo e sfuma appena parte il ritorno. Header: a scroll 0 solo il tondo indietro; fascia, titolo piccolo e filo entrano insieme quando il titolo grande passa sotto la barra. Gruppo: «Il tuo percorso» con `GroupDots` e la striscia dei turni. Alla chiusura resta la richiesta di recensione (REG-842).

## Guida in programma (foglio)
Testata «Venerdì 18 dicembre» / «Tra 5 giorni»; `InfoPair` Inizio | Fine; riga d'attesa se c'è un sostituto chiesto; istruttore («Il tuo istruttore · urbano di 1 h») con telefono; auto (se le auto sono attive); tipo di guida moto; sede (Mappe); nota grigia sulla penale da `penaltyCutoffAt`. Piede: «Cerca sostituto» nero e «Annulla guida» rosso a contorno (`Button variant="danger"`); con il sostituto chiesto «Revoca richiesta» secondario. Ogni azione chiude prima il foglio, poi apre la conferma nativa o l'avviso.

## Posto di gruppo (foglio)
Testata «Guida di gruppo» (o «… moto») / giorno, `InfoPair` Inizio | Fine, riga «3 posti su 4 occupati» / «Gli altri allievi non si vedono» con i pallini 14 (pieni `#222`, vuoti a contorno `#B0B0B0`), istruttore, tipo di guida moto, veicolo («La tua moto» / «Veicolo»), «Auto al seguito». Piede «Ritira iscrizione» rosso a contorno con la conferma nativa (avviso di addebito se tardi). Scheletro con la stessa forma finché arriva `getGroupLesson`.

## File
`src/screens/StudentDoneLessonSheet.tsx`, `src/components/studentLesson/V2LessonParts.tsx`, `app/(tabs)/guide/level.tsx`, `app/(tabs)/home/lesson-detail.tsx`, `app/(tabs)/home/group-lesson-detail.tsx`, `app/(tabs)/guide/_layout.tsx`, `app/(tabs)/home/_layout.tsx`.
