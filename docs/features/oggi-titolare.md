# «Oggi» del titolare — TOLTA (piano 018 fase 3, 17/12/2026)

La tab «Oggi» (REG-794 rilascio 2) non c'è più per nessun ruolo. Decisione di
Tiziano del 17/12/2026 (piano `plans/design-system/018-titolare-v2.md`): i due
titolari partono dall'Agenda e tutto ciò che di utile stava in «Oggi» è finito
lì, con gli STESSI componenti (mai copie rifatte).

## Dove è finito ogni pezzo

| Era in «Oggi» | Ora |
|---|---|
| Protagonista «N su M in guida adesso», «oggi X guide · Y h, K già fatte», «… è all'esame» | TOLTO (18/12/2026). Era diventato una riga grigia sotto i giorni dell'Agenda (`SchoolStatusLine` + `todayModel`), che Tiziano ha bocciato: niente scritte di servizio non indispensabili, niente sostituti. Lo stato di ciascuno resta nelle testate delle colonne. |
| «N guide fuori disponibilità» di tutta la scuola | La card dell'Agenda (un componente solo): in «Tutti» e per il titolare conta tutta la scuola (query `['out-of-availability', company]`), in «La mia» solo le proprie (`[..., instructorId]`). |
| Righe degli istruttori con lo stato a parole | Testate delle colonne di «Tutti» (`SchoolDayColumns`): volto e nome. Lo stato a parole sotto il nome è stato tolto il 18/12/2026 (Tiziano): si legge dalla colonna. |
| Foglio istruttore (`today/instructor`): Chiama, Disponibilità, Assenze, Segna malattia, «Vedi la settimana» | Menu nativo sull'istruttore (`src/components/schoolDay/InstructorMenu.tsx`): tenendo premuta la testata della colonna o il nome nella sua settimana. Il tocco apre la settimana. Vedi [giorno-della-scuola.md](giorno-della-scuola.md). |
| «Le tue guide: N» (`AgendaTodayCard`) | Agenda «La mia». `AgendaTodayCard` è stata cancellata. |
| Campanella | In testata all'Agenda dei titolari; apre `home/notifications`. |

## Tab oggi

| Ruolo | Barra (iOS) |
|---|---|
| Titolare puro | Agenda · Allievi · Tu + «+» (sole icone, variante A di Tiziano) |
| Titolare-istruttore | Agenda · Road (se acceso) · Allievi · Tu + «+» |
| Istruttore | invariata |

Il «+» del titolare puro: «Guida» apre il foglio con la riga «Istruttore» da
scegliere; «Esame» e «Malattia» chiedono prima «Per quale istruttore?»; gruppo,
teoria e blocca orario hanno la loro riga Istruttore. Vedi [tab-bar.md](tab-bar.md).

## Cosa resta

- `app/(tabs)/today/index.tsx` = `<Redirect href="/(tabs)/home" />`; la tab è nascosta (`hiddenTabs`, `href: null` su Android) e `tabAllowedFor('today')` è falso.
- Lo stack `app/(tabs)/today/` resta per i fogli che qualche percorso apre ancora da lì (Road, disponibilità, notifiche).
- `homeRouteFor` porta tutti i ruoli staff su `/(tabs)/home`.

Tolti: `OwnerTodayScreen`, `app/(tabs)/today/instructor.tsx`, `ownerTodayInstructorStore`, `ownerAgendaRequestStore`, `AgendaTodayCard`; dal 18/12/2026 anche `ownerToday/SchoolStatusLine` e `ownerToday/todayModel` (la cartella `ownerToday/` non c'è più).

## Regole che restano valide

- **Malattia per un collega**: `sickLeaveSheetStore.forInstructorName` fa mandare `instructorId` a `instructor-sick-leave`. Il backend accetta `instructorId` solo dai titolari, quindi va mandato solo per un collega. Il foglio dice «Malattia di Marco».
- **Due presentazioni dello stesso form sheet insieme si annullano**: fra la chiusura di un foglio (o del picker «Per quale istruttore?») e l'apertura del successivo si aspettano 450 ms.
- **Ore accanto alle guide** (REG-839): formato unico `formatDrivingTime` / `withDrivingTime` in `src/utils/date.ts`.
