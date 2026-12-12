import React, { useSyncExternalStore } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';

import { Button, Cascade, CascadeItem, FormSheet, ListRow, ListSection } from '../components/v2';
import { paymentHistoryStore } from '../stores/paymentHistoryStore';
import { V2_TYPE, ab } from '../theme/v2';
import { PAYMENT_EVENT_LABEL, formatPaymentEventWhen } from '../utils/paymentHistory';

/**
 * Foglio «Pagamento» della guida (v2, 12/12/2026): in alto lo stato (nero se
 * è da fare), poi lo storico di chi ha segnato pagata o da pagare e quando,
 * dal più recente. Il comando sta nel piede: «Segna come pagata» nera,
 * «Segna da pagare» secondaria (REG-828). Non scrive: mette in attesa nel
 * foglio «Guida» (REG-830).
 */
export function PaymentHistorySheet() {
  const router = useRouter();
  const data = useSyncExternalStore(paymentHistoryStore.subscribe, paymentHistoryStore.get);
  const action = data?.action ?? null;
  return (
    <Cascade pending={!data}>
      <FormSheet
        testID="payment-history-sheet"
        cta={
          action ? (
            <Button
              label={action.label}
              variant={action.primary ? 'primary' : 'secondary'}
              onPress={() => {
                action.onPress();
                router.back();
              }}
              testID="payment-sheet-action"
            />
          ) : undefined
        }
      >
        <CascadeItem index={0}>
          <Text style={s.title} accessibilityRole="header">Pagamento</Text>
        </CascadeItem>
        {data?.status ? (
          <CascadeItem index={1} style={s.list}>
            <ListSection flush first detail>
              <ListRow icon="wallet" label={data.status} subtitle={data.statusSub ?? undefined} testID="payment-sheet-state" />
            </ListSection>
          </CascadeItem>
        ) : null}
        {data && data.events.length ? (
          <CascadeItem index={2} style={data.status ? s.section : s.list}>
            {data.status ? <Text style={s.sectionTitle}>Storico</Text> : null}
            <ListSection flush first detail>
              {data.events.map((event) => {
                const when = formatPaymentEventWhen(event.at);
                return (
                  <ListRow
                    key={event.id}
                    label={PAYMENT_EVENT_LABEL[event.kind]}
                    subtitle={[`${when.day} · ${when.time}`, event.actorName].filter(Boolean).join(' · ')}
                  />
                );
              })}
            </ListSection>
          </CascadeItem>
        ) : null}
      </FormSheet>
    </Cascade>
  );
}

const s = StyleSheet.create({
  title: { ...V2_TYPE.title },
  list: { marginTop: ab(16) },
  section: { marginTop: ab(24) },
  sectionTitle: { ...V2_TYPE.sectionTitle, marginBottom: ab(4) },
});
