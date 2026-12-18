# 019 — Fluidità di tutti i selettori e filtri

Obiettivo (Tiziano 18/12/2026, priorità numero uno): ogni selettore/filtro dell'app è fluido. L'indicatore anima sul
thread della UI dal fotogramma del tocco; il contenuto cambia dopo, non urgente, con una dissolvenza di 150–200 ms;
dati prefetchati, viste montate. Schede coi volti dell'Agenda: 200–250 ms, niente molla lunga. Verifica: registrazione
col bundle di produzione di ogni selettore, nessun fotogramma fermo né scatto durante la transizione.

## Fasi
1. Codice: Agenda «La mia / Tutti», Allievi (pill + fase), Guide, Passaguida, Posti liberi, Road (periodo), notifiche;
   componenti comuni (`FilterPills`, `FilterPager`, `Segmented`, `ChoiceChips`).
2. Verifica a video col bundle di produzione, selettore per selettore; tabella finale; app su Allievi con andrea.romano.

## Stato
- **Fatto**: Allievi `7a3e8b8`. Giro selettori `feb0eaf` (Agenda schede 220 ms, ChoiceChips, Segmented, Road, Posti liberi, priorità in CLAUDE.md/design system). Poi (commit dopo `feb0eaf`):
  - BUG vero degli strati: `LAYER_DONE_AT` dichiarata DOPO la worklet `filterLayer` → `undefined` sul thread UI, opacità NaN: la lista cambiava solo a fine pill (~500 ms). Ora `layerOpacity(a,b,t,i)` con 0,75 dentro; misurato: lista e pill partono nello stesso fotogramma (0 ms). Vale anche per `FilterPager` (Guide, Passaguida).
  - Agenda: incrocio delle viste dal tocco sul thread UI (`scopePickUI`), card «fuori disponibilità» col numero di prima + prefetch dell'altro ambito. Video: incrocio continuo, poi solo il numero cambia (di scatto: da fare).
  - Allievi fase: la versione «una lista per fase» (10 FlatList, ~60 righe, montaggi in sottofondo) dava scatti a Tiziano: TOLTA. Ora una lista per «I miei» e una per «Tutti»; al tocco sulla voce del menu (`onPickNow` di `RegloMenu`/`FilterMenuPill`) le righe sfumano in 150 ms insieme alla chiusura del menu; lo store arriva a menu chiuso (anticiparlo ferma la chiusura: 73 ms misurati), un solo ridisegno a righe trasparenti, rientro 140 ms dall'effetto di layout; la lista nascosta segue a dissolvenza finita. Video: tocco→inizio 15 ms; ~50 ms di salto subito dopo il tocco e ~115 ms a righe trasparenti prima del rientro (schermo fermo).
  - `FadeText` (titolo di `RowCard`): un titolo che cambia sfuma via 80 ms e rientra 80 ms, senza rimontare la card. Card Agenda: niente più sparizioni (dato di prima + prefetch), conteggio in dissolvenza a scheda ferma (~330 ms dopo il tocco).
- **In corso**: fase 1.
- **Prossimo passo**: fase 2 = prova di Tiziano. Aperti: ~115 ms a righe trasparenti nel cambio fase (catena chiusura menu → JS → ridisegno → rientro) e conteggio della card Agenda che parte a scheda ferma; Guide, Passaguida, Road, Posti liberi da registrare (servono account allievo / Road).
- **Decisioni**: pill di filtro: colore con la curva Airbnb (520 ms); contenuti a ~180 ms dal tocco (`layerOpacity`); schede Agenda 220 ms; fase = una lista per pill, righe in dissolvenza al tocco sul menu, scambio a righe trasparenti (piano approvato da Hiro 18/12, dopo che le liste per fase davano scatti).
- **File toccati**: `Capsules.tsx`, `FilterPager.tsx`, `InstructorNotesScreen.tsx`, `IstruttoreHomeScreen.tsx`, `LastMinuteSheet.tsx`, `ChoiceChips.tsx`, `Segmented.tsx`, `RoadHotspotsMapScreen.tsx`, `CLAUDE.md`, `docs/design-system.md`.
