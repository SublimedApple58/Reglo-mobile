# Passaguida: la sezione «Scambi» dell'allievo rifatta

## Cosa è stato fatto (30/11/2026)
- Tab rinominata **«Passaguida»** (era «Scambi»).
- `StudentSwapsScreen` riscritta sulla proposta **A «Prendi | Cedi»**, 1:1 con le anteprime `proposta-A1…A6`: testata con tu, i compagni e il biglietto che vola (`PassStage`), titoli grandi come selettore, biglietto grande «Prendila» e biglietti piccoli «Prendi», vista «Cedi» con scelta, CTA e guida ceduta in attesa («Riprendila»), vuoto a sagoma di biglietto.
- Tolti il foglio «Lascia una guida» (`LeaveLessonSheet`, `swaps/leave-lesson`) e la copertina `scambi-chiavi`.
- Nessun cambio al backend.
- Provato su iOS (simulatore, DB dev): Prendi con guide e vuoto, Cedi senza scelta, con scelta, cessione, attesa, «Riprendila», volo al cambio di vista. Confronti affiancati anteprima | app in `/tmp/hiro-anteprime/scambi-allievo/finaleA-*-confronto.png`. Non provati: «Prendi la guida» fino in fondo (codice invariato), Android.
- Documentazione: `docs/features/swaps.md`, `student-tabs.md`, `design-system.md`, `tab-bar.md`, `INDEX.md`, `impact-map.md`.

## Origine
Feedback di Riccardo (advisor): «la sezione Scambi non si capisce: dal nome non si intuisce che serve a cedere una propria guida a un altro allievo o a prendere quella di un altro». Regola di Tiziano: niente righe di spiegazione, la funzione si capisce dalla forma, come il passo «Quando puoi fare guida?».

## Piano
1. **Analisi**: catture di oggi (`oggi-*`). Problemi: il nome (non è uno scambio), quattro vocabolari per la stessa azione, quattro righe di spiegazione nella pagina vuota, il cedere nascosto dietro un bottone.
2. **Proposte** (`proposta-*`): A «Prendi | Cedi» con la testata animata; B «due mensole». Nomi: Passaguida, Cedi e prendi, Bacheca.
3. **Scelta di Tiziano**: A + «Passaguida».
4. **Implementazione** nel worktree `scambi-allievo`, branch `feat/scambi-allievo`.

## Modifiche in corso d'opera
- Per un equivoco è stata implementata prima la B (commit `51e4da6`, `79ce74f`); Tiziano voleva la A: la B è stata tolta e sostituita, mai rilasciata.
- Regola fissata da Tiziano: l'anteprima approvata è la fonte di verità, 1:1; non si copiano solo le imprecisioni del mockup (barra di stato, tab bar ridisegnata, dati finti).
- Volo della testata: le anteprime ferme e il fotogramma finale di A6 non coincidono (in A6 «Cedi» finisce coi compagni, in A3 il biglietto è in mano a te). Scelta: il volo di A6 al cambio di vista, poi il biglietto si dissolve e ricompare nella posizione delle anteprime ferme.
- L'auto del biglietto grande è sempre rossa: il server non manda il colore del veicolo delle guide cedute.
- «Riprendila» non chiede conferma (nell'anteprima è un bottone diretto).

## Rimasto fuori
- Allineare i nomi nelle altre schermate («Cerca sostituto», «Sostituzione richiesta», «Ritira la richiesta», testi delle notifiche).
- Colore del veicolo nelle guide cedute (backend).
- Prova su Android.

## Giro dell'1/12/2026: testata

Tiziano: l'animazione della testata andava a scatti e non si capiva (il biglietto andava e tornava). Scartate due alternative (volante, posto di guida); tenuto il concept e rifatta l'animazione: viaggio unico, il biglietto resta dove arriva (in «Cedi» sempre dai compagni), un solo valore sul thread UI, vista che cambia all'arrivo. Avatar vivi: foto profilo o iniziali su tinte calde, sempre tre cerchi (i mancanti color sabbia). Anteprima: `testata-corretta.html`.
