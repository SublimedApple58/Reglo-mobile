import React, { useSyncExternalStore } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Cascade, CascadeItem, FormSheet, ListRow, ListSection } from '../components/v2';
import { paymentHistoryStore } from '../stores/paymentHistoryStore';
import { V2_TYPE, ab } from '../theme/v2';
import { PAYMENT_EVENT_LABEL, formatPaymentEventWhen } from '../utils/paymentHistory';

/**
 * Foglio «Pagamento» (v2, 12/12/2026): chi ha segnato la guida pagata o da
 * pagare, e quando, dal più recente. Righe di dettaglio senza fili.
 */
export function PaymentHistorySheet() {
  const data = useSyncExternalStore(paymentHistoryStore.subscribe, paymentHistoryStore.get);
  return (
    <Cascade pending={!data}>
      <FormSheet testID="payment-history-sheet">
        <CascadeItem index={0}>
          <Text style={s.title} accessibilityRole="header">Pagamento</Text>
        </CascadeItem>
        {data ? (
          <CascadeItem index={1} style={s.list}>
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
});
