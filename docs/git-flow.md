# Git flow & ambienti — Reglo Mobile

Come si lavora con branch e ambienti **dev → staging → prod** lato mobile. La fonte completa (web/backend, dettagli staging) è in `reglo/docs/architecture/git-flow.md` + `reglo/docs/STAGING.md`.

## Branch & ambienti

| Branch | Ambiente | Note |
|--------|----------|------|
| _feature branch_ (es. `feature/vehicles-redesign`) | dev | dove si sviluppa; **lo stesso nome su entrambi i repo** (`reglo` + `reglo-mobile`) per i lavori grossi |
| **`staging`** | pre-rilascio CONDIVISO | l'app ci punta con `npm run ios:staging` / `android:staging` (API = `staging.reglo.it`) |
| **`master`** | **produzione** | da qui partono le build/OTA prod |

- **Lavori grossi → feature branch dedicato su ENTRAMBI i repo**, mai diretto su `master` finché non finito/approvato.
- **`staging` è condiviso**: prima di shippare lato backend, si allinea `origin/staging` nel branch (vedi doc reglo). Il mobile non ha un branch `staging` proprio da deployare: testa contro il **backend** di staging.

## Testare contro staging
```bash
npm run ios:staging       # simulatore iOS → API staging.reglo.it (+ header bypass)
npm run android:staging   # emulatore Android → idem
```
Richiede il file `reglo-mobile/.staging-bypass` (gitignored) col Protection Bypass secret di Vercel:
```bash
printf '%s' '<protection-bypass-secret>' > reglo-mobile/.staging-bypass
```
Le modifiche solo-JS si vedono in **hot-reload** (Metro), niente rebuild nativo; serve un rebuild solo se cambiano moduli/asset nativi.

## Rilascio in produzione (con OK esplicito dell'utente)
1. Merge `feature` → **`master`**.
2. **OTA** (per modifiche solo-JS): `eas update --platform ios --branch production --environment production --message "..."` **poi** lo stesso con `--platform android`, sul runtime di `app.json` (oggi **2.5.1**, vedi «Stato attuale» sotto). Un solo publish per piattaforma.
   - **MAI `--auto`** (punta a `master` invece che a `production`). **MAI `--platform all`** (sempre ios e android separati).
3. **Native build** (solo se cambia lo strato nativo): segui la checklist [Rilascio build nativa (store) + OTA dopo](#rilascio-build-nativa-store--ota-dopo).

## Rilascio build nativa (store) + OTA dopo

> **Stato attuale** (aggiorna questa riga a ogni rilascio nativo, 23/12/2026): `master` ha `version` **2.5.1** e `runtimeVersion` **"2.5.1"** (SDK 55, MapLibre, Associated Domains, `expo-store-review`); force-update floor **2.5.1** (`MIN_SUPPORTED_VERSION` in `reglo/app/api/mobile/app-config/route.ts`), quindi i binari 2.4.x sono obbligati ad aggiornare e **gli OTA si pubblicano UNA volta sola**, sul runtime 2.5.1. Canale EAS **`production`** (`--branch production`), `--platform ios` **poi** `--platform android`, e nell'output di eas update il runtime deve essere 2.5.1. In `--non-interactive` serve **`--environment production`**: con quel flag le variabili `EXPO_PUBLIC_*` arrivano solo dalle env EAS di production (oggi lì non c'è la chiave Google Places, quindi l'autocompletamento indirizzi resta spento negli OTA finché non la si aggiunge, decisione di Tiziano del 22/12).
>
> **Prima di ogni OTA: `npx patch-package`** (o `npm install`) nella cartella da cui pubblichi. Le patch in `patches/` si applicano solo all'install (`postinstall`), non con `git pull`: con `node_modules` vecchi il bundle esce senza patch. Successo il 26/11/2026 (REG-800): OTA iOS da una copia senza la patch di expo-router → icone accese della tab bar iOS come sagome nere. Controllo (dal 23/12, expo-router 55): per ogni file in `patches/`, `patch -p1 -R --dry-run < patches/<file>` deve passare (= patch già applicata).
>
> Comando sicuro: `env -u EXPO_PUBLIC_API_URL -u CI npx eas update --branch production --environment production --non-interactive --platform ios --clear-cache --message "..."` (poi lo stesso con `--platform android`). `--clear-cache` è obbligatorio se di recente si è fatto un export con un URL diverso (catture/anteprime): la cache di Metro tiene l'URL vecchio inlinato. Dopo ogni publish: `strings dist/_expo/static/js/<ios|android>/*.hbc | grep -c app.reglo.it/api` deve dare 1 e lo stesso grep di `127.0.0.1` e `staging.reglo.it` deve dare 0.

Ogni passo outward-facing (build prod, submit, OTA, floor) solo con **OK esplicito dell'utente**.

### 1. Serve davvero una build nativa?
Serve se cambia lo **strato nativo**: nuovo pacchetto con codice nativo (o rimosso), upgrade Expo SDK / React Native, config nativa (`app.json` plugin, permessi, `ios`/`android`, icone/splash).
Check prima di ogni OTA e prima di decidere:
```bash
git diff <commit del binario live> HEAD -- package.json app.json
```
Se compaiono moduli nativi nuovi → **niente OTA**, serve la build. Un OTA con un modulo nativo assente dal binario **crasha l'app al lancio** (successo il 2026-06-10).

> **Moduli nativi arrivati con la 2.5.1** (20/12/2026): `expo-store-review` (REG-842, `docs/features/store-review.md`) e `@maplibre/maplibre-react-native` 11.5.2 (mappe di Road). Il JS li carica comunque in modo tollerante (`requireOptionalNativeModule`; `hasMapLibre()`/`loadMapLibre()` di `src/road/maplibre.ts` col ripiego react-native-maps): **mai `import` diretto di MapLibre** fuori da lì.

### 2. `runtimeVersion`
- È una **stringa fissa manuale** in `app.json` (non `policy: appVersion`, non `fingerprint`): definisce il cohort OTA.
- Si bumpa **SOLO** su cambio nativo **o** su un cutover force-update voluto (cohort nuovo). Per OTA JS/asset resta invariato.
- Si bumpa **sempre insieme a `version`** marketing (es. 2.3.0 → 2.4.0 entrambi) e si aggiorna la nota `"//"` in `app.json`.
- iOS e Android si buildano **insieme** (stesso runtime):
  ```bash
  eas build --profile production --platform ios
  eas build --profile production --platform android
  ```
  Build number: `autoIncrement` + `appVersionSource: "remote"` in `eas.json` → non toccarlo a mano.

### 3. Submit agli store
Upload manuale (Transporter per iOS, Play Console per Android), poi review e rilascio. Da quando il runtime è bumpato, gli OTA vanno **solo** al nuovo cohort: i binari vecchi restano fermi al loro ultimo OTA.

### 4. Dopo che è live su ENTRAMBI gli store: alza il force-update floor
- In `reglo/` → `app/api/mobile/app-config/route.ts` → `MIN_SUPPORTED_VERSION = { ios, android }` = nuova versione.
- Passa dal flusso web normale: feature branch → `staging` → `main` (push su `main` = deploy Vercel).
- Verifica (~2-3 min di propagazione): `curl https://app.reglo.it/api/mobile/app-config`.
- Il gate (`useForceUpdate` in `app/_layout.tsx`, `src/config/forceUpdate.ts`) è nei binari da 2.0.0: nessuna modifica mobile. Scatta al cold-start, fail-open. Rollback = rimetti il valore precedente.

### 5. OTA successivi
```bash
eas update --branch production --environment production --platform ios --message "..."
eas update --branch production --environment production --platform android --message "..."
```
Raggiungono solo i binari col runtime di `app.json` al momento del publish: oggi il 2.5.1, una volta sola (vedi «Stato attuale»). **MAI `--auto`** (punta a `master`), **MAI `--platform all`**. Niente staging mobile: si verifica in locale e si rilascia in prod.

### 6. Recovery (OTA rotto in prod)
```bash
eas update:roll-back-to-embedded --branch production --platform ios --runtime-version <runtime> --message "..."
# poi lo stesso con --platform android
```
In non-interattivo `--runtime-version` è obbligatorio.

### 7. Chiudi il giro
Aggiorna la riga **Stato attuale** in cima a questa sezione (runtime + floor + data).

## Regole d'oro
1. `staging` è condiviso → lato backend si allinea PRIMA di shippare (doc reglo).
2. Niente lavoro diretto su `master` per task grossi → feature branch su entrambi i repo.
3. Niente OTA/build prod senza OK esplicito dell'utente.
4. Prima del merge in `master` le verifiche sono `npx tsc --noEmit -p .` + `npx expo export --platform ios` (il bundle compila): il repo **non ha script di lint né di test**, non cercarli. Dal REG-794 tsc è pulito (via la navigazione legacy `App.tsx`/`index.ts`/`src/navigation`, mai usata: l'entry è `entry.ts`).
5. Un branch costruito sopra un altro branch **non ancora in `master`** se lo porta dietro: il merge in `master` pubblica anche quello (es. REG-639 nato su REG-638 ha portato tutto Road in `master` il 28/10). Prima del merge controlla `git log origin/master..HEAD` e dillo all'utente.
