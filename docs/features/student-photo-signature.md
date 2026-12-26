# Foto profilo + Firma allievo

**Stato:** implementato su branch `feature/foto-firma-allievo` (2026-08-04). Backend: `reglo/docs/features/student-photo-signature.md`.

⚠️ **Richiede build nativa**: `expo-image-picker` è un modulo nativo NON presente nel binario runtime 2.1.0 → niente OTA per questa feature; serve dev build (o nuova build store con bump runtime).

## Cosa fa

> **Dal REG-966 (11/12/2026)** l'allievo cambia la foto dal bollino della fotocamera nella testata del Profilo (`src/profile/useProfilePhoto.ts`, stessa scelta nativa e stesso upload); il foglio `settings/profile-edit` non ha più foto né firma (solo `?campo=cellulare|nome`). La firma si fa e si rifà dal fascicolo; nel Profilo si vede nel visore dei Documenti. Vedi `student-profile.md`. Le righe qui sotto su `profile-edit` sono storiche.

- **Foto profilo**: da `profile-edit`, riga "Foto profilo" → Alert con "Scatta una foto" / "Scegli dalla libreria" (`expo-image-picker`, `allowsEditing: false`, niente ritagli). Dal 26/12/2026 ogni immagine caricata nel fascicolo o nel profilo passa dall'helper unico `src/utils/jpegImage.ts`: `LIBRARY_JPEG` per la libreria (`preferredAssetRepresentationMode: Compatible` + `quality: 0.92`), `CAMERA_JPEG` per `launchCameraAsync`, `CAPTURE_JPEG` per `takePictureAsync` (`imageType: 'jpg'`). Così le HEIC dell'iPhone arrivano in JPEG (la web app non le apriva e il server non ne faceva l'avatar). Nome e tipo inviati: `jpegFile`/`imageTypeOf`, presi dal file vero e mai da `asset.mimeType`/`fileName` (su Android descrivono l'originale). Lo scanner dei documenti scrive già JPEG; la firma va al server come tratti, non come immagine. Upload multipart → `POST /api/mobile/profile/photo`. La foto diventa l'avatar (SettingsScreen mostra la foto al posto delle iniziali).
- **Firma**: da `profile-edit`, riga "Firma" → route fullscreen `settings/signature` (`PAGE_SHEET`): pad touch con canvas a striscia larga (aspect 2.1), disegno via `PanResponder` + `react-native-svg`, Cancella/Conferma. Alla conferma invia i **tratti vettoriali** (`strokes` + dimensioni canvas + strokeWidth) a `POST /api/mobile/profile/signature`; il server rasterizza in PNG. Spinner → await → `refreshMe()` (niente optimistic).

## File

| File | Ruolo |
|------|-------|
| `src/components/ProfilePhotoEditor.tsx` | Avatar grande + pill "Modifica" con picker/upload/refresh (condiviso allievo + istruttore/titolare) |
| `src/profile/useProfilePhoto.ts` | Allievo (REG-966): foto dal bollino della testata del Profilo |
| `app/(tabs)/more/profile-edit.tsx` | Profile-edit istruttore/titolare: `ProfilePhotoEditor` (niente firma) |
| `app/(tabs)/settings/signature.tsx` | Pad firma (aperto dal fascicolo: `home/fascicolo-firma` e `iscrizione/firma` la riesportano) FULLSCREEN LANDSCAPE: app portrait-locked, UI ruotata 90° via transform (l'utente gira il telefono); tutta la superficie è il pad; "Annulla"+"Fatto" in alto a dx, "Cancella" a sx. Le coordinate PanResponder restano nello spazio locale → invio tratti invariato |
| `app/(tabs)/settings/_layout.tsx` | Registra `signature` con `presentation: 'fullScreenModal'` (niente sheet/card) |
| `src/components/ClayAccountParts.tsx` (`SessionFace`) | Volto della sessione: foto se `user.photoUrl`, altrimenti iniziali |
| `src/services/apiClient.ts` | Supporto `FormData` (multipart: niente Content-Type manuale, no JSON.stringify) |
| `src/services/regloApi.ts` | `uploadProfilePhoto`, `uploadSignature` |
| `src/types/regloApi.ts` | `UserPublic.photoUrl/signatureUrl` (solo da `/me`), `UploadMediaPayload`, `SignaturePoint/Stroke`, `UploadSignatureInput` |
| `app.json` | Plugin `expo-image-picker` con permessi IT (photos + camera) |

## Foto negli avatar OVUNQUE (estensione 2026-08-04)

- `src/services/userPhotos.ts` — cache + batching (60ms) su `GET /api/autoscuole/user-photos`; hook `useUserPhotoUrl`/`useInstructorPhotoUrl` + `invalidateUserPhoto`.
- `src/components/UserPhotoCircle.tsx` — wrapper: foto se presente, children (iniziali) altrimenti.
- Siti patchati: DayItinerary, WeeklyLiveCard, IstruttoreHomeScreen, exam-manage, CreateExamScreen, CreateGroupLessonScreen, manage-group-lesson-participants, InstructorNotesScreen, notes/group-students, StudentNotesDetailScreen, swap-lesson/swap-detail/SwapOffersScreen, OwnerInstructorScreen (via `instructor.userId`), MoreScreen (self, da `user.photoUrl`).
- Picker inclusi: `select-student` e `select-exam-students` (il `value` delle opzioni È lo userId), `OptionsPickerSheet` (nuovo campo opzionale `leadingUserId` su `OptionItem`, seedato da "Aggiungi allievo"), avatar allievo selezionato in `BookingForm`.

## Connessioni

- **Profilo allievo** (`features/student-profile.md`): testata con la foto, firma nel visore.
- **Session** (`src/context/SessionContext.tsx`): `refreshMe()` dopo ogni upload aggiorna `user.photoUrl/signatureUrl` ovunque.
- Il web scarica gli asset in variante originale/portale: vedi doc backend.

## Note

- Su simulatore la fotocamera non funziona: usare "Scegli dalla libreria".
- Il canvas firma è volutamente una striscia orizzontale: il portale la vuole 30×6mm.
