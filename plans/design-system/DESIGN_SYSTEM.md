# Design system — dove sta

Questo file era una copia di `docs/design-system.md` rimasta indietro di ~1600
righe (con nero `#111111` e clay come regola). Per non avere due copie che
divergono, dal 12/12/2026 l'UNICA fonte è:

**[`docs/design-system.md`](../../docs/design-system.md)** — leggere prima §V2.

In breve, il design system v2 (piano `001-design-system-v2.md`):

- piatto, niente clay (niente luci interne, riflessi, volume);
- fondo bianco, nero morbido **`#222222`** per testi e CTA, grigi `#6A6A6A` /
  `#929292`, superficie tenue `#F2F2F2`;
- **lime `#C8F169`** solo come riempimento, mai sulle CTA, mai testo lime sul bianco;
- raggio unico 16; ombra morbida stile Airbnb solo sulla card protagonista e su
  ciò che galleggia;
- una icona 3D calda per schermata; niente pillole né badge; niente blu;
- token `src/theme/v2.ts`, componenti `src/components/v2/`.
