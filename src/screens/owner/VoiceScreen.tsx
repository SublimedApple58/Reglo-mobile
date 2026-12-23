import React, { useCallback, useState } from 'react';
import { ActionSheetIOS, Alert, Linking, Platform, RefreshControl } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Cascade, CascadeItem, ListRow, ListSection, PushPage, SkListSection } from '../../components/v2';
import { useSession } from '../../context/SessionContext';
import { queryKeys } from '../../hooks/queries/queryKeys';
import { useVoiceOverview } from '../../hooks/queries/useOwnerStudents';
import { regloApi } from '../../services/regloApi';
import { WEB_BASE_URL } from '../../services/apiClient';
import type { VoiceCallbackTask, VoiceCallsPage } from '../../types/regloApi';
import { V2 } from '../../theme/v2';

const when = (iso: string) => {
  const d = new Date(iso);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  const time = d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  return sameDay ? `Oggi, ${time}` : `${d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })}, ${time}`;
};

/**
 * «Segretaria» del titolare (piano titolare/001 fase 7) — la pagina Segretaria del web ridotta a ciò che serve in
 * giro: se la linea risponde, chi richiamare (tocco → «Chiama» col telefono) e le ultime chiamate con il riassunto.
 * Le impostazioni (orari, saluto, trasferimento, prenotazioni al telefono) hanno controlli a catena sulla linea e
 * restano sul web: l'ultima riga lo apre. Tutto in sola lettura.
 */
export function VoiceScreen() {
  const { activeCompanyId } = useSession();
  const overview = useVoiceOverview();
  const calls = useQuery<VoiceCallsPage>({
    queryKey: queryKeys.voiceCalls(activeCompanyId),
    queryFn: () => regloApi.getVoiceCalls(10),
    enabled: !!activeCompanyId,
    staleTime: 60 * 1000,
  });
  const [pulling, setPulling] = useState(false);
  const onPull = () => {
    setPulling(true);
    void Promise.all([overview.refetch(), calls.refetch()]).finally(() => setPulling(false));
  };

  const callBack = useCallback((t: VoiceCallbackTask) => {
    const phone = t.student?.phone || t.phoneNumber;
    const name = t.student?.name || phone;
    const dial = () => void Linking.openURL(`tel:${phone.replace(/\s+/g, '')}`);
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { title: name, message: t.reason ?? undefined, options: [`Chiama ${phone}`, 'Annulla'], cancelButtonIndex: 1 },
        (i) => (i === 0 ? dial() : undefined),
      );
    } else {
      Alert.alert(name, t.reason ?? undefined, [{ text: `Chiama ${phone}`, onPress: dial }, { text: 'Annulla', style: 'cancel' }]);
    }
  }, []);

  const o = overview.data;
  const tasks = o?.tasks ?? [];
  const items = calls.data?.items ?? [];

  return (
    <PushPage
      title="Segretaria"
      testID="owner-voice"
      scrollProps={{ refreshControl: <RefreshControl refreshing={pulling} onRefresh={onPull} tintColor={V2.ink3} /> }}
    >
      <Cascade still={!!o && !!calls.data} pending={overview.isLoading || calls.isLoading}>
        <CascadeItem index={0} bones={<SkListSection first rows={[1]} />}>
          <ListSection title="Linea" first>
            <ListRow
              icon="phone"
              label="Risponde alle chiamate"
              value={o ? (o.lineOn ? 'Sì' : 'No') : null}
              valueEmpty={!o?.lineOn}
            />
          </ListSection>
        </CascadeItem>
        <CascadeItem index={1} bones={<SkListSection rows={[2, 2]} />}>
          <ListSection title="Da richiamare">
            {tasks.length ? (
              tasks.map((t) => (
                <ListRow
                  key={t.id}
                  icon="phone"
                  label={t.student?.name || t.phoneNumber}
                  subtitle={t.reason || when(t.createdAt)}
                  onPress={() => callBack(t)}
                  testID={`voice-task-${t.id}`}
                />
              ))
            ) : (
              <ListRow label="Nessuno da richiamare" noChevron />
            )}
          </ListSection>
        </CascadeItem>
        <CascadeItem index={2} bones={<SkListSection rows={[2, 2, 2]} />}>
          <ListSection title="Ultime chiamate">
            {items.length ? (
              items.map((c) => (
                <ListRow
                  key={c.id}
                  label={c.student?.name || c.fromNumber || 'Numero nascosto'}
                  subtitle={c.summary || when(c.startedAt)}
                  subtitleLines={2}
                  value={c.summary ? when(c.startedAt) : null}
                />
              ))
            ) : (
              <ListRow label="Ancora nessuna chiamata" noChevron />
            )}
          </ListSection>
        </CascadeItem>
        <CascadeItem index={3} bones={<SkListSection rows={[1]} />}>
          <ListSection title="Impostazioni">
            <ListRow
              icon="sliders"
              label="Orari, saluto e trasferimento"
              value="Sul web"
              onPress={() => void Linking.openURL(`${WEB_BASE_URL}/it/user/autoscuole/voice`)}
              testID="voice-web"
            />
          </ListSection>
        </CascadeItem>
      </Cascade>
    </PushPage>
  );
}
