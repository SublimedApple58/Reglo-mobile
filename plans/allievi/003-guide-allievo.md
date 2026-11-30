# Guide dell'allievo: una sezione per lo storico, un solo foglio della guida

**Cosa è stato fatto (30/11/2026, branch `feat/guide-allievo`, non ancora rilasciato):**
- Tab Guide a due viste scelte dai titoli grandi «Fatte | In programma»; si apre su «Fatte».
- «Fatte»: card «Come stai andando», riepilogo in una riga, guide per mese; la riga mostra percorso, esito del pagellino e inizio della nota.
- «In programma»: elenco semplice; «Tutte · N» della Home porta qui.
- Foglio della guida fatta unico, in ordine fisso, con sezioni titolate e icone 3D; pagellino a segmenti.
- Foglio «Come stai andando» (`guide/level`).
- Tolte: pagina «In programma», pagina «Le mie note» dell'allievo, card «In programma · N».

## Da dove nasce
Feedback dell'advisor Riccardo Suardi: (2) nella tab Guide la card «In programma» apre un'altra pagina e fatte e future sono separate in modo poco chiaro; (3) il dettaglio di una guida fatta si apre da due punti con due finestre diverse (il foglio e la card di «Le mie note»).

## Decisioni di Tiziano (30/11)
1. Due viste, ma la protagonista è «Fatte»: la Home è ciò che sta per succedere, Guide è lo storico. La lista deve far vedere il valore (percorso, nota, pagellino) con righe e tipografia, senza pillole.
2. Foglio unico sempre nello stesso ordine, più vivace: titoli di sezione e icone 3D già esistenti; niente sfondi grigi o crema, niente blu.
3. Le annullate restano tra le fatte con «Annullata».
4. Selettore: scartato il segmentato grigio; fra tre alternative (titoli con sottolineatura, titoli grandi, due metà) scelta la B, titoli grandi.

## Verifiche
iOS, simulatore, backend locale su DEV: percorso + nota + pagellino, in attesa di esito, da pagare, guida di gruppo con turni, «Tutte» dalla Home. Non provati: piazzale (nessun dato), Android.

Dettagli di comportamento: `docs/features/student-tabs.md`.
