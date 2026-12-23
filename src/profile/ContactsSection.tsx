import React from 'react';
import { useRouter } from 'expo-router';
import { ListRow, ListSection } from '../components/v2';
import { useSession } from '../context/SessionContext';
import { useWhatsAppAlerts } from './useWhatsAppAlerts';
import { WhatsAppWaitNote } from './WhatsAppWaitNote';

/**
 * «Contatti» dello staff: nome, cellulare, email e avvisi su WhatsApp. Lo stesso blocco sta nella tab Tu
 * dell'istruttore e in «Il tuo profilo» delle Impostazioni dell'account del titolare.
 */
export function ContactsSection({ title, first }: { title?: string; first?: boolean }) {
  const router = useRouter();
  const { user } = useSession();
  const whatsapp = useWhatsAppAlerts(true);
  const openEdit = (campo: 'nome' | 'cellulare') =>
    router.push({ pathname: '/(tabs)/more/profile-edit', params: { campo } } as never);

  return (
    <ListSection title={title} first={first}>
      <ListRow key="nome" icon="person" label="Nome" value={user?.name?.trim() || null} onPress={() => openEdit('nome')} testID="more-name" />
      <ListRow
        key="cellulare"
        icon="phone"
        label="Cellulare"
        value={user?.phone?.trim() || 'Da aggiungere'}
        valueEmpty={!user?.phone?.trim()}
        onPress={() => openEdit('cellulare')}
        testID="more-phone"
      />
      {user?.email ? <ListRow key="email" icon="mail" label="Email" value={user.email} testID="more-email" /> : null}
      <ListRow
        key="whatsapp"
        icon="chatDots"
        label="Avvisi su WhatsApp"
        subtitle={<WhatsAppWaitNote phase={whatsapp.phase} />}
        toggle={{ value: whatsapp.enabled, busy: whatsapp.busy || whatsapp.phase === 'waiting', onChange: (v) => void whatsapp.change(v) }}
        testID="more-whatsapp"
      />
    </ListSection>
  );
}
