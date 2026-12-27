import type { ImageSourcePropType } from 'react-native';
import type { TimelineItem, TimelineKind } from '../types/regloApi';
import { VITA_ART } from '../theme/vitaArt';
import { MORALE_ART } from '../theme/moraleArt';

/**
 * Parole e icone delle tappe di «Il tuo percorso» (piano allievi/005, tavole giro 4). Il server manda dati, l'app
 * compone le frasi: riga-card = titolo + UNA riga, il giorno sta già nel tondo e non si ripete.
 */

const ART: Record<TimelineKind, { on: ImageSourcePropType; off: ImageSourcePropType }> = {
  enrollment: { on: VITA_ART.iscrizione, off: require('../../assets/timeline/timbro-spento.png') },
  dossier_complete: { on: VITA_ART.contratto, off: require('../../assets/timeline/cartellino-spento.png') },
  theory_lessons: { on: require('../../assets/web/plan/icon-licenza.png'), off: require('../../assets/timeline/libri-spento.png') },
  theory_ready: { on: MORALE_ART.trofeo, off: require('../../assets/timeline/trofeo-spento.png') },
  theory_exam: { on: VITA_ART.esame, off: require('../../assets/timeline/esame-spento.png') },
  pink_sheet: { on: VITA_ART.fogliorosa, off: require('../../assets/timeline/foglio-rosa-spento.png') },
  first_lesson: { on: VITA_ART.volante, off: require('../../assets/timeline/volante-spento.png') },
  required_lessons: { on: require('../../assets/icons3d-ai/auto.png'), off: require('../../assets/timeline/auto-spento.png') },
  driving_ready: { on: require('../../assets/road/exam/bandiera.png'), off: require('../../assets/timeline/bandiera-spento.png') },
  driving_exam: { on: VITA_ART.esameGuida, off: require('../../assets/timeline/esame-guida-spento.png') },
  license: { on: require('../../assets/icons3d-ai/chiavi.png'), off: require('../../assets/timeline/chiavi-spento.png') },
};

const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const MONTHS_SHORT = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const WEEKDAYS = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
const ORDINAL = ['', 'primo', 'secondo', 'terzo', 'quarto', 'quinto'];
const ORDINAL_CAP = ['', 'Primo', 'Secondo', 'Terzo', 'Quarto', 'Quinto'];

/** «26 nov 2027». */
export const shortDate = (iso: string) => {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
};
export const weekdayShort = (iso: string) => WEEKDAYS[new Date(iso).getDay()];
/** «Dicembre», «Novembre 2027» (l'anno solo se non è quello di adesso). */
export const monthLabel = (iso: string, nowIso: string) => {
  const d = new Date(iso);
  const m = MONTHS[d.getMonth()];
  const label = m.charAt(0).toUpperCase() + m.slice(1);
  return d.getFullYear() === new Date(nowIso).getFullYear() ? label : `${label} ${d.getFullYear()}`;
};
export const monthKey = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}`;
};

const hhmm = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** «1 ora», «4 ore», «4,5 ore». */
const hours = (h: number) => `${String(Math.round(h * 10) / 10).replace('.', ',')} ${h === 1 ? 'ora' : 'ore'}`;

function examText(item: TimelineItem, noun: 'teoria' | 'guida') {
  const attempt = item.attempt ?? 1;
  const title = attempt > 1 ? `${ORDINAL_CAP[attempt] ?? `${attempt}°`} esame di ${noun}` : `Esame di ${noun}`;
  if (item.state === 'done') {
    if (item.outcome === 'failed') return { title, subtitle: 'Non superato' };
    if (item.beforeReglo) return { title, subtitle: 'Superato · prima di Reglo' };
    return { title: `Esame di ${noun}`, subtitle: `Superato al ${ORDINAL[attempt] ?? `${attempt}°`} tentativo` };
  }
  if (!item.at) return { title, subtitle: "Lo fissa l'autoscuola" };
  const when = item.timeTbd ? 'Ora da definire' : hhmm(item.at);
  return { title, subtitle: item.place ? `${when} · ${item.place}` : when };
}

export type TimelineRowText = { title: string; subtitle: string; icon: ImageSourcePropType; muted: boolean };

/**
 * Titolo, riga e icona di una tappa. `muted` = futura senza data (icona spenta, titolo grigio); la prossima senza
 * data resta a colori (è quella su cui si apre il foglio).
 */
export function timelineRowText(item: TimelineItem, licenseLabel: string): TimelineRowText {
  const muted = item.state === 'upcoming' && !item.at;
  const icon = muted ? ART[item.kind].off : ART[item.kind].on;
  const t = (title: string, subtitle: string) => ({ title, subtitle, icon, muted });
  const before = item.beforeReglo ? 'Prima di Reglo' : null;
  switch (item.kind) {
    case 'enrollment':
      return t('Iscrizione', before ?? item.schoolName ?? 'La tua autoscuola');
    case 'dossier_complete':
      return t('Fascicolo completo', item.state === 'done' ? 'Documenti e contratto approvati' : 'Documenti e contratto da completare');
    case 'theory_lessons': {
      // Il server conosce solo le presenze, non quante lezioni ci sono in tutto: il totale si dice solo se è davvero di più.
      const c = item.count;
      if (!c) return t('Lezioni di teoria', "Appena l'autoscuola ti attiva");
      const n = `${c.done} ${c.done === 1 ? 'lezione' : 'lezioni'}`;
      return t('Lezioni di teoria', c.total > c.done ? `Presente a ${c.done} lezioni su ${c.total}` : `Presente a ${n}`);
    }
    case 'theory_ready':
      return t("Pronto per l'esame di teoria", item.count ? `${item.count.done} simulazioni superate di fila` : 'Simulazioni superate');
    case 'theory_exam':
      return { ...examText(item, 'teoria'), icon, muted };
    case 'pink_sheet':
      if (item.validUntil) return t('Foglio rosa', item.expired ? `Scaduto il ${shortDate(item.validUntil)}` : `Valido fino al ${shortDate(item.validUntil)}`);
      return t('Foglio rosa', item.state === 'done' ? (before ?? "Puoi guidare con l'istruttore") : "Dopo l'esame di teoria");
    case 'first_lesson':
      return t('Prima guida', item.instructorName ? `Con ${item.instructorName}` : item.state === 'done' ? (before ?? 'Fatta') : 'Con il foglio rosa');
    case 'required_lessons': {
      if (item.state === 'done') return t('Guide obbligatorie fatte', 'Autostrada, extraurbana e notturna');
      // Il server conta le ORE (0–6, anche mezz'ore); `missing` oggi è sempre null.
      const c = item.count;
      const miss = item.missing?.length ? `: ${item.missing.length === 1 ? 'manca' : 'mancano'} ${item.missing.join(' e ')}` : '';
      return t('Guide obbligatorie', c ? `${hours(c.done)} su ${c.total}${miss}` : 'Autostrada, extraurbana e notturna');
    }
    case 'driving_ready':
      // Ancora da segnare (il server la manda anche futura): non si dice «segnata».
      if (item.state !== 'done') return t("Pronto per l'esame", "La segna l'istruttore");
      return t("Pronto per l'esame", item.markedBy ? `Segnata da ${item.markedBy.name}` : 'Segnata dalla scuola');
    case 'driving_exam':
      return { ...examText(item, 'guida'), icon, muted };
    case 'license':
      if (item.state === 'done') return t(licenseLabel, 'Buona strada');
      return t(licenseLabel, item.deadline ? `Esame entro il ${shortDate(item.deadline)}` : "Dopo l'esame di guida");
  }
}

/** Le sole tappe che si aprono (tavola h0): esami e prima guida, con un riferimento. */
export const timelineOpens = (item: TimelineItem) =>
  !!item.ref && (item.kind === 'theory_exam' || item.kind === 'driving_exam' || item.kind === 'first_lesson');
