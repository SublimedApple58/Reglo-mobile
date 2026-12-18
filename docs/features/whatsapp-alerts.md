# Avvisi su WhatsApp — consenso dell'utente (REG-500)

Reglo manda promemoria e cambi di programma anche su WhatsApp, dal numero di
Reglo, a chi **non** riceve la push (cascata App → WhatsApp → Email, decisa
lato backend in `reglo/lib/autoscuole/channel-cascade.ts`). Sul mobile c'è solo
la parte di consenso.

## File

| File | Cosa fa |
|------|---------|
| `src/components/WhatsAppAlertsRow.tsx` | Riga «Avvisi su WhatsApp» con interruttore. Legge e scrive `/api/mobile/me/whatsapp`. Niente aggiornamento ottimistico: spinner → risposta → rilettura. |
| `src/profile/useWhatsAppAlerts.ts` | Profilo allievo (REG-966): la riga con l'interruttore sta nei Contatti della pagina, sotto l'email. |
| `src/profile/WhatsAppWaitNote.tsx` | Riga «In attesa di WhatsApp» / «Non è arrivato «START»» sotto l’etichetta, con `GrowIn` (piano 020 fase 10). |
| `app/(tabs)/more/profile-edit.tsx` | Profilo istruttore/titolare: stessa riga. |
| `src/screens/signup/SignupSteps.tsx` | Frase di consenso sotto il campo del cellulare (REG-812); `SignupContext.submit` manda `whatsappConsent: true` alla registrazione |
| `src/services/regloApi.ts` | `getWhatsAppPreference`, `setWhatsAppPreference`. |
| `src/types/regloApi.ts` | `WhatsAppPreference`, `StudentRegisterInput.whatsappConsent`. |

## Regole

- Spegnere = revoca (`User.whatsappOptOutAt`), lo stesso effetto di rispondere
  STOP al numero di Reglo.
- **Riaccendere passa da WhatsApp.** Dopo uno STOP Telnyx blocca il numero
  finché la persona non scrive START (o UNSTOP), e quel blocco non si toglie
  via API. Se c'è una revoca, `PATCH` risponde `needsStart` + `startUrl`
  (`https://wa.me/<numero>?text=START`): l'app apre la chat con il testo
  pronto, il webhook riceve lo START e toglie la revoca, e la riga si
  riaccende quando l'app torna in primo piano (`AppState` → rilettura).
- **Attesa della conferma** (piano 020 fase 10, 18/12/2026): il webhook arriva
  qualche secondo DOPO il ritorno nell'app, quindi una sola rilettura trovava
  ancora la revoca e l'interruttore restava spento. Ora `useWhatsAppAlerts`
  segna l'attesa all'apertura di WhatsApp (`phase: 'waiting'`, condivisa fra
  le schermate) e, tornati nell'app, rilegge ogni 2 s per 45 s: sotto
  l'etichetta `WhatsAppWaitNote` dice «In attesa di WhatsApp» coi puntini
  (entra con `GrowIn`, l'interruttore è fermo); alla conferma l'interruttore
  si accende con la vibrazione di successo e la riga torna com'era; senza
  conferma «Non è arrivato «START»: tocca e invialo» (nero) e un tocco riapre
  la chat. Usato in Profilo allievo (`SettingsScreen`) e «Tu» (`MoreScreen`).
- **Su staging non si riaccende mai**: il webhook del numero Telnyx punta a un
  solo ambiente (produzione) e staging non ha un suo numero né un suo webhook;
  lo START toglie la revoca nel DB di produzione, non in quello di staging.
  Le prove di riaccensione si fanno in produzione (o con un mock locale).
- Gli utenti già registrati prima del 22/10 hanno consenso implicito: ogni
  messaggio WhatsApp porta «Rispondi STOP per non ricevere più questi avvisi».
- Solo JS: si rilascia via OTA, nessun modulo nativo.
