import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { ClayButton, Icon3D } from '../../components/clay';
import { StudentAvailabilityPicker } from '../../components/studentAvailability/StudentAvailabilityPicker';
import { useSession } from '../../context/SessionContext';
import { regloApi } from '../../services/regloApi';
import { VITA_ART } from '../../theme/vitaArt';
import { preciseList } from '../../utils/studentGrid';
import { DEFAULT_BANDS, DEFAULT_RULES, hasAnyRange } from '../../utils/studentAvailability';
import { FirstAccessStepScreen, fadeIn } from '../firstAccess/FirstAccessStepScreen';
import { OnboardingExit } from './OnboardingExit';
import { errorText, useOnboarding } from './OnboardingContext';

/**
 * REG-802 · Quando puoi fare guida? Fasce per giorno (mattina, pomeriggio,
 * sera). Non sono vincoli: servono a mandargli i posti liberi adatti.
 *
 * - In fase guide è bloccante: si esce solo salvando (o con «Esci» se è
 *   l'unico passo).
 * - Prima della fase guide è rimandabile: «Configura in seguito» (e la X, se è
 *   l'unico passo) lo rinvia di qualche giorno lato server.
 *
 * Dal REG-819 la scelta è la settimana a riquadri (`StudentAvailabilityPicker`),
 * la stessa di registrazione e Profilo.
 *
 * Le disponibilità già salvate (le righe vecchie arrivano già tradotte in
 * fasce) e le fasce possibili le legge il provider all'apertura dell'onboarding.
 */
export function OnboardingAvailabilityStep() {
  const { setOnboarding } = useSession();
  const {
    steps,
    hasConfirm,
    draft,
    update,
    next,
    positionOf,
    isFirst,
    stepOf,
    submitting,
    submitError,
    availabilityLoaded,
  } = useOnboarding();
  const required = stepOf('availability')?.required ?? true;
  const only = steps.length === 1;
  const first = isFirst('availability');
  const loaded = availabilityLoaded;
  const [snoozing, setSnoozing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const days = draft.days ?? {};
  const bands = draft.bands ?? DEFAULT_BANDS;

  const snooze = async () => {
    if (snoozing) return;
    setError(null);
    setSnoozing(true);
    try {
      await regloApi.snoozeMyAvailability();
      if (only) {
        setOnboarding(null);
      } else {
        await next('availability', { days: null });
      }
    } catch (err) {
      setError(errorText(err, 'Non siamo riusciti a rimandare. Riprova.'));
    } finally {
      setSnoozing(false);
    }
  };

  const savesHere = !hasConfirm && steps[steps.length - 1]?.key === 'availability';
  const shownError = error ?? (savesHere ? submitError : null);

  return (
    <FirstAccessStepScreen
      progress={positionOf('availability')}
      leading={first ? 'none' : 'back'}
      onClose={!required && only ? snooze : undefined}
      hero={<Icon3D source={VITA_ART.orologio} size={64} />}
      title="Quando puoi fare guida?"
      subtitle={
        required
          ? 'Ti serve per prenotare le prime guide: scegli almeno un momento.'
          : 'Tocca i momenti in cui di solito sei libero.'
      }
      cta="Continua"
      ctaDisabled={!loaded || snoozing || !hasAnyRange(days)}
      revealKey={preciseList(days, bands).length || undefined}
      loading={submitting}
      onCta={() => {
        setError(null);
        next('availability', { days }).catch(() => undefined);
      }}
      error={shownError}
      below={
        !required ? (
          <ClayButton
            title="Configura in seguito"
            variant="secondary"
            onPress={snooze}
            loading={snoozing}
            disabled={submitting}
            testID="onboarding-availability-later"
          />
        ) : first ? (
          <OnboardingExit />
        ) : undefined
      }
    >
      {loaded ? (
        <Animated.View entering={fadeIn}>
          <StudentAvailabilityPicker
            days={days}
            bands={bands}
            rules={draft.rules ?? DEFAULT_RULES}
            onChange={(nextDays) => update({ days: nextDays })}
            sheetHref="/onboarding/student-day"
            testPrefix="onboarding-availability"
          />
        </Animated.View>
      ) : (
        <View style={s.placeholder} />
      )}
    </FirstAccessStepScreen>
  );
}

const s = StyleSheet.create({
  // Più o meno l'altezza dell'editor, così il caricamento non fa saltare la CTA.
  placeholder: { height: 400 },
});
