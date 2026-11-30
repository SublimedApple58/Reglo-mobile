# Brutte notizie: Avviso e Foglio di notizia

## What it does
Un solo modo, uguale in tutta l'app, di dire che qualcosa è andato storto
(piano approvato da Tiziano il 30/11/2026). Le schermate non scelgono più fra
testo rosso, `Alert` e toast: passano l'errore a `src/feedback/` e mostrano
quello che esce.

| Situazione | Come si dice | Chiamata |
|---|---|---|
| Non si può andare avanti in questo flusso (limite settimanale, crediti finiti) | **Foglio di notizia**: si chiude la pila di fogli e si apre un form sheet con titolo, una o due righe, un bottone | `openNews` / `replaceWithNews` |
| Si può riprovare o cambiare una scelta (orario appena preso, rifiuto del server) | **Avviso**: toast in alto, sopra i fogli, che restano aperti | `showNotice` / `showProblem` |
| Manca la rete o scade il tempo | **Avviso** con un testo solo («Sei senza connessione. Riprova tra poco.») | `showProblem` |
| Campo sbagliato o mancante | sotto il campo (`ClayField error`) | — |
| Domanda sì/no, permessi di sistema | `Alert` nativo | — |

## Key files
- `src/feedback/problem.ts` — `describeProblem(err, fallback)`: classifica l'errore (`blocking` / `refused` / `network`) dal `code` e dallo stato della risposta; `problemCode(err)`.
- `src/feedback/notice.tsx` — store + `NoticeHost` (montato in `app/_layout.tsx`). Su iOS il toast vive in una `FullWindowOverlay`: sta sopra i form sheet nativi e il foglio sotto resta toccabile (verificato sul simulatore, iOS 26.2). Durata 3,6 s, di più per i testi lunghi; si toglie trascinandolo in su.
- `src/feedback/news.ts` + `NewsSheet.tsx` — store seed-and-callback e corpo del foglio; rotta `home/news` (`FORM_SHEET`). `onCta` gira dopo la chiusura del foglio.
- `src/components/ToastNotice.tsx` — la card del toast (entra in 220 ms, esce in 200, senza rimbalzo, `ReduceMotion.Never`).

## Aptica
Avviso: «warning» per un rifiuto, niente per la rete. Foglio di notizia: «error» una volta all'apertura.

## Dove è già in uso (fasi 1–2)
Prenotazione allievo (`booking-flow`, `booking-slots`, `booking-review` via
`AllievoHomeScreen`), `swap-detail`, `SlotOfferSheet`, `LastMinuteSheet`.
Il resto dell'app (home, istruttore/titolare, Road) usa ancora i modi vecchi:
censimento e ordine dei lavori in `plans/feedback/001-errori-app.md`.

## Regole
- Per aprire il Foglio di notizia da uno stack diverso da `home` va registrata la rotta in quello stack (come `credits-needed`).
- Il toast per schermata (`<ToastNotice>` montato a mano) resta dove c'è finché la schermata non viene migrata; nel codice nuovo si usa solo `showNotice`.
- «Crediti finiti» (`home/credits-needed`) è lo stesso gesto con una sua illustrazione: resta com'è.

## Connected features
- **Booking Flow** (`booking-flow.md`): limite settimanale detto prima e alla conferma.
- **BookingSuccessOverlay**: stessa tecnica (`FullWindowOverlay`) per la conferma riuscita.
