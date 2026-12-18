import React, { useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GrowIn } from '../components/v2/GrowIn';
import { LoadingDots } from '../components/v2/LoadingDots';
import { V2, V2_TYPE } from '../theme/v2';
import type { WhatsAppPhase } from './useWhatsAppAlerts';

/**
 * Riga sotto «Avvisi su WhatsApp» (piano 020 fase 10): mentre si aspetta lo
 * START dice «In attesa di WhatsApp» coi puntini che si
 * muovono; se la conferma non arriva lo dice in nero (c'è da fare). Entra e
 * esce con `GrowIn` (la riga cresce sul thread UI, niente salti). Va nel
 * `subtitle` di `ListRow`: il margine di -6 annulla quello del sottotitolo a
 * nodo, così a riposo la riga resta identica alle altre.
 */
export function WhatsAppWaitNote({ phase }: { phase: WhatsAppPhase }) {
  const show = phase !== 'idle';
  const shown = useRef<WhatsAppPhase>(phase);
  if (show) shown.current = phase;
  const timeout = shown.current === 'timeout';
  return (
    <View style={st.wrap}>
      <GrowIn show={show}>
        <View style={st.line}>
          <Text style={[st.text, timeout && st.todo]} numberOfLines={2}>
            {timeout ? 'Non è arrivato «START»: tocca e invialo' : 'In attesa di WhatsApp'}
          </Text>
          {timeout ? null : <LoadingDots color={V2.ink2} size={4} />}
        </View>
      </GrowIn>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { marginTop: -6 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 2 },
  text: { ...V2_TYPE.meta, flexShrink: 1 },
  todo: { color: V2.ink },
});
