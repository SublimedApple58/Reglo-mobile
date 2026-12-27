import type { ImageSourcePropType } from 'react-native';

/**
 * Immagini della direzione «D · Mix» (REG-639, approvata da Tiziano il 28/10;
 * piano `plans/design-system/reg-639-vita.md`). Generate con Gemini (blocco
 * STILE §0.4). PNG TRASPARENTI (giro pagamenti 28/10: opache su bianco
 * facevano un quadrato bianco sulla riga premuta): soggetto ritagliato con
 * Vision, il bianco portato ad alfa, così l'ombra morbida di contatto resta
 * come velo grigio semitrasparente e su bianco l'icona è identica a prima.
 */
export const VITA_ART = {
  /**
   * REG-672: icone che esistono già nella web app → stesso PNG (`assets/web/`, design-system §0.9).
   * REG-794: il calendario 3D (`agenda-3d`, con la scritta «JUNE») non si usa più
   * nell'app istruttore/titolare: al suo posto l'orologio 3D (`orologio`).
   */
  volante: require('../../assets/vita/volante.png') as ImageSourcePropType,
  /** Esame di TEORIA (e simulazione): la postazione d'esame. */
  esame: require('../../assets/vita/esame.png') as ImageSourcePropType,
  /** Esame di GUIDA, ovunque compaia (Tiziano 27/12/2026): la strada d'esame con la 500 bianca e i coni (Gemini). */
  esameGuida: require('../../assets/vita/esame-guida.png') as ImageSourcePropType,
  /**
   * La sede 3D della web app SENZA l'auto parcheggiata nel cortile (10/12/2026:
   * l'auto sta solo dove si parla di veicoli). Tolta dal PNG della web app
   * (1024 px), originale ritoccato in `plans/design-system/assets/`.
   */
  /** «Da sistemare»: la segreteria ha rimandato indietro qualcosa (avvertenza, non la campanella delle notifiche). */
  avvertenza: require('../../assets/vita/avvertenza.png') as ImageSourcePropType,
  edificio: require('../../assets/web/settings/sede-autoscuola.png') as ImageSourcePropType,
  /** Malattia: lo sfigmomanometro del web (impostazioni istruttori). */
  termometro: require('../../assets/web/settings/malattia-icon.png') as ImageSourcePropType,
  campanella: require('../../assets/vita/campanella.png') as ImageSourcePropType,
  /** Fondo della card «Guida» del foglio «Nuovo» (370×138 pt): auto 3D sopra. */
  cartinaRoad: require('../../assets/vita/cartina-road.jpg') as ImageSourcePropType,
  /**
   * Passo 3 «vita ovunque» (Gemini, approvate da Tiziano il 28/10): stella
   * (voto del pagellino) e orologio (ore al volante, Ore di guida).
   * Un concetto = un'icona (Tiziano, 14/12/2026): la cartellina con l'auto è SOLO
   * l'esame; il pagellino è la stella, il contratto il foglio firmato (`contratto`).
   */
  stella: require('../../assets/vita/stella.png') as ImageSourcePropType,
  orologio: require('../../assets/vita/orologio.png') as ImageSourcePropType,
  /** REG-802 (Gemini, 27/11): telefono col fumetto ambra, passo «Il tuo numero di cellulare». */
  telefono: require('../../assets/icons3d-ai/telefono.png') as ImageSourcePropType,
  /** REG-802 giro 2 (Gemini, 27/11): primo accesso normale — «Ciao Sara» (tessera), email (busta), riepilogo (cartellina). */
  tessera: require('../../assets/vita/tessera.png') as ImageSourcePropType,
  /** Foglio rosa (piano allievi/005, Gemini 26/12/2026, approvata da Tiziano): il foglio rosa con la graffetta, il timbro
   *  con l'auto e il sigillo dorato, 96 pt. SOLO il foglio rosa; il tesserino col cordino (`tessera`) resta ai documenti. */
  fogliorosa: require('../../assets/vita/foglio-rosa.png') as ImageSourcePropType,
  busta: require('../../assets/icons3d-ai/busta.png') as ImageSourcePropType,
  /** Iscrizione / pratica / «Sistemato»: il timbro del set 3D (14/12/2026, un concetto = un'icona: prima la
   *  cartellina con la spunta, troppo simile a quella dell'esame). Grigio: `icons3d-ai/timbro-grigio`. */
  iscrizione: require('../../assets/icons3d-ai/timbro.png') as ImageSourcePropType,
  /** REG-862 (Gemini, 8/12/2026): certificato medico con lo stetoscopio, card del fascicolo. */
  certificato: require('../../assets/vita/certificato.png') as ImageSourcePropType,
  /** REG-812 (Gemini, 27/11): lucchetto, passo «Scegli una password» della registrazione. */
  lucchetto: require('../../assets/vita/lucchetto.png') as ImageSourcePropType,
  pagellino: require('../../assets/vita/stella.png') as ImageSourcePropType,
  /** La stessa stella a 144 pt (432 px a 3x), per la testa protagonista della valutazione (`Evaluation`, piano 011).
   *  Ingrandita con cura dal PNG da 192 px: l'originale Gemini grande non c'è. Se si rigenera, sostituire qui. */
  pagellinoHero: require('../../assets/vita/stella-hero.png') as ImageSourcePropType,
  /** Contratto del fascicolo: il foglio giallo firmato del set 3D (`icons3d-ai/cartellino`). */
  contratto: require('../../assets/icons3d-ai/cartellino.png') as ImageSourcePropType,
  /**
   * Giro «memorabile» (Gemini, 28/10): salvadanaio = guide da riscuotere
   * (hero di Pagamenti, riga del dettaglio allievo, crediti finiti in `CreditsHero`).
   * Un concetto = un'icona (14/12/2026): niente più varianti ambra o «pieno».
   */
  salvadanaio: require('../../assets/vita/salvadanaio.png') as ImageSourcePropType,
  moneta: require('../../assets/vita/moneta.png') as ImageSourcePropType,
  /** Foto realistica di una sede (Gemini, approvata 28/10): copertina di Disponibilità senza foto vera. */
  sedeFoto: require('../../assets/vita/sede-foto.jpg') as ImageSourcePropType,
};

/**
 * Copertina di Disponibilità quando la sede non ha una foto caricata dal
 * titolare (o non si carica). Tiziano 28/10: una FOTO realistica, non la
 * cartina illustrata.
 */
export const SEDE_COVER_FALLBACK: ImageSourcePropType = VITA_ART.sedeFoto;

/** Saluto in testa all'Agenda: cambia con l'ora (Tiziano 28/10). */
export function greetingFor(date: Date = new Date()): string {
  const h = date.getHours();
  if (h < 13) return 'Buongiorno';
  if (h < 18) return 'Buon pomeriggio';
  return 'Buonasera';
}
