import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { V2, V2_SHADOW } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';

/**
 * Etichetta sulla foto (l'«Amato dagli ospiti» di Airbnb, §V2.0): riquadro
 * bianco in alto a sinistra della foto (10 dal bordo sinistro, 12 dall'alto),
 * raggio 10, testo 12 semibold `#222` su una o due righe.
 *
 * AMMESSA SOLO se dice qualcosa di VERO e UTILE per chi guarda la card
 * («Esame vicino», «Prima guida»), al massimo una per card. Vietata come
 * decorazione: niente chip di stato ripetuti su ogni card, niente colori,
 * niente icone dentro (Tiziano 12/12/2026; le pillole decorative restano
 * vietate, §0.0).
 */
export function PhotoLabel({ label, maxWidth }: { label: string; maxWidth?: number }) {
  return (
    <View pointerEvents="none" style={[s.box, V2_SHADOW.thumb, maxWidth ? { maxWidth } : null]}>
      <Text style={s.text} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  box: {
    position: 'absolute',
    top: 12,
    left: 10,
    backgroundColor: 'rgba(255,255,255,0.97)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  text: { fontFamily: V2_FONT.semibold, fontSize: 12, lineHeight: 13, letterSpacing: -0.2, color: V2.ink },
});
