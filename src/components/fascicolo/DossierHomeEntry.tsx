import React, { memo, useCallback, useEffect, useMemo, useRef } from 'react';
import { View, type ImageSourcePropType } from 'react-native';
import { useRouter, useSegments } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { RowCard, type LineIconName } from '../v2';
import { useSession } from '../../context/SessionContext';
import { hasDossierFixes, stepOfItem } from '../../fascicolo/access';
import { isRequestsScope, requestStepFor, requestsOf, requestsRunSteps } from '../../fascicolo/requests';
import type { DossierRedoData } from '../../types/notifications';
import { studentProgress } from '../../fascicolo/doneMoment';
import { isExtraStep } from '../../fascicolo/extraDocument';
import { enrollmentStore } from '../../fascicolo/enrollmentStore';
import { dossierFixes, extraRedos, fixCta, fixSentence, type DossierFix } from '../../fascicolo/redo';
import { useContinueDossier } from '../../fascicolo/useContinueDossier';
import { queryKeys } from '../../hooks/queries/queryKeys';
import { onAppBlocked } from '../../services/apiClient';
import { notificationEvents } from '../../services/notificationEvents';
import { subscribePushIntent } from '../../services/pushNotifications';
import { VITA_ART } from '../../theme/vitaArt';
import type { StudentDossierExtraDocument, StudentDossierItem, StudentDossierPayload } from '../../types/regloApi';
import { isStudent } from '../../utils/roles';
import { CardChevron, DossierHomeCard, DossierList, DossierRow } from './DossierParts';
import type { DossierHomeState, DossierRedoCard, DossierSlot } from '../../screens/allievoHome/homeModel';
import { Ionicons } from '@expo/vector-icons';
import type { EnrollStepKey } from '../../fascicolo/enrollment';

/** «Da sistemare»: l'avvertenza, non la campanella (la campanella vuol dire notifica). */
export const FIX_ART = VITA_ART.avvertenza;

/**
 * La card del fascicolo in home (flusso unico, 10/12/2026). Di solito è «Il
 * tuo fascicolo · Continua», che rientra nel percorso della registrazione.
 * Quando la segreteria ha rimandato indietro qualcosa (REG-865) al suo posto
 * c'è «Da sistemare»: cosa va rifatto e perché, e un tocco apre solo quei
 * passi, in fila.
 */

/**
 * Apre il percorso sui soli passi rimandati, se nel fascicolo in cache ce ne sono. Restituisce `false` se non
 * l'ha aperto (fascicolo spento per l'app o tutto già rifatto): chi chiama decide cosa mostrare, niente salto in
 * `/iscrizione` che si richiude da solo (26/12/2026).
 */
export function useFixDossier() {
  const { user, activeCompanyId } = useSession();
  const queryClient = useQueryClient();
  return useCallback(() => {
    if (!user?.id) return false;
    const cached = queryClient.getQueryData<StudentDossierPayload>(queryKeys.studentDossier(activeCompanyId));
    if (!hasDossierFixes(cached)) return false;
    void enrollmentStore.start({ userId: user.id, offset: 0, fix: true });
    return true;
  }, [activeCompanyId, queryClient, user?.id]);
}

/** Piano 018, percorso breve: i soli passi chiesti, in fila (`RequestsFlow`). */
export const REQUESTS_RUN_ROUTE = '/(tabs)/home/fascicolo-richieste';

/**
 * Il tocco su una card del fascicolo in Home (protagonista o card piccola). Piano 018 (Tiziano 26/12/2026): con 2
 * o più richieste della segreteria il riepilogo apre il percorso breve coi soli passi chiesti; con una sola, o col
 * fascicolo normale, dritto al passo come sempre.
 */
export function useOpenDossierStep() {
  const { activeCompanyId } = useSession();
  const queryClient = useQueryClient();
  const router = useRouter();
  return useCallback(
    (step: string) => {
      const cached = queryClient.getQueryData<StudentDossierPayload>(queryKeys.studentDossier(activeCompanyId));
      const many = requestsRunSteps(requestsOf(cached)) !== null;
      router.push((many ? REQUESTS_RUN_ROUTE : dossierStepRoute(step)) as never);
    },
    [activeCompanyId, queryClient, router],
  );
}

/**
 * Piano 018 — il tocco su «Una cosa da rifare / da caricare» (push o riga dell'elenco) con le sole richieste della
 * segreteria (`scope: "requests"`): dritto al passo di quella richiesta, a sé sopra la Home; mai `/iscrizione`.
 * Richiesta già soddisfatta o ritirata = la Home. Restituisce `false` se il fascicolo in cache non è di sole
 * richieste: chi chiama fa come sempre.
 */
export function useOpenDossierRequest() {
  const { activeCompanyId } = useSession();
  const queryClient = useQueryClient();
  const router = useRouter();
  return useCallback(
    (data: Pick<DossierRedoData, 'target' | 'item' | 'field'> | null | undefined) => {
      const cached = queryClient.getQueryData<StudentDossierPayload>(queryKeys.studentDossier(activeCompanyId));
      if (!isRequestsScope(cached)) return false;
      const step = requestStepFor(cached, data, stepOfItem);
      if (step) router.push(dossierStepRoute(step) as never);
      else router.navigate('/(tabs)/home');
      return true;
    },
    [activeCompanyId, queryClient, router],
  );
}

/** L'icona 3D del passo da rifare (anteprima 009 fascicolo/02: la foto = polaroid). */
const FIX_STEP_ART: Record<EnrollStepKey, ImageSourcePropType> = {
  tax: VITA_ART.tessera,
  document: VITA_ART.tessera,
  permit: VITA_ART.tessera,
  residence: VITA_ART.edificio,
  photo: require('../../../assets/icons3d-ai/polaroid.png'),
  signature: require('../../../assets/icons3d-ai/penna.png'),
  medical: VITA_ART.certificato,
  guardian: VITA_ART.telefono,
  contract: VITA_ART.contratto,
};
const fixArt = (fix: DossierFix) => (fix.step.startsWith('other:') ? VITA_ART.tessera : FIX_STEP_ART[fix.step as EnrollStepKey]);

/**
 * «Da sistemare» (anteprima 009 fascicolo/02): UNA riga-card al posto della
 * prossima cosa da fare. Icona 3D del passo (niente triangolo d'avviso),
 * titolo = cosa si fa («Rifai la foto»), sotto il motivo della segreteria fra
 * virgolette (fino a 2 righe); più cose = i loro nomi. Il tocco apre i passi da
 * rifare, in fila. `bare` resta per la schermata d'attesa (non cambia niente).
 */
export const DossierFixCard = memo(function DossierFixCard({
  fixes,
  onFix,
}: {
  fixes: DossierFix[];
  onFix: () => void;
  bare?: boolean;
}) {
  const one = fixes.length === 1 ? fixes[0] : null;
  return (
    <RowCard
      icon={fixArt(fixes[0])}
      title={fixCta(fixes)}
      subtitle={one ? `«${fixSentence(one)}»` : fixes.map((f) => f.what).join(' · ')}
      // Card con icona 3D: al massimo titolo + UNA riga (Tiziano 17/12/2026); il motivo intero si legge aprendo.
      subtitleLines={1}
      onPress={onFix}
      trailing={<CardChevron />}
      testID="home-dossier-fix"
    />
  );
});

export function DossierHomeEntry({
  dossier,
  bare = false,
}: {
  dossier: { items: StudentDossierItem[]; extraDocuments?: StudentDossierExtraDocument[] };
  /** La schermata dice già «Una cosa da sistemare» nel titolo: la card non lo ripete. */
  bare?: boolean;
}) {
  const continueDossier = useContinueDossier();
  const fix = useFixDossier();
  const fixes = useMemo(
    () => dossierFixes(dossier.items, extraRedos(dossier.extraDocuments)),
    [dossier.items, dossier.extraDocuments],
  );
  const progress = studentProgress(dossier.items);
  return fixes.length > 0 ? (
    <DossierFixCard fixes={fixes} onFix={fix} bare={bare} />
  ) : (
    <DossierHomeCard
      done={progress.done}
      total={progress.total}
      onContinue={continueDossier}
      waiting={
        dossier.items.some((i) => i.state === 'todo')
          ? null
          : dossier.items.some((i) => i.key === 'guardian' && i.state === 'waiting')
            ? 'aspetta il genitore'
            : 'in verifica'
      }
    />
  );
}

/**
 * Le push del fascicolo (REG-865). «Una cosa da rifare» (`fascicolo_redo`): il
 * fascicolo si rilegge subito, così compare «Da sistemare» (in attesa di
 * conferma o in home), e il tocco sulla notifica apre direttamente i passi da
 * rifare. «Fascicolo approvato» (`fascicolo_approved`) e il cambio di fase: si
 * rilegge il cancello. Senza interfaccia: sta accanto alle schermate, nel
 * layout principale.
 */
export function DossierRedoPush() {
  const queryClient = useQueryClient();
  const { user, autoscuolaRole, activeCompanyId, status } = useSession();
  const student = status === 'ready' && isStudent(autoscuolaRole);
  const userId = user?.id;
  const router = useRouter();
  // Letti dentro l'ascolto senza riabbonarsi a ogni cambio di rotta.
  const segmentsNow = useSegments();
  const segmentsRef = useRef(segmentsNow);
  segmentsRef.current = segmentsNow;
  const openRequest = useOpenDossierRequest();
  const openRequestRef = useRef(openRequest);
  openRequestRef.current = openRequest;
  useEffect(() => {
    if (!student || !userId) return;
    return subscribePushIntent((intent, data, tapped) => {
      const segments = segmentsRef.current as unknown as string[];
      // Piano 018: «Completa il tuo fascicolo» (la segreteria ha attivato il fascicolo, tutto o solo alcune voci).
      // Si rilegge il fascicolo, come per il via; il tocco porta alla Home, dove c'è già la card.
      if (intent === 'fascicolo_activated') {
        void queryClient.invalidateQueries({ queryKey: queryKeys.studentDossier(activeCompanyId) });
        notificationEvents.requestRefresh();
        if (tapped && segments[0] === '(tabs)') router.navigate('/(tabs)/home');
        return;
      }
      // «Fascicolo approvato» (o il cambio di fase che lo approva): il cancello si rilegge e si entra nella home.
      // REG-981: anche a fascicolo incompleto (`incomplete: true`): la home dice cosa manca. «Accesso sospeso»
      // (`fascicolo_revoked`): il cancello si rilegge e l'AuthGate porta alla schermata di blocco. In entrambi i
      // casi il tocco non apre altro: ci pensa il cancello (home o blocco).
      if (intent === 'fascicolo_approved' || intent === 'fascicolo_revoked' || intent === 'student_phase_change') {
        void queryClient.invalidateQueries({ queryKey: queryKeys.studentDossier(activeCompanyId) });
        // L'elenco notifiche si rilegge dal server: la riga arriva da lì.
        if (intent !== 'student_phase_change') notificationEvents.requestRefresh();
        // Già dentro l'app (es. su un'altra tab): il via porta alla home.
        if (tapped && intent === 'fascicolo_approved' && segments[0] === '(tabs)') router.navigate('/(tabs)/home');
        return;
      }
      if (intent !== 'fascicolo_redo') return;
      const reread = queryClient.invalidateQueries({ queryKey: queryKeys.studentDossier(activeCompanyId) });
      notificationEvents.requestRefresh();
      if (!tapped) return;
      // Il percorso si apre solo se il fascicolo appena riletto ha davvero voci da rifare (26/12/2026): spento per
      // l'app (già iscritto «da non disturbare») o già rifatto = si resta dove si è, niente skeleton che si richiude.
      void reread.then(() => {
        // Piano 018: con le sole richieste dritti al passo di quella richiesta (o alla Home se non c'è più).
        if (openRequestRef.current(data as DossierRedoData | undefined)) return;
        const fresh = queryClient.getQueryData<StudentDossierPayload>(queryKeys.studentDossier(activeCompanyId));
        if (hasDossierFixes(fresh)) void enrollmentStore.start({ userId, offset: 0, fix: true });
      });
    });
  }, [activeCompanyId, queryClient, router, student, userId]);
  // REG-981 «Blocca app»: il server rifiuta un'azione nuova (prenotazione…) perché l'app è bloccata. Si rilegge
  // il fascicolo: arriva `access.status: 'revoked'` e l'AuthGate porta alla schermata di blocco. La schermata che
  // ha fatto la richiesta riceve comunque l'errore (il suo messaggio resta quello del server).
  useEffect(() => {
    if (!student) return;
    return onAppBlocked(() => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.studentDossier(activeCompanyId) });
    });
  }, [activeCompanyId, queryClient, student]);
  return null;
}

// ── REG-981: il fascicolo dopo il via, in home ───────────────────────────────

/** Il passo da aprire dritto dalla home: pagina intera (foto, scanner e firma non stanno in un foglio). */
const STEP_ROUTE: Record<string, string> = {
  tax: '/(tabs)/home/fascicolo-tessera',
  document: '/(tabs)/home/fascicolo-documento',
  permit: '/(tabs)/home/fascicolo-permesso',
  residence: '/(tabs)/home/fascicolo-residenza',
  photo: '/(tabs)/home/fascicolo-foto',
  // Il passo della firma col motivo della segreteria, non il pad orizzontale di Profilo › Firma (26/12/2026).
  signature: '/(tabs)/home/fascicolo-firma-passo',
  medical: '/(tabs)/home/fascicolo-certificato',
  guardian: '/(tabs)/home/fascicolo-genitore',
  contract: '/(tabs)/home/fascicolo-contratto',
};
/** Un documento in più (`other:<chiave>`) ha il suo passo, con la chiave nella rotta (26/12/2026). */
export const dossierStepRoute = (step: string) =>
  STEP_ROUTE[step] ??
  (isExtraStep(step) ? `/(tabs)/home/fascicolo-altro?requisito=${encodeURIComponent(step)}` : '/(tabs)/home/fascicolo');
export const dossierStepArt = (step: string) => FIX_STEP_ART[step as EnrollStepKey] ?? VITA_ART.tessera;
/**
 * Come si presenta la card «Rifai la foto» e, piano 018 (tavola approvata da Tiziano il 26/12/2026), quelle delle
 * richieste della segreteria, uguale nella protagonista e nella card piccola:
 * - rifare: freccia indietro, icona 3D del passo, motivo fra virgolette;
 * - caricare: nuvola col caricamento, icona 3D del passo, nota fra virgolette;
 * - riepilogo di più richieste: il timbro di «Ti mancano X» e i nomi delle voci, senza virgolette;
 * - «Inviato» dopo l'ultima: la spunta, l'icona del passo appena fatto, la riga senza virgolette.
 */
export function redoCardLook(card: DossierRedoCard): {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  art: ImageSourcePropType;
  sub: string;
} {
  switch (card.ask) {
    case 'missing':
      return { icon: 'cloud-upload-outline', art: dossierStepArt(card.step), sub: `«${card.reason}»` };
    case 'many':
      return { icon: 'documents-outline', art: VITA_ART.iscrizione, sub: card.reason };
    case 'sent':
      return { icon: 'checkmark-circle-outline', art: dossierStepArt(card.step), sub: card.reason };
    default:
      return { icon: 'arrow-undo-outline', art: dossierStepArt(card.step), sub: `«${card.reason}»` };
  }
}

/** L'icona a linea della voce nelle righe del fascicolo (anteprime REG-981: certificato, casa, macchina foto). */
export const dossierStepIcon = (step: string): LineIconName =>
  step === 'medical' ? 'medical' : step === 'residence' ? 'home' : step === 'photo' || step === 'signature' ? 'camera' : 'document';
/** «Ti mancano 2 cose» / «Ti manca 1 cosa». */
export const missingTitle = (n: number) => (n === 1 ? 'Ti manca 1 cosa' : `Ti mancano ${n} cose`);

/**
 * La card piccola del fascicolo sotto la protagonista (al massimo UNA) e, sotto, le altre voci in righe.
 * «Rifai la foto» = l'icona del passo + il motivo della segreteria fra virgolette; «Ti mancano 2 cose» =
 * il timbro del fascicolo + i nomi. Il tocco apre dritto la voce.
 */
export function DossierHomeBlock({
  state,
  slot,
  onOpen,
}: {
  state: DossierHomeState;
  slot: DossierSlot;
  onOpen: (step: string) => void;
}) {
  const redo = state.redo;
  return (
    <View>
      {slot.card === 'redo' && redo ? (
        <RowCard
          icon={redoCardLook(redo).art}
          title={redo.title}
          subtitle={redoCardLook(redo).sub}
          subtitleLines={1}
          onPress={redo.ask === 'sent' ? undefined : () => onOpen(redo.step)}
          trailing={redo.ask === 'sent' ? undefined : <CardChevron />}
          testID="home-dossier-redo"
        />
      ) : slot.card === 'missing' && state.missing.length ? (
        <RowCard
          icon={VITA_ART.iscrizione}
          title={missingTitle(state.missing.length)}
          subtitle={state.missing.map((m) => m.label).join(' · ')}
          subtitleLines={1}
          onPress={() => onOpen(state.missing[0].step)}
          trailing={<CardChevron />}
          testID="home-dossier-missing"
        />
      ) : null}
      {slot.rows.length ? (
        <View style={{ marginTop: 8 }}>
          <DossierList>
            {slot.rows.map((m) => (
              <DossierRow key={m.key}icon="document" title={m.label} value="Da fare" strong onPress={() => onOpen(m.step)} />
            ))}
          </DossierList>
        </View>
      ) : null}
    </View>
  );
}
