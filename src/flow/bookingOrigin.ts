/**
 * Da dove parte lo zoom della ricerca «Prenota una guida» (piano 004, 14/12/2026,
 * come Airbnb: la capsula della Home si ingrandisce nella card «Quando?»).
 * La Home misura la capsula al tocco; `booking-search` la prende una volta sola.
 * Vale solo se è appena stata toccata (un tocco vecchio non deve far partire lo
 * zoom dalla capsula quando la ricerca si apre da un altro posto).
 */
export type BookingOrigin = { x: number; y: number; width: number; height: number; label: string };

let origin: (BookingOrigin & { at: number }) | null = null;

export const setBookingOrigin = (o: BookingOrigin) => {
  origin = { ...o, at: Date.now() };
};

// Dove sta la capsula della Home quando non è stata appena toccata (piano 005): la capsula è ferma nella fascia
// in alto, quindi la sua misura vale finché la Home è montata. Serve quando la ricerca si riapre senza tocco
// (es. «Scegli un altro giorno» dopo «Settimana al completo»): lo zoom parte comunque dalla capsula vera.
let capsule: BookingOrigin | null = null;

export const setCapsuleRect = (o: BookingOrigin | null) => {
  capsule = o;
};

export const takeBookingOrigin = (): BookingOrigin | null => {
  const o = origin;
  origin = null;
  return o && Date.now() - o.at < 1500 ? o : capsule;
};
