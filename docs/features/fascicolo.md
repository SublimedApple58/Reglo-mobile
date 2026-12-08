# Il tuo fascicolo — card in home e schermata (REG-862, REG-877)

Gestionale Fase 1, T-1.20 (card «Il tuo fascicolo: 5 di 8» + cosa manca) e
T-1.37 (link diretto a ogni campo). Fonte di verità: anteprime approvate
REG-844, `plans/gestionale/anteprime-approvate/reg-844/` (m01, m02–m03, m13),
riprodotte 1:1 tranne dati e tab/status bar.

**Visibile solo con il modulo «Gestionale» acceso** (backend:
`limits.gestionaleEnabled`). A modulo spento `GET /api/autoscuole/me/fascicolo`
risponde `{ enabled: false }` (e un backend vecchio senza la rotta viene
trattato uguale): nessuna card, nessuna schermata, home identica a prima.

## Dati
`useMyDossier` (`src/hooks/queries/useMyDossier.ts`, TanStack, 30 s,
`refetchOnMount: 'always'` così il conteggio si aggiorna al ritorno dalla foto o
dalla firma) → `regloApi.getMyDossier` → `StudentDossierPayload`
(`src/types/regloApi.ts`). Le voci e gli stati li calcola il backend
(`buildAppDossier`, `../reglo/docs/features/controlli-allievo.md`): otto voci,
`done`/`todo`/`waiting`/`review`, riga di dettaglio, parola a destra, `fields` e
`issues[].field`.

## Dove compare
- **Home pratica** (`AllievoHomeScreen`): fascicolo da completare = card
  protagonista (livello 1, sopra esame e prossima guida), senza la frase del
  saluto sotto il nome. L'attesa del fascicolo blocca anche lo skeleton
  (`dataReady`), così la card non entra a scatti.
- **Home teoria** (`AllievoTheoryHomeScreen`): solo la card del fascicolo.
- **In attesa** (`AllievoAwaitingScreen`): card del fascicolo + la seconda card
  di m01 (`DossierSchoolCard`): «<Autoscuola> · Ti dà il via appena il
  fascicolo è completo», con freccia (il tocco apre il fascicolo: gli allievi
  non hanno una schermata dell'autoscuola). Regola di Tiziano 9/12/2026: c'è
  solo finché il fascicolo non è completo **e** il via non è stato dato, cioè
  solo in attesa; a chi è già in teoria o pratica non compare.
- «Continua» → `/(tabs)/home/fascicolo`.

## Schermata (`src/screens/FascicoloScreen.tsx`)
Barra a titolo grande che collassa (`ClayNavBar` + `useLargeTitleScroll`), titolo
32/38 e «5 di 8 · all'autoscuola arriva da solo». Una sola card protagonista:
la prima voce da fare **che ha già la sua schermata** (`dossierHero`), con
icona 3D, titolo, riga e «Inizia». Poi «Da fare» e «Fatti» a righe
(`DossierRow`: titolo 17, dettaglio 14.5, parola a destra in nero 600 se tocca
all'allievo, spunta nei fatti, freccia solo se la voce si apre). Skeleton e
dissolvenze 220 ms, senza rimbalzo, mai spente da «Riduci movimento».

Voci che si aprono oggi: solo **foto e firma** (le schermate di sempre, aperte
dalla home: `home/fascicolo-foto` = `more/profile-edit` in form sheet,
`home/fascicolo-firma` = `settings/signature` a tutto schermo). Le altre
arrivano con i passi REG-853…860: fino ad allora niente freccia e niente tocco.

## Link diretti (REG-877, `src/fascicolo/links.ts`)
`/(tabs)/home/fascicolo/<voce>?campo=<campo>`, con la voce in italiano
(`dati-anagrafici`, `codice-fiscale`, `documento`, `residenza`, `foto-e-firma`,
`certificato-medico`, `contratto`, `genitore`) e il campo come nei `fields` del
backend (es. `signature`). Da URL di sistema:
`com.tiziano.developer.reglo-mobile:///home/fascicolo/contratto?campo=contract`.
La rotta `fascicolo/[voce]` apre la schermata della voce se c'è (sopra il
fascicolo); altrimenti mostra il fascicolo, scorre fino alla riga e la segna
con un velo che si dissolve dopo 1,8 s. È la destinazione degli avvisi
«correggi questo dato» di 003 #20 (push con `voce` e `campo`: da agganciare in
`NotificationOverlay` quando arriva il tipo di notifica).

## Momento finale (m13)
`DossierDoneMoment` in `src/components/fascicolo/DossierParts.tsx` (auto 3D
rossa, «Fatto, <nome>», frase; pop 300 ms da 0.86): pronto, si aggancia alla
fine dell'ultimo passo quando ci sono i passi.

## File
| File | Ruolo |
|---|---|
| `src/components/fascicolo/DossierParts.tsx` | card home, card dell'autoscuola, card protagonista, righe e lista, titoli di sezione, momento finale, `DOSSIER_ART` |
| `src/screens/FascicoloScreen.tsx` | schermata |
| `src/fascicolo/links.ts` | link diretti, schermate delle voci, voce protagonista, testi delle card |
| `src/hooks/queries/useMyDossier.ts` | dati |
| `app/(tabs)/home/fascicolo/index.tsx`, `[voce].tsx`, `fascicolo-foto.tsx`, `fascicolo-firma.tsx` | rotte (registrate in `app/(tabs)/home/_layout.tsx`) |
| `assets/vita/certificato*.png` | icona 3D del certificato medico (Gemini 8/12/2026, palette nuova di §0.9) |
