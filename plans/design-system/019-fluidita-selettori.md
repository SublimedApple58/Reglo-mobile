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
- **Fatto**: Allievi `7a3e8b8` (niente skeleton/cascata coi dati in memoria, dissolvenza ~200 ms, fase via e dentro).
- **In corso**: fase 1.
- **Prossimo passo**: Agenda «La mia / Tutti» (`IstruttoreHomeScreen`, `look="tabs"`).
- **Decisioni**: pill di filtro: colore con la curva Airbnb (520 ms) misurata; contenuti a ~200 ms (`filterLayer`).
- **File toccati**: —
