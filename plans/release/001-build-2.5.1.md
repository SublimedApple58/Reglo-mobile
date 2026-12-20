# Build nativa 2.5.1 (store), locale

Obiettivo: .ipa e .aab di produzione dal branch `feat/ui-v2-maplibre` (da 422e0d8c), versione 2.5.1,
fatti in locale con `eas build --local`, senza rotte `app/dev` nel bundle. Niente submit né upload: li carica Tiziano.
File finali in `~/Downloads/reglo-build-2.5.1/`.

## Fasi
1. Preparazione: spazio su disco (almeno 8 GB), versione 2.5.1, runtime, `.easignore` senza rotte di prova.
2. iOS: profilo con Associated Domains, `eas build --local --platform ios --profile production`, controllo del bundle nell'.ipa.
3. Android: `eas build --local --platform android --profile production`, controllo del bundle nell'.aab.
4. Consegna: file in `~/Downloads/reglo-build-2.5.1/`, intermedi cancellati, versione e build number.

## Stato
- Fatto:
  - pulizia sicura (cache Expo, Metro, Jest, Maestro, pnpm prune, archive Xcode 2.4.4/2.4.5): da 4,5 a 5,9 GB;
  - versione 2.5.1, runtime 2.5.1;
  - `.easignore` = `.gitignore` + `app/dev`, `src/dev`, `src/screens/dev`.
- In corso: fase 1, in attesa di Hiro.
- Prossimo passo: liberare ancora circa 2 GB (decide Hiro quali file), poi il login Apple per rigenerare il profilo iOS con gli Associated Domains, poi la build iOS dal worktree pulito `reglo-mobile-worktrees/build-prod-ios` portato al commit del bump.
- Decisioni:
  - runtime 2.5.1, perché da 2.5.0 (e7f72373) lo strato nativo è cambiato: Expo SDK 54→55, React Native nuovo, MapLibre, flash-list, patch native nuove. Gli OTA per i binari 2.5.0 restano sul runtime 2.5.0;
  - build da un worktree pulito, così le modifiche e i file non tracciati di altre sessioni restano fuori;
  - le rotte `app/dev` tracciate (5 file `ui-v2*`) sono escluse con `.easignore`.
- File toccati: `app.json`, `.easignore`, questo piano.
