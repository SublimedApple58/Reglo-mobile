import 'react-native-gesture-handler';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import React, { useEffect, useRef, useState } from 'react';
import { AppState, InteractionManager, Platform } from 'react-native';
import { Slot, useRouter, useSegments } from 'expo-router';
import { DossierRedoPush } from '../src/components/fascicolo/DossierHomeEntry';
import { useEnrollment } from '../src/fascicolo/enrollmentStore';
import { useMyDossier } from '../src/hooks/queries/useMyDossier';
import { loadFlowDraft } from '../src/flow/draft';
import { SIGNUP_DRAFT_KEY, type StoredSignup } from '../src/screens/signup/SignupContext';
import { StyleSheet } from 'react-native';
import { QueryClient, defaultShouldDehydrateQuery, focusManager, onlineManager } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import * as FileSystem from 'expo-file-system/legacy';
import NetInfo from '@react-native-community/netinfo';
import { SessionProvider, useSession } from '../src/context/SessionContext';
import { LoadingScreen } from '../src/screens/LoadingScreen';
import { hideSplash } from '../src/utils/splash';
import { ForceUpdateScreen } from '../src/screens/ForceUpdateScreen';
import { MaintenanceScreen } from '../src/screens/MaintenanceScreen';
import { currentAppVersion, isBelowVersion, isLegacyBlocked } from '../src/config/forceUpdate';
import { regloApi } from '../src/services/regloApi';
import { peekLaunchPushIntent } from '../src/services/pushNotifications';
import {
  INSTRUCTOR_LINK_ROUTE,
  subscribePendingInstructorLink,
  takePendingInstructorLinkCode,
} from '../src/utils/pendingInstructorLink';
import { subscribePendingAulaLink, takePendingAulaLink } from '../src/aula/pendingAulaLink';
import { colors } from '../src/theme';
// Font del design system v2 (Figtree): si carica all'avvio, senza bloccare.
import '../src/theme/fonts';
import { RoadController } from '../src/road/RoadController';
import { BookingSuccessHost } from '../src/components/BookingSuccessOverlay';
import { NoticeHost } from '../src/feedback/notice';
import { RegloMenuHost } from '../src/components/v2/RegloMenu';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { useAutoscuolaSettings } from '../src/hooks/queries/useAutoscuolaSettings';
import { homeRouteFor, isInstructor, isStudent as isStudentRole } from '../src/utils/roles';
import { studentsFilterStore } from '../src/stores/studentsFilterStore';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 2 * 60 * 1000, // 2 minutes (default; per-query overrides in hooks)
      gcTime: 24 * 60 * 60 * 1000, // 24 hours — must be >= persister maxAge
      retry: 1,
    },
  },
});

// File-based persister using expo-file-system (available in current prod build)
const CACHE_FILE = `${FileSystem.documentDirectory}reglo-query-cache.json`;
let persistThrottleTimer: ReturnType<typeof setTimeout> | null = null;

const fileSystemPersister = {
  persistClient: (client: unknown) => {
    if (persistThrottleTimer) clearTimeout(persistThrottleTimer);
    // Serializzare la cache (~400 KB) costa sul thread JS: si scrive a
    // interazioni finite, mai durante una transizione o un'animazione
    // (REG-639 fluidità).
    persistThrottleTimer = setTimeout(() => {
      InteractionManager.runAfterInteractions(async () => {
        try {
          await FileSystem.writeAsStringAsync(CACHE_FILE, JSON.stringify(client));
        } catch {}
      });
    }, 2000);
  },
  restoreClient: async () => {
    try {
      const data = await FileSystem.readAsStringAsync(CACHE_FILE);
      return JSON.parse(data);
    } catch {
      return undefined;
    }
  },
  removeClient: async () => {
    try { await FileSystem.deleteAsync(CACHE_FILE, { idempotent: true }); } catch {}
  },
};

// Wire up RN AppState to TanStack Query focusManager
focusManager.setEventListener((handleFocus) => {
  const subscription = AppState.addEventListener('change', (state) => {
    if (Platform.OS !== 'web') {
      handleFocus(state === 'active');
    }
  });
  return () => subscription.remove();
});

// Pause queries when offline instead of throwing errors
onlineManager.setEventListener((setOnline) => {
  return NetInfo.addEventListener((state) => {
    setOnline(!!state.isConnected);
  });
});

/** Flusso unico: il rientro nella registrazione lasciata a metà si controlla una volta sola, all'apertura dell'app. */
let signupResumeChecked = false;

const AuthGate = () => {
  const { status, autoscuolaRole, signOut, refreshMe, maintenance, onboarding, user } = useSession();
  // Flusso unico (10/12): allievo con l'iscrizione in corso (modulo Gestionale)
  // → resta nel secondo tempo della registrazione finché non finisce o sceglie
  // «Continua dopo». Il segno vale solo per l'utente che l'ha acceso.
  const enrollment = useEnrollment();
  const student = isStudentRole(autoscuolaRole);
  // REG-865, il cancello: finché la segreteria non approva il fascicolo
  // (`gate: pending_review`) l'allievo resta in `app/iscrizione`, su «In attesa
  // di conferma», e non entra nella home. Vale solo per chi si registra
  // dall'app col modulo Gestionale acceso: per tutti gli altri il fascicolo
  // dice `approved` (o non ha il campo, o è spento) e non cambia niente.
  const dossierQuery = useMyDossier();
  const gated = student && dossierQuery.data?.enabled === true && dossierQuery.data.gate === 'pending_review';
  const marked = student && enrollment.marker !== null && enrollment.marker.userId === user?.id;
  const enrolling = marked || gated;
  // REG-802: allievo con step da completare (primo accesso normale, cellulare, disponibilità).
  const needsOnboarding = Boolean(onboarding?.steps.length);
  const segments = useSegments();
  const router = useRouter();
  const roleRetryRef = useRef(false);

  useEffect(() => {
    if (status === 'loading') return;
    const [root, leaf] = segments as unknown as string[];
    // Design system v2 (plans/design-system/001): le schermate dimostrative in
    // `app/dev` si aprono con un link anche senza sessione, SOLO in sviluppo.
    if (__DEV__ && root === 'dev') return;
    const inAuth = root === '(auth)';
    const inTabs = root === '(tabs)';
    // REG-638: la modalità Road vive fuori dalle tab (`app/road`), a tutto schermo.
    const inRoad = root === 'road';

    if (status === 'unauthenticated') {
      // Cancel all in-flight queries and clear cache to prevent
      // stale API calls with invalidated token (crashes on instructor logout)
      queryClient.cancelQueries();
      queryClient.clear();
      // Il filtro per fase di «Allievi» riparte da «In guida» col prossimo account.
      studentsFilterStore.reset();
      const allowedAuthLeaves = new Set([
        'login',
        'login-sheet',
        'signup',
        'password-reset',
        'password-reset-sheet',
        'first-access',
        // Foglio «Prefisso» del campo telefono (PhoneField).
        'country-picker',
        // Foglio di un giorno delle disponibilità (registrazione, REG-819).
        'student-day',
      ]);
      if (!inAuth || !allowedAuthLeaves.has(leaf ?? '')) {
        router.replace('/(auth)/login');
      }
      return;
    }

    if (status === 'company_select') {
      if (!inAuth || leaf !== 'company-select') {
        router.replace('/(auth)/company-select');
      }
      return;
    }

    if (!autoscuolaRole) {
      // Role is null — could be a transient data issue. Retry refreshMe once
      // before giving up and forcing logout.
      if (roleRetryRef.current) {
        // Already retried — force logout
        roleRetryRef.current = false;
        signOut()
          .catch(() => undefined)
          .finally(() => {
            router.replace('/(auth)/login');
          });
        return;
      }
      roleRetryRef.current = true;
      refreshMe().catch(() => undefined);
      return;
    }

    roleRetryRef.current = false;
    // REG-802: finché il server ha degli step per l'allievo si sta
    // nell'onboarding (sostituisce il vecchio PhoneGate nelle tab); quando non
    // ce ne sono più si va alla home.
    const inOnboarding = root === 'onboarding';
    if (needsOnboarding) {
      if (!inOnboarding) router.replace('/onboarding');
      return;
    }
    // Il segno «iscrizione in corso» si legge dal telefono: un attimo, prima di scegliere.
    if (student && !enrollment.ready) return;
    const inEnrollment = root === 'iscrizione';
    if (enrolling) {
      if (!inEnrollment) router.replace('/iscrizione');
      return;
    }
    if (inOnboarding || inEnrollment || (!inTabs && !inRoad)) {
      router.replace(homeRouteFor(autoscuolaRole));
    }
  }, [status, autoscuolaRole, router, segments, signOut, refreshMe, needsOnboarding, student, enrolling, enrollment.ready]);

  // Flusso unico (10/12): registrazione lasciata a metà in un'autoscuola col
  // modulo Gestionale → all'apertura l'app riparte da lì (il percorso si apre
  // con «Rieccoti» sul passo dov'era). Solo al primo avvio, non dopo un'uscita
  // dall'account; a modulo spento resta tutto com'era (REG-961).
  useEffect(() => {
    if (status === 'loading' || signupResumeChecked) return;
    signupResumeChecked = true;
    if (status !== 'unauthenticated') return;
    loadFlowDraft<StoredSignup>(SIGNUP_DRAFT_KEY)
      .then((stored) => {
        if (stored?.data.school?.gestionale !== true) return;
        // Dopo che l'AuthGate ha portato alla schermata d'ingresso.
        setTimeout(() => router.push('/(auth)/signup'), 350);
      })
      .catch(() => undefined);
  }, [status, router]);

  // REG-451: link di associazione istruttore arrivato mentre l'app si apriva
  // (o prima del login) → apri il flusso ora che la sessione è pronta.
  const [linkTick, setLinkTick] = useState(0);
  useEffect(() => subscribePendingInstructorLink(() => setLinkTick((n) => n + 1)), []);
  useEffect(() => {
    if (status !== 'ready' || !autoscuolaRole) return;
    const code = takePendingInstructorLinkCode();
    if (!code) return;
    const t = setTimeout(() => {
      router.push({ pathname: INSTRUCTOR_LINK_ROUTE, params: { code } });
    }, 350);
    return () => clearTimeout(t);
  }, [autoscuolaRole, router, status, linkTick]);

  // Piano 025 fase 6: link dell'Aula (QR letto dalla fotocamera di sistema) arrivato prima che la sessione fosse
  // pronta, o con l'app aperta → la pagina dal vivo fa il join; senza codice, il foglio «Entra in aula».
  const [aulaTick, setAulaTick] = useState(0);
  useEffect(() => subscribePendingAulaLink(() => setAulaTick((n) => n + 1)), []);
  useEffect(() => {
    if (status !== 'ready' || !autoscuolaRole || needsOnboarding || enrolling) return;
    const link = takePendingAulaLink();
    if (!link) return;
    const t = setTimeout(() => {
      router.push(
        link.code
          ? { pathname: '/(tabs)/home/aula', params: { code: link.code } }
          : '/(tabs)/home/aula-entra',
      );
    }, 350);
    return () => clearTimeout(t);
  }, [autoscuolaRole, router, status, needsOnboarding, enrolling, aulaTick]);

  useEffect(() => {
    if (status !== 'ready' || !autoscuolaRole || needsOnboarding || enrolling) return;
    const [root, leaf] = segments as unknown as string[];
    peekLaunchPushIntent()
      .then((intent) => {
        if (!intent) return;
        if (intent !== 'slot_fill_offer' && intent !== 'available_slots') return;
        if (root !== '(tabs)' || leaf !== 'home') {
          router.replace('/(tabs)/home');
        }
      })
      .catch(() => undefined);
  }, [autoscuolaRole, router, segments, status, needsOnboarding, enrolling]);

  // Giro Road (Tiziano 28/10): l'istruttore vede la tab bar già giusta. Al
  // primo avvio senza impostazioni in cache il velo di caricamento resta finché
  // non arrivano (max ~1,5 s), poi sparisce in dissolvenza: la barra si compone
  // sotto con lo stato noto. Con la cache le impostazioni ci sono subito.
  const settings = useAutoscuolaSettings();
  const [veilTimedOut, setVeilTimedOut] = useState(false);
  const waitSettings = status === 'ready' && isInstructor(autoscuolaRole) && settings.data === undefined && !veilTimedOut;
  // Il cancello si conosce dal fascicolo: su un telefono nuovo (niente in
  // cache, nessun segno) il velo resta finché non arriva, così chi è in attesa
  // non vede la home nemmeno per un attimo. Stesso limite di 1,5 s; dalla
  // seconda apertura il fascicolo è in cache e non si aspetta niente.
  // REG-981: senza fascicolo in cache, mentre la lettura riprova (rete lenta, server che inciampa) il velo resta
  // fino a 8 s: un allievo col via tolto non deve vedere la home. Finiti i tentativi senza risposta si entra
  // (telefono nuovo e niente rete: non si sa niente, meglio l'app che un velo infinito).
  const [gateTimedOut, setGateTimedOut] = useState(false);
  const [root0] = segments as unknown as string[];
  const waitGate =
    status === 'ready' &&
    student &&
    !needsOnboarding &&
    ((dossierQuery.data === undefined && !marked && (dossierQuery.isFetching ? !gateTimedOut : !veilTimedOut)) ||
      (enrolling && root0 !== 'iscrizione'));
  useEffect(() => {
    if (status !== 'ready') return;
    const t = setTimeout(() => setVeilTimedOut(true), 1500);
    const g = setTimeout(() => setGateTimedOut(true), 8000);
    return () => {
      clearTimeout(t);
      clearTimeout(g);
    };
  }, [status]);

  const showLoader = status === 'loading' || waitSettings || waitGate;
  // Avvio (16/12/2026): la splash nativa resta sopra finché l'app è pronta; a dati pronti si aspetta che l'app sotto
  // abbia finito di disegnarsi (`requestIdleCallback`, al massimo 600 ms), poi velo e splash vanno via insieme e la
  // splash sfuma sull'app. Il velo (`LoadingScreen`) mostra il logo solo se la splash se n'è già andata.
  const [loaderOn, setLoaderOn] = useState(true);
  useEffect(() => {
    if (showLoader) {
      setLoaderOn(true);
      return;
    }
    // L'app sotto è montata: al primo momento libero (disegnata) via il velo e la splash nativa, che sfuma
    // direttamente sull'app. Niente logo da solo in mezzo (la «rotella» prima dell'Agenda, 16/12/2026).
    const id = requestIdleCallback(
      () => {
        setLoaderOn(false);
        hideSplash();
      },
      { timeout: 600 },
    );
    return () => cancelIdleCallback(id);
  }, [showLoader]);

  return (
    <>
      {status === 'ready' && maintenance ? (
        // REG-773: autoscuola in manutenzione → solo la schermata dedicata.
        // Le schermate dell'app si smontano, così non partono richieste che
        // il backend respingerebbe comunque.
        <Animated.View style={StyleSheet.absoluteFill} entering={FadeIn.duration(240).reduceMotion(ReduceMotion.Never)}>
          <MaintenanceScreen />
        </Animated.View>
      ) : status !== 'loading' ? (
        <>
          <Slot />
          <DossierRedoPush />
          <RoadController />
          <BookingSuccessHost />
          {/* Il menu Reglo (tendine nostre, uguali su iOS e Android): sopra la schermata, sotto l'Avviso. */}
          <RegloMenuHost />
          <NoticeHost />
        </>
      ) : null}
      {loaderOn ? (
        <Animated.View style={StyleSheet.absoluteFill} exiting={FadeOut.duration(200).reduceMotion(ReduceMotion.Never)}>
          <LoadingScreen />
        </Animated.View>
      ) : null}
    </>
  );
};

// Backend-driven force-update gate: on launch, ask the backend for the minimum
// supported version and block (ForceUpdateScreen) if this build is below it.
// Works on iOS + Android, toggled from the backend. Fails OPEN — any error/no
// network → never blocks. Disabled in dev.
function useForceUpdate(): boolean {
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    if (__DEV__) return;
    let cancelled = false;
    (async () => {
      try {
        const cfg = await regloApi.getAppConfig();
        const running = currentAppVersion();
        const min =
          Platform.OS === 'ios'
            ? cfg?.minSupportedVersion?.ios
            : cfg?.minSupportedVersion?.android;
        if (!cancelled && running && min && isBelowVersion(running, min)) {
          setBlocked(true);
        }
      } catch {
        // fail open — never block the app on a config/network error
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return blocked;
}

export default function RootLayout() {
  const forceUpdate = useForceUpdate();
  // Sync legacy block fires before any app screen renders (safe on old binaries);
  // the backend-driven `forceUpdate` handles dynamic raises for 2.0.0+ binaries.
  if (isLegacyBlocked() || forceUpdate) {
    return <ForceUpdateScreen />;
  }
  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister: fileSystemPersister,
        maxAge: 24 * 60 * 60 * 1000,
        // `meta.persist === false` resta solo in memoria (es. tracciati Road).
        dehydrateOptions: { shouldDehydrateQuery: (q) => q.meta?.persist !== false && defaultShouldDehydrateQuery(q) },
      }}
    >
      <SessionProvider>
        <GestureHandlerRootView style={styles.root}>
          <AuthGate />
        </GestureHandlerRootView>
      </SessionProvider>
    </PersistQueryClientProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
});
