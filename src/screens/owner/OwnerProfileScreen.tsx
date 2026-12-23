import React from 'react';
import { PushPage } from '../../components/v2';
import { ContactsSection } from '../../profile/ContactsSection';

/**
 * «Il tuo profilo» delle Impostazioni dell'account (titolare): i Contatti che prima stavano nella tab Tu, come
 * «Informazioni personali» dentro le Impostazioni di Airbnb. I dati sono quelli della sessione: niente skeleton.
 */
export function OwnerProfileScreen() {
  return (
    <PushPage title="Il tuo profilo" testID="owner-profile">
      <ContactsSection first />
    </PushPage>
  );
}
