import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated from 'react-native-reanimated';
import { useQueryClient } from '@tanstack/react-query';
import { Button, Cascade, CascadeItem, PushPage, SkStudentAvailability } from '../components/v2';
import { StudentAvailabilityPicker } from '../components/studentAvailability/StudentAvailabilityPicker';
import { ToastNotice, type ToastTone } from '../components/ToastNotice';
import { useSession } from '../context/SessionContext';
import { useMyStudentAvailability } from '../hooks/queries/useMyStudentAvailability';
import { queryKeys } from '../hooks/queries/queryKeys';
import { regloApi } from '../services/regloApi';
import { V2_TYPE, ab } from '../theme/v2';
import type { StudentRangesByDay } from '../types/regloApi';
import { SOFT_SWAP_IN, SOFT_SWAP_OUT } from '../utils/motion';
import { DEFAULT_BANDS, DEFAULT_RULES, hasAnyRange, payloadRanges, sameDays } from '../utils/studentAvailability';

/**
 * REG-802 · Profilo › Disponibilità dell'allievo: dal REG-819 lo stesso editor
 * di registrazione e onboarding (`StudentAvailabilityPicker`: «Sono libero
 * sempre», la settimana a riquadri, gli orari precisi) in una pagina col
 * titolo grande che collassa allo scroll. «Salva» compare solo con
 * modifiche e resta finché il server non risponde (spinner, niente chiusura
 * anticipata come la pagina di prima).
 *
 * v2 (piano 004 fase 2): pagina spinta (`PushPage`) col titolo che scorre via
 * e «Salva» nero nella barra fissa in fondo (un salvataggio, non l'azione
 * chiave: niente lime, §1.1.1), che entra in dissolvenza alla prima modifica.
 */
const EMPTY: StudentRangesByDay = {};

export function StudentAvailabilityScreen() {
  const queryClient = useQueryClient();
  const { activeCompanyId } = useSession();
  const query = useMyStudentAvailability();
  const bands = query.data?.bands ?? DEFAULT_BANDS;
  // Dalla cache già al primo fotogramma (piano 013): niente skeleton che sparisce un fotogramma dopo.
  const [days, setDays] = useState<StudentRangesByDay | null>(() => (query.data ? payloadRanges(query.data) : null));
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: ToastTone } | null>(null);

  // Le scelte nascono dal server una volta sola; poi comanda la pagina.
  const seeded = useRef(!!query.data);
  useEffect(() => {
    if (seeded.current || !query.data) return;
    seeded.current = true;
    setDays(payloadRanges(query.data));
  }, [query.data]);

  const rules = query.data?.rules ?? DEFAULT_RULES;
  const saved = payloadRanges(query.data);
  const dirty = days !== null && !sameDays(days, saved);
  const canSave = dirty && hasAnyRange(days);

  const save = async () => {
    if (!days || saving) return;
    setSaving(true);
    try {
      const data = await regloApi.saveMyAvailability(days);
      queryClient.setQueryData(queryKeys.studentAvailability(activeCompanyId), data);
      setDays(payloadRanges(data));
      setToast({ text: 'Disponibilità salvate', tone: 'success' });
    } catch (err) {
      setToast({ text: err instanceof Error ? err.message : 'Non siamo riusciti a salvare', tone: 'danger' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PushPage
        title="Disponibilità"
        lead="Quando puoi fare guida. Puoi sempre prenotare anche altri orari: queste servono per avvisarti dei posti adatti a te."
        testID="student-availability-screen"
        footer={
          dirty ? (
            <Animated.View entering={SOFT_SWAP_IN} exiting={SOFT_SWAP_OUT}>
              <Button label="Salva" onPress={save} busy={saving} disabled={!canSave} testID="student-availability-save" />
            </Animated.View>
          ) : null
        }
      >
        {/* Skeleton (piano 013): il picker c'è dal primo fotogramma (senza dati, vuoto e nascosto) e gli ossi gli
            stanno sopra con la sua forma finché la pagina non è a fuoco e le disponibilità non ci sono. */}
        <Cascade fast={!!query.data} pending={!days}>
          <CascadeItem index={0} style={s.body} bones={<SkStudentAvailability />}>
            <StudentAvailabilityPicker
              days={days ?? EMPTY}
              bands={bands}
              rules={rules}
              onChange={setDays}
              sheetHref="/(tabs)/settings/student-day"
              testPrefix="student-availability"
            />
            {days && !hasAnyRange(days) ? <Text style={s.note}>Scegli almeno un momento per salvare.</Text> : null}
          </CascadeItem>
        </Cascade>
      </PushPage>
      <ToastNotice message={toast?.text ?? null} tone={toast?.tone} onHide={() => setToast(null)} />
    </>
  );
}

const s = StyleSheet.create({
  body: { marginTop: ab(24) },
  note: { ...V2_TYPE.meta, marginTop: ab(12) },
});
