import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Cascade, CascadeItem } from '../components/v2';
import { useSession } from '../context/SessionContext';
import { useStudentPhase } from '../hooks/useStudentPhase';
import { useMyPhase } from '../hooks/queries/useMyPhase';
import { regloApi } from '../services/regloApi';
import { storeReview } from '../services/storeReview';
import { V2_GUTTER, ab } from '../theme/v2';
import { pathNoun } from '../utils/license';
import { HomeFrame, Hero, homeStyles } from './allievoHome/PracticeHome';
import { TimelineHomeSection } from '../components/timeline/TimelineEntry';

const KEY_ART = require('../../assets/web/3d/chiave-3d.png');

/**
 * Home dell'allievo patentato (piano 004, fase 4): la stessa cornice della
 * Home pratica, senza capsula (non c'è più niente da prenotare). Protagonista
 * la card «Patente B · dicembre 2026 / Congratulazioni, Aurora» con la chiave
 * 3D; sotto, il conto delle patenti prese e «Esci dall'app».
 */
export const AllievoLicensedScreen: React.FC = () => {
  const { user } = useSession();
  const { obtainedLicenses } = useStudentPhase();
  const { refetch } = useMyPhase();
  const firstName = user?.name?.trim().split(/\s+/)[0] ?? '';
  const [refreshing, setRefreshing] = useState(false);
  const [leaving, setLeaving] = useState(false);

  // REG-842: la prima volta che l'allievo vede questa schermata, dopo qualche
  // secondo, il popup nativo di recensione. Una volta sola in assoluto.
  useEffect(() => storeReview.onExamPassedScreen(), []);

  // REG-458 — dire QUALE patente. Senza data (in produzione quasi nessuno la
  // registra) resta la sola categoria.
  const ultima = obtainedLicenses[0];
  const patente = (() => {
    if (!ultima?.licenseCategory) return 'Percorso concluso';
    const when = ultima.obtainedAt ? new Date(ultima.obtainedAt) : null;
    const noun = pathNoun(ultima.licenseCategory);
    const label = noun.charAt(0).toUpperCase() + noun.slice(1);
    if (!when || Number.isNaN(when.getTime())) return label;
    return `${label} · ${when.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })}`;
  })();

  const handleLogout = async () => {
    setLeaving(true);
    try {
      await regloApi.logout();
    } catch {
      // la sessione si chiude comunque lato app
    } finally {
      setLeaving(false);
    }
  };

  return (
    <HomeFrame
      entry={null}
      refreshing={refreshing}
      onRefresh={async () => {
        setRefreshing(true);
        try {
          await refetch();
        } finally {
          setRefreshing(false);
        }
      }}
      fill
      testID="licensed-home"
    >
      <Cascade fast>
        <CascadeItem index={0}>
          <Hero
            text={{
              icon: 'ribbon-outline',
              label: patente,
              title: firstName ? `Congratulazioni,\n${firstName}` : 'Congratulazioni',
              sub: 'Patente alla mano, buona strada',
              art: KEY_ART,
              action: null,
              testID: 'licensed-hero',
            }}
          />
          {obtainedLicenses.length > 1 ? (
            <Text style={homeStyles.note}>{`Con questa autoscuola hai preso ${obtainedLicenses.length} patenti.`}</Text>
          ) : null}
        </CascadeItem>
        {/* Piano allievi/005 (tavola h2): il filo delle ultime tre tappe, «›» apre tutto il percorso. */}
        <CascadeItem index={1}>
          <TimelineHomeSection style={homeStyles.section} padStyle={homeStyles.pad} />
        </CascadeItem>
        {/* «Esci dall'app» ancorato in fondo allo schermo, non subito sotto il filo (Tiziano, giro 4). */}
        <CascadeItem index={2} style={s.exit}>
          <Button label="Esci dall'app" variant="secondary" onPress={handleLogout} busy={leaving} testID="licensed-logout" />
        </CascadeItem>
      </Cascade>
    </HomeFrame>
  );
};

const s = StyleSheet.create({
  exit: { marginTop: 'auto', paddingTop: ab(40), paddingHorizontal: V2_GUTTER },
});
