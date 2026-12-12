import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, FormSheet } from '../../../src/components/v2';
import { V2_TYPE, ab } from '../../../src/theme/v2';

/**
 * REG-658 «Manca l'indirizzo della sede»: la sede dell'autoscuola non ha
 * ancora l'indirizzo, quindi il giro della prossima guida non sa dove
 * chiudersi. Lo inserisce il titolare dalla web app (lì è bloccante, REG-656);
 * qui solo un avviso: non blocca Road. Si apre da solo una volta per avvio
 * (`headquartersPrompt`). Form sheet unico: X, trascinando giù o «Ho capito».
 */
export default function RoadSedeMancanteSheet() {
  const router = useRouter();
  return (
    <FormSheet
      testID="road-sede-mancante"
      cta={<Button label="Ho capito" onPress={() => router.back()} testID="road-sede-mancante-ok" />}
    >
      <View style={s.body}>
        <Image source={require('../../../assets/web/settings/sede-autoscuola.png')} style={s.art} resizeMode="contain" />
        <Text style={s.title}>Manca l&apos;indirizzo della sede</Text>
        <Text style={s.text}>
          Il titolare deve ancora inserirlo nella web app, in Impostazioni › Sede e luoghi. Fino ad allora il giro
          della prossima guida si chiude all&apos;ultima tappa.
        </Text>
        <Text style={s.note}>Road funziona lo stesso: puoi partire come sempre.</Text>
      </View>
    </FormSheet>
  );
}

// v2: come i fogli informativi di Airbnb, tutto a sinistra; l'icona 3D in alto.
const s = StyleSheet.create({
  body: { paddingBottom: ab(4) },
  art: { width: ab(64), height: ab(64), marginBottom: ab(16) },
  title: { ...V2_TYPE.title },
  text: { ...V2_TYPE.callout, lineHeight: ab(24), marginTop: ab(8) },
  note: { ...V2_TYPE.meta, marginTop: ab(16) },
});
