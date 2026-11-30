# Passaguida: la sezione «Scambi» dell'allievo rifatta

## Cosa è stato fatto (30/11/2026)
- Tab rinominata **«Passaguida»** (era «Scambi»).
- `StudentSwapsScreen` riscritta sulla proposta **B «due mensole»**: sopra i biglietti ceduti dai compagni (freccia giù = prendi), sotto le proprie guide (freccia su = cedi). La guida ceduta vola sulla mensola dei compagni e ci resta col bordo nero e «Tua fino alle …».
- Tolti il foglio «Lascia una guida» (`LeaveLessonSheet`, `swaps/leave-lesson`) e la copertina `scambi-chiavi`.
- Nessun cambio al backend.
- Provato su iOS (simulatore, DB dev): mensole, cessione col volo, attesa, ritiro, vuoto. Non provati: «Prendi la guida» fino in fondo (codice invariato), Android.
- Documentazione: `docs/features/swaps.md`, `student-tabs.md`, `design-system.md`, `tab-bar.md`, `INDEX.md`, `impact-map.md`.

## Origine
Feedback di Riccardo (advisor): «la sezione Scambi non si capisce: dal nome non si intuisce che serve a cedere una propria guida a un altro allievo o a prendere quella di un altro». Regola di Tiziano: niente righe di spiegazione, la funzione si capisce dalla forma, come il passo «Quando puoi fare guida?».

## Piano
1. **Analisi**: catture di oggi (`/tmp/hiro-anteprime/scambi-allievo/oggi-*`). Problemi: il nome (non è uno scambio), quattro vocabolari per la stessa azione, quattro righe di spiegazione nella pagina vuota, il cedere nascosto dietro un bottone.
2. **Proposte** (`proposta-*`): A «Prendi | Cedi» con il palco animato; B «due mensole». Nomi: Passaguida, Cedi e prendi, Bacheca.
3. **Scelta di Tiziano**: B + «Passaguida».
4. **Implementazione** nel worktree `scambi-allievo`, branch `feat/scambi-allievo`.

## Modifiche in corso d'opera
- Cedere non chiede conferma: è reversibile («Ritira la richiesta» dal riepilogo).
- La mensola dei compagni è ordinata per data della guida (prima metteva in evidenza l'ultima ceduta).
- Secondo giro (Tiziano: «è diverso dall'anteprima»): l'anteprima è la fonte di verità. Titolo subito sotto la barra di stato (via la `ClayNavBar`), tacche piene grigie, ombre, cerchi, distanze e testi con i valori dell'anteprima; confronti affiancati in `finale-*-confronto.png`. Restano veri dell'app tab bar (la voce attiva ha la capsula della barra nativa di iOS), barra di stato e dati.

## Rimasto fuori
- Allineare i nomi nelle altre schermate («Cerca sostituto», «Sostituzione richiesta», «Ritira la richiesta», testi delle notifiche).
- Prova su Android.
