import type { ImageSourcePropType } from 'react-native';

import type { AgendaCreateKind } from '../WeeklyAgendaView';
import { VITA_ART } from '../../theme/vitaArt';

/**
 * Tipi creabili dal blocco fantasma dell'Agenda (REG-671, rifatto il
 * 05/11/2026): nome, riga di spiegazione e oggetto 3D (barra «Guida ⌄» e
 * foglio «Cosa vuoi creare?»), più la tinta della bozza sulla griglia.
 */
const PERSONE_ART = require('../../../assets/icons3d-ai/persone.png') as ImageSourcePropType;

export const CREATE_LABEL: Record<AgendaCreateKind, string> = {
  lesson: 'Guida',
  group: 'Di gruppo',
  exam: 'Esame',
  theory: 'Teoria',
  block: 'Blocca',
};

/** Nome intero nel foglio «Cosa vuoi creare?» (come «Nuovo»). */
export const CREATE_TITLE: Record<AgendaCreateKind, string> = {
  lesson: 'Guida',
  group: 'Guida di gruppo',
  exam: 'Esame',
  theory: 'Lezione teorica',
  block: 'Blocca un orario',
};

export const CREATE_KIND_HINT: Record<AgendaCreateKind, string> = {
  lesson: 'Con un allievo',
  group: 'Più allievi, stesso orario',
  exam: 'Accompagni gli allievi alla prova',
  theory: 'Lezione in sede, in aula',
  block: 'Nessuno può prenotare l’orario',
};

export const createArt = (kind: AgendaCreateKind, carColor: string | null | undefined): ImageSourcePropType => {
  switch (kind) {
    // Guida col volante, come «Nuovo»: l'auto rossa con la «L» è solo per la flotta.
    case 'lesson': return VITA_ART.volante;
    case 'group': return PERSONE_ART;
    case 'exam': return VITA_ART.esame;
    case 'theory': return VITA_ART.edificio;
    default: return VITA_ART.orologio;
  }
};
