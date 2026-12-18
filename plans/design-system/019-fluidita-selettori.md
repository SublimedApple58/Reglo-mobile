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
  - Allievi fase: una lista montata per fase (`PhaseLayer` + `phaseMotion`, ~180 ms), come «I miei / Tutti». Typecheck ok, NON ancora verificata a video (simulatore occupato da Tiziano alle 13:17).
- **In corso**: fase 1.
- **Prossimo passo**: col via di Tiziano sul simulatore: registrare il cambio fase (tocco→inizio lista < 50 ms, niente lampi); poi card Agenda «N guide fuori disponibilità»: altezza misurata animata con Reanimated (ombra ferma), card in dissolvenza 150-200 ms, testo del numero in dissolvenza senza rimontare, in sincronia con le schede; stesso principio per ogni banner che appare/sparisce al cambio filtro. Poi tabella finale, app su Allievi con andrea.romano.
- **Decisioni**: pill di filtro: colore con la curva Airbnb (520 ms); contenuti a ~180 ms dal tocco (`layerOpacity`); schede Agenda 220 ms; fase = stesso meccanismo delle pill (liste montate per fase).
- **File toccati**: `Capsules.tsx`, `FilterPager.tsx`, `InstructorNotesScreen.tsx`, `IstruttoreHomeScreen.tsx`, `LastMinuteSheet.tsx`, `ChoiceChips.tsx`, `Segmented.tsx`, `RoadHotspotsMapScreen.tsx`, `CLAUDE.md`, `docs/design-system.md`.
