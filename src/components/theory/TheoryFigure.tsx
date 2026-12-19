import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { FadeImage } from '../FadeImage';
import type { TheoryFigureMedia } from '../../types/regloApi';

/**
 * Figura di una lezione di teoria (piano 025 §2.2): le GIF ministeriali sono 250 px con tanto bianco intorno; il
 * server manda il riquadro utile (`crop`) e la figura si mostra SOLO lì, alta al più `size` pt sul lato lungo e mai
 * oltre la sua misura vera (1 px dell'originale = 1 pt). Una figura composta (segnale col pannello, figure A/B) ha il
 * disegno piccolo nel quadro: prende un 15% in più. Niente fondo: sta sul riquadro caldo di chi la contiene.
 * La foto entra in dissolvenza (`FadeImage`, cache su disco con chiave stabile: l'URL è pubblico e non scade).
 */
export const TheoryFigure = memo(function TheoryFigure({ media, size }: { media: TheoryFigureMedia; size: number }) {
  const limit = media.composite ? size * 1.15 : size;
  if (!media.crop) {
    return <FadeImage source={{ uri: media.url }} style={{ width: limit, height: limit }} resizeMode="contain" skeleton={false} />;
  }
  const [x, y, w, h, W, H] = media.crop;
  const k = Math.min(limit / w, limit / h, 1);
  return (
    <View style={[s.clip, { width: Math.round(w * k), height: Math.round(h * k) }]}>
      <FadeImage
        source={{ uri: media.url }}
        style={{ position: 'absolute', left: -x * k, top: -y * k, width: W * k, height: H * k }}
        resizeMode="stretch"
        skeleton={false}
      />
    </View>
  );
});

const s = StyleSheet.create({
  clip: { overflow: 'hidden' },
});
