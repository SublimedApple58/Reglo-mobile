# Profilo allievo (REG-966, dicembre 2026)

## Cosa fa
La tab **Profilo** dell'allievo è una pagina, non più un foglio: chi sei, cosa
hai dato all'autoscuola (se il modulo Gestionale è acceso), i contatti, le
preferenze e l'account. Si consulta; le poche modifiche (foto, nome, cellulare,
avvisi WhatsApp) stanno dove l'anteprima approvata le prevede. Piano e anteprime:
`plans/gestionale/007-profilo-allievo-bozza.md` (anteprime 03–15).

## Com'è fatta
- **Testata «chi sei»** (`ProfileHero`): volto grande col bollino della
  fotocamera, nome, autoscuola. Volto e bollino cambiano la foto
  (`useProfilePhoto`: scelta nativa Scatta/Libreria, carica, rilegge `/me`).
- **Card «I tuoi dati» / «Documenti»**: solo col modulo Gestionale acceso
  (`profileData.gestionale`). Sotto «Documenti» la prima cosa da rifare in nero
  o quanti documenti ci sono.
- **Contatti**: Nome (solo a modulo spento: acceso, il nome viene
  dall'anagrafica e il server risponde 403 `name_locked`), Cellulare, Email,
  «Avvisi su WhatsApp» con interruttore (`useWhatsAppAlerts`, niente
  aggiornamento ottimistico).
- **Preferenze**: Le tue guide (non in pratica), Disponibilità, Scansiona QR,
  Notifiche. **Account**: Esci, Elimina account, poi la versione.
- **I tuoi dati** (`profilo-dati`): anagrafica, residenza, contratto e
  informativa privacy, in sola lettura (si cambiano dalla segreteria).
- **Documenti** (`profilo-documenti`): miniature due per riga; un documento
  rimandato indietro ha il velo e «Da rifare». Un tocco apre il **visore**.
- **Visore** (`documento-visore`): su iOS ci si arriva con lo **zoom nativo**
  dalla miniatura (`Link.AppleZoom` → `Link.AppleZoomTarget`, push dello stack
  con la tab bar coperta; il trascinamento di sistema è spento con
  `usePreventZoomTransitionDismissal`). Il bersaglio avvolge SOLO le pagine,
  con larghezza e altezza esplicite (avvolgendo la radice `flex: 1` il visore
  restava nero); la miniatura passa `alignmentRect` = riquadro reale
  dell'immagine nel visore (proporzioni da `Image.getSize`, ripiego formato
  tessera), così si allarga nel documento e non in un rettangolo alto. Su Android `transparentModal` in
  dissolvenza. Fondo nero, facce Fronte/Retro scorrevoli, zoom a due dita o
  doppio tocco, chiusura con la X o trascinando giù. Legge dalla cache.

## Design system v2 (piano 004, 13/12/2026)
- Profilo = `TabPage` + `ProfileHeroCard` (volto piatto `Face`) + `ListSection`/`ListRow`.
- **Patente e istruttore sotto la card** (piano 021 fase 7, variante A, Tiziano 19/12/2026): due righe calme
  come «Il mio lavoro / Vivo a» del profilo Airbnb (`AboutLine` in `SettingsScreen.tsx`).
  - Ogni riga ha un'icona a linea 24 (`license`, `person`) e una frase 16/400. Niente filo, niente chevron: è sola
    lettura, la patente e l'istruttore si cambiano dalla segreteria.
  - Le frasi: «Patente B · cambio manuale» (cambio solo per le non-moto) e «Il tuo istruttore è Chiara Marino».
  - Dati già in cache, nessuna chiamata nuova. La categoria arriva da `useStudentPhase`, solo quella in corso. Il
    nome dell'istruttore da `useBookingOptions(user.id).assignedInstructorName`, che non si legge in attesa.
  - Una riga senza dato non c'è: niente istruttore assegnato, oppure categoria da scegliere (`needsLicensePath`).
  - Ogni riga entra con `GrowIn`, perché i dati possono arrivare dopo la card.
- «I tuoi dati», «Documenti», «Disponibilità» = `PushPage`; i dati sono righe
  col filo (voce nera, valore grigio sotto), i documenti miniature piatte a
  raggio 12 col testo a 13 sotto.
- Disponibilità: editor `StudentAvailabilityPicker` con righe v2, «Salva» nero
  nel `footer` di `PushPage` (prende il posto della tab bar finché c'è una modifica).
- «Le tue guide» (`LessonsOverview`): `FormSheet` v2, filtri in `FilterPills` (Tutte · Future · Svolte · Annullate · Assenti),
  mesi = titoli di sezione, guide = righe col filo, stato nella riga grigia.
- «Scansiona QR» (`InstructorLinkScreen`): momenti a tutta pagina (§3.4).
- La tab bar resta visibile in tutte le pagine del profilo (decisione dell'11/12).

## Profilo in attesa
Chi è approvato ma in attesa ha solo la tab Home: il volto in alto a destra di
`AllievoAwaitingScreen` apre `home/profilo` (`SettingsScreen awaiting`), con la
freccia indietro e senza Le tue guide, Disponibilità e Scansiona QR (e senza
leggere la disponibilità). Le pagine figlie stanno nello stack da cui si parte:
`useProfileRoutes()` sceglie `settings/` o `home/`.

## Dati
`useMyProfileData` fa un solo caricamento: le letture del fascicolo
(`personal-data`, `student-documents`, `medical-certificate`,
`student-contract`) in parallelo, solo col modulo acceso, con le stesse chiavi
dei passi del fascicolo. Skeleton finché non arrivano. Gli indirizzi delle
immagini durano 5 minuti: si rileggono al ritorno in primo piano e quando
un'immagine non si carica.

## File
| File | Ruolo |
|------|-------|
| `src/screens/SettingsScreen.tsx` (`renderStudentContent`) | la pagina Profilo |
| `src/components/StudentProfileParts.tsx` | `ProfileHero`, `useProfileRoutes` |
| `src/profile/ProfileList.tsx` | card, righe e sezioni con le misure dell'anteprima |
| `src/profile/ProfileDataScreen.tsx` | «I tuoi dati» |
| `src/profile/ProfileDocumentsScreen.tsx` | «Documenti» |
| `src/profile/DocumentViewer.tsx` | visore a tutto schermo |
| `src/profile/profileDocs.ts` | dai dati del fascicolo alle miniature e alle pagine del visore (puro) |
| `src/profile/useProfilePhoto.ts`, `useWhatsAppAlerts.ts` | foto e interruttore WhatsApp |
| `src/hooks/queries/useMyProfileData.ts` | il caricamento unico |
| `app/(tabs)/settings/profile-edit.tsx` | foglio di un contatto: `?campo=cellulare` o `?campo=nome` (`FORM_SHEET` + `FormSheet`, Salva spento finché non cambi) |
| `app/(tabs)/settings/{profilo-dati,profilo-documenti,documento-visore,fascicolo-contratto-testo}.tsx` | rotte nella tab Profilo |
| `app/(tabs)/home/{profilo,profile-edit,profilo-dati,profilo-documenti,documento-visore,fascicolo-contratto-testo}.tsx` | le stesse nello stack Home (profilo in attesa) |

Tolti in chiusura: `ProfileSummaryCard`, `ClayPageHeader`, `ProfileDossier`, il
vecchio foglio «Modifica profilo» con foto, firma e WhatsApp. La firma si fa e
si rifà solo dal fascicolo (`settings/signature`, riesportata da
`home/fascicolo-firma` e `iscrizione/firma`); nel profilo si vede nel visore.

## Backend
`/api/mobile/me` e login danno `firstName`/`lastName`; `/api/mobile/profile`
cambia nome e cognome separati (403 `name_locked` col Gestionale acceso).
`User.name` deriva da nome e cognome (`reglo/lib/user-name.ts`).

## Collegamenti
- **Fascicolo** (`fascicolo.md`): stesse letture e stesse chiavi di cache; un
  passo rifatto aggiorna subito il profilo.
- **Foto e firma** (`student-photo-signature.md`), **Avvisi WhatsApp**
  (`whatsapp-alerts.md`), **Le tue guide** (`guide-annullate.md`),
  **Disponibilità** (`onboarding-allievo.md`), **QR** (`instructor-qr-link.md`).
