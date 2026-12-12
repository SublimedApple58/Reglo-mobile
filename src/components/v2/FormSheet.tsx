import React from 'react';
import { FormSheet as BaseFormSheet } from '../SheetScaffold';

/**
 * Il form sheet del design system v2: lo stesso `FormSheet` di Reglo (testata
 * fissa, contenuto che scorre solo se sfora, CTA nel footer, `busy`/`dirty`,
 * chiusura con X, trascinando o toccando fuori) con la X PIATTA e il titolo
 * `#222`. Rotta con preset `FORM_SHEET`. Per la CTA usare `Button` v2 in `cta`.
 */
export function FormSheet(props: Omit<React.ComponentProps<typeof BaseFormSheet>, 'look'>) {
  return <BaseFormSheet {...props} look="v2" />;
}
