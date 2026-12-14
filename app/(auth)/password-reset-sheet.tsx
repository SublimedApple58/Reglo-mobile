import React from 'react';
import { PasswordResetScreen } from '../../src/screens/PasswordResetScreen';

// «Password dimenticata» aperto da «Accedi» su iOS: form sheet v2.
export default function PasswordResetSheetRoute() {
  return <PasswordResetScreen mode="sheet" />;
}
