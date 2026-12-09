import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';

import { FormSheet } from '../../../src/components/SheetScaffold';
import { useSession } from '../../../src/context/SessionContext';
import { parseContract } from '../../../src/fascicolo/contract';
import { contractQueryKey } from '../../../src/fascicolo/steps/ContractStep';
import { regloApi } from '../../../src/services/regloApi';
import { CLAY } from '../../../src/theme/clay';

/**
 * REG-858 — il testo di contratto e informativa, dal passo «Contratto e
 * privacy». Form sheet unico (FORM_SHEET + FormSheet): scorre da sé, niente
 * ScrollView dentro; si chiude con la X o trascinando giù. Il testo è quello
 * già caricato dal passo (stessa query, nessuna attesa).
 */
export default function ContractTextSheet() {
  const { activeCompanyId } = useSession();
  const query = useQuery({
    queryKey: contractQueryKey(activeCompanyId),
    queryFn: () => regloApi.getMyContract(),
    enabled: !!activeCompanyId,
    staleTime: 5 * 60 * 1000,
  });
  const docs = query.data?.contract?.docs ?? [];
  return (
    <FormSheet title="Contratto e privacy" testID="contract-text-sheet">
      {docs.map((d, i) => (
        <View key={d.kind} style={i > 0 && s.next}>
          <Text style={s.docTitle}>{d.title}</Text>
          {parseContract(d.body).map((b, j) =>
            b.kind === 'h' ? (
              <Text key={j} style={s.h}>
                {b.text}
              </Text>
            ) : b.kind === 'ul' ? (
              <View key={j} style={s.ul}>
                {b.items.map((it, k) => (
                  <View key={k} style={s.li}>
                    <Text style={s.p}>•</Text>
                    <Text style={[s.p, s.liTx]}>{it}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text key={j} style={[s.p, s.para]}>
                {b.text}
              </Text>
            ),
          )}
        </View>
      ))}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  next: { marginTop: 28 },
  docTitle: { fontSize: 21, lineHeight: 27, fontWeight: '600', color: CLAY.ink, letterSpacing: -0.4 },
  h: { marginTop: 20, fontSize: 17, lineHeight: 23, fontWeight: '600', color: CLAY.ink, letterSpacing: -0.3 },
  p: { fontSize: 16, lineHeight: 23, color: CLAY.ink2 },
  para: { marginTop: 6 },
  ul: { marginTop: 8, gap: 4 },
  li: { flexDirection: 'row', gap: 8 },
  liTx: { flex: 1 },
});
