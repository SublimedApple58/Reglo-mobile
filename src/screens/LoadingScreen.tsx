import React, { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoView } from 'expo-video';
import { hideSplash } from '../utils/splash';

/**
 * Caricamento iniziale (piano 007 fase 5, 14/12/2026): l'incrocio 3D del logo con le macchinine che girano.
 *
 * Senza stacco dalla splash nativa: la splash (`expo-splash-screen` in app.json) è il PRIMO fotogramma del video,
 * quadrato, largo `SPLASH_SIZE` e centrato su bianco; qui lo stesso quadrato sta nello stesso punto. Sotto c'è
 * il fotogramma fermo (lo stesso file della splash; la splash nativa si toglie quando è caricato), sopra il video, che compare solo quando ha disegnato il suo
 * primo fotogramma: quindi nessun lampo bianco né salto. Il video gira in loop finché l'app non è pronta (il
 * layout lo toglie in dissolvenza). Nessun loader che ruota.
 */
export const SPLASH_SIZE = 320;
const POSTER = require('../../assets/splash/reglo-splash.png');
const VIDEO = require('../../assets/splash/reglo-loader.mp4');

export const LoadingScreen = () => {
  const player = useVideoPlayer(VIDEO, (p) => {
    p.muted = true;
    p.loop = true;
    p.play();
  });
  // Il player lo libera `useVideoPlayer` allo smontaggio: niente pause() in uscita (darebbe errore).
  const [frame, setFrame] = useState(false);
  return (
    <View style={s.root} accessibilityLabel="Caricamento" accessible>
      <StatusBar style="dark" />
      <View style={s.box}>
        <Image source={POSTER} style={s.fill} resizeMode="contain" onLoad={hideSplash} onError={hideSplash} />
        <VideoView
          player={player}
          style={[s.fill, !frame && s.hidden]}
          contentFit="contain"
          nativeControls={false}
          allowsPictureInPicture={false}
          onFirstFrameRender={() => setFrame(true)}
        />
      </View>
    </View>
  );
};

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  box: { width: SPLASH_SIZE, height: SPLASH_SIZE },
  fill: { position: 'absolute', top: 0, left: 0, width: SPLASH_SIZE, height: SPLASH_SIZE },
  hidden: { opacity: 0 },
});
