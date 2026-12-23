import React from 'react';
import { Alert, Linking } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Cascade, CascadeItem, ListRow, ListSection, PushPage, SkListSection } from '../../components/v2';
import { useSession } from '../../context/SessionContext';
import { queryKeys } from '../../hooks/queries/queryKeys';
import { regloApi } from '../../services/regloApi';
import { WEB_BASE_URL } from '../../services/apiClient';
import type { CompanyPlanInfo } from '../../types/regloApi';

const euro = (cents: number) =>
  (cents / 100).toLocaleString('it-IT', { style: 'currency', currency: 'EUR', minimumFractionDigits: cents % 100 ? 2 : 0 });
const longDate = (iso: string) => new Date(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });

/**
 * «Abbonamento» del titolare (piano titolare/001 fase 7) — Area personale › Abbonamento del web in SOLA LETTURA:
 * rinnovo, periodo, posti istruttore, Segretaria, totale e licenze formazione comprate. Pagamenti e fatture restano
 * sul web: l'ultima riga apre la pagina nel browser. Righe senza tocco (niente da cambiare qui).
 */
export function SubscriptionScreen() {
  const { activeCompanyId } = useSession();
  const q = useQuery<CompanyPlanInfo>({
    queryKey: queryKeys.companyPlan(activeCompanyId),
    queryFn: () => regloApi.getCompanyPlan(),
    enabled: !!activeCompanyId,
    staleTime: 10 * 60 * 1000,
  });
  const plan = q.data?.plan ?? null;
  const per = plan?.billingPeriod === 'monthly' ? 'mese' : 'anno';
  const purchases = q.data?.licensePurchases ?? [];

  return (
    <PushPage title="Abbonamento" testID="owner-subscription">
      <Cascade still={!!q.data} pending={q.isLoading}>
        <CascadeItem index={0} bones={<SkListSection first rows={[1, 1, 1, 1, 1]} />}>
          <ListSection title="Piano" first>
            {plan ? (
              <>
                <ListRow icon="calendar" label="Rinnovo" value={plan.renewsAt ? longDate(plan.renewsAt) : 'Non indicato'} valueEmpty={!plan.renewsAt} />
                <ListRow icon="clock" label="Fatturazione" value={plan.billingPeriod === 'monthly' ? 'Mensile' : 'Annuale'} />
                <ListRow
                  icon="people"
                  label="Posti istruttore"
                  value={`${plan.instructorSeats} × ${euro(plan.instructorSeatPriceCents)}`}
                />
                <ListRow icon="phone" label="Segretaria" value={plan.voiceEnabled ? euro(plan.voicePriceCents) : 'Non inclusa'} valueEmpty={!plan.voiceEnabled} />
                <ListRow icon="card" label="Totale" value={`${euro(plan.totalCents)} / ${per}`} />
              </>
            ) : (
              <ListRow label="Nessun piano assegnato" />
            )}
          </ListSection>
        </CascadeItem>
        {purchases.length ? (
          <CascadeItem index={1} bones={<SkListSection rows={[2]} />}>
            <ListSection title="Licenze formazione">
              {purchases.map((p) => (
                <ListRow
                  key={p.id}
                  label={`${p.seats} ${p.seats === 1 ? 'licenza' : 'licenze'}`}
                  subtitle={longDate(p.purchasedAt)}
                  value={euro(p.totalCents)}
                />
              ))}
            </ListSection>
          </CascadeItem>
        ) : null}
        <CascadeItem index={2} bones={<SkListSection rows={[1]} />}>
          <ListSection title="Pagamenti">
            <ListRow
              icon="document"
              label="Pagamenti e fatture"
              value="Sul web"
              onPress={() =>
                // Impostazioni › Abbonamento del web (l'Area personale reindirizza lì ma sul «profilo»).
                void Linking.openURL(`${WEB_BASE_URL}/it/user/autoscuole?tab=settings&pane=abbonamento`).catch(() =>
                  Alert.alert('Non si apre', 'Apri app.reglo.it dal browser: Impostazioni › Abbonamento.'),
                )
              }
              testID="subscription-web"
            />
          </ListSection>
        </CascadeItem>
      </Cascade>
    </PushPage>
  );
}
