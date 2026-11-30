# Immagini scambiate su iOS (30/11/2026)

## Il bug
Segnalato dagli allievi dell'Autoscuola New Drive: nel passo «Quando puoi fare guida?» dell'onboarding, al posto dell'orologio 3D compariva la copertina della home allievo (`assets/vita/home-quartiere.jpg`); ad alcuni, nel login, la stessa cosa al posto del logo.

Non era un problema di OTA né di file: i manifest pubblicati avevano gli hash giusti e i file non erano stati toccati.

## La causa (letta nel codice, non riprodotta sul simulatore)
1. All'avvio `app/index.tsx` mandava **sempre** alla home; subito dopo l'`AuthGate` rimandava al login o all'onboarding. Senza ruolo `RoleHomeScreen` cadeva sulla home dell'allievo. Lo stesso all'uscita, anche per istruttori e titolari. La home restava montata un istante, con la copertina (JPG grande) appena partita a caricare. Prova: col codice vecchio, a un avvio senza sessione partivano le richieste della home (`/autoscuole/students`, `/autoscuole/holidays`) prima del login.
2. Su iOS React Native riusa le viste native delle immagini. In `RCTImageComponentView.mm` (`didReceiveImage`) l'immagine arrivata in ritardo non viene scartata se la vista nel frattempo è stata riassegnata: controlla solo che la vista abbia uno stato, non che la risposta sia della richiesta giusta. La copertina finiva così sulla vista ora usata dall'orologio o dal logo.

## Il fix (solo JS)
- `app/index.tsx`: la prima rotta va dritta a destinazione (login, scelta autoscuola, onboarding, home), senza passare dalla home.
- `src/screens/RoleHomeScreen.tsx`: senza sessione pronta o senza ruolo non monta nessuna home.
- `src/components/useImageGuard.ts`, usato da `Icon3D` e `RegloLogo`: rete di sicurezza solo iOS. Se alla vista arriva un `onLoad` con proporzioni diverse da quelle del file impacchettato, l'immagine si rimonta con una `key` nuova (al massimo 2 volte, poi `onLoad` passa comunque). Non riconosce lo scambio fra due immagini con le stesse proporzioni.

## Regole che ne escono
- Non montare una schermata che l'`AuthGate` smonterà subito: la prima rotta decide da sé.
- Niente home «di ripiego» quando il ruolo non c'è.
- `expo-image` (`recyclingKey`) chiuderebbe il caso alla radice ma è un modulo nativo: serve una build. La correzione vera in React Native sarebbe una patch nativa a `didReceiveImage`.

## Prove (30/11, simulatore, backend finto locale)
Col fix: avvio con onboarding da fare → passo delle disponibilità con l'orologio giusto; avvio con sessione rifiutata → benvenuto col logo giusto, nessuna richiesta della home. Il bug **non** si è riprodotto col codice vecchio sul simulatore (6 avvii): lì le immagini si leggono dal pacchetto dell'app, non dalla cartella degli aggiornamenti come in produzione. Da verificare sui telefoni veri.
