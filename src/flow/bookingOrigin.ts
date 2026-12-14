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

export const takeBookingOrigin = (): BookingOrigin | null => {
  const o = origin;
  origin = null;
  return o && Date.now() - o.at < 1500 ? o : null;
};
