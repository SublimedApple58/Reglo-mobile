# 010 — Tab bar istruttore iOS nostra, come Linear

Obiettivo: sull'iPhone dell'istruttore (anche titolare-istruttore) la barra di sistema lascia il posto a una barra
nostra come quella di Linear (https://linear.app/now/linear-liquid-glass): capsula ~55 pt con sole icone, «+» tondo
staccato della stessa altezza che apre il menu NATIVO (UIMenu, già approvato). Android, titolare puro e allievo invariati.

Riferimento misurato (catture Linear di Tiziano, 3x): capsula alta 55 pt, «+» 56 pt, ~13 pt fra capsula e «+»,
~27 pt dai bordi; tab attiva su fondo tondo ~48 pt di altezza.

Materiale (dall'articolo di Linear): sfocatura di sistema (`UIVisualEffectView`) + leggera sfumatura + riflesso tenue,
niente rifrazione; ombra sottile. Con «Aumenta contrasto» contorno pieno. Tocco: l'elemento si solleva appena.
Indicatore trascinabile col dito che si aggancia, haptic leggero. Animazioni 200–300 ms senza rimbalzi, anche con
«Riduci movimento». VoiceOver come oggi. Colori dai token, niente pillole né etichette.

## Fasi

1. **Barra nuova dal vero + anteprima**: componente `LinearTabBar`, «+» col menu nativo (modulo `tab-menu` esteso alle
   viste RN), barra JS sull'iPhone dell'istruttore. Anteprima sul simulatore «oggi | nuova» + menu aperto. STOP per l'ok.
2. **Spazio e casi**: spazio sotto la barra in tutte le schermate dell'istruttore (`tabBarSpace` modalità `js` su iOS),
   mini barra Road sopra la barra, barra che si nasconde (bozza Agenda, tastiera), Aumenta contrasto, VoiceOver.
3. **Verifica, docs e pulizia**: giro completo sul simulatore, docs (tab-bar, design system), commit.

## Stato

- **Fatto**:
  - Punto di ritorno = commit 3915ad8 + tag locale `tabbar-nativa` (barra nativa con il fix del «+»).
  - Fase 1: `src/components/LinearTabBar.tsx` (capsula 55, «+» 55 grigio `TAB_ICON_OFF`, vetro sobrio expo-blur +
    velo + sfumatura + riflesso sul bordo, ombra sottile; indicatore su fondo tondo trascinabile con aggancio e haptic;
    voce che si solleva al tocco; contorno con «Aumenta contrasto»; VoiceOver con voci `tab`); agganciata in
    `app/(tabs)/_layout.tsx` per l'istruttore su iOS (barKind `js`, `TabPlusMenu` anche nella strada JS); il modulo
    `tab-menu` trova il «+» anche fra le viste RN. Provati sul simulatore: menu nativo dal «+», tocco su «Allievi»,
    trascinamento fino all'Agenda. Anteprime in `/tmp/hiro-anteprime/tabbar-linear/`.
- **In corso**: attesa dell'ok di Tiziano sull'anteprima.
- **Prossimo passo**: fase 2. Spazio in fondo in tutte le schermate dell'istruttore con la barra più bassa (Agenda:
  l'ultima ora finisce sotto il vetro), mini barra Road sopra la barra (provare con una guida Road ridotta), bozza
  dell'Agenda e tastiera, «Aumenta contrasto» e VoiceOver sul simulatore.
- **Decisioni**:
  - Si riusa la strada della barra JS di Android (`Tabs` + `tabBar`, `tabBarSpace` `js`): spazio in fondo e mini barra
    Road ci sono già, si cambia solo il componente su iOS istruttore.
  - Materiale con `expo-blur` (`UIVisualEffectView`) + `expo-linear-gradient`, niente shader: il riflesso è un bordo
    chiaro.
  - Il «+» resta il menu nativo del modulo `tab-menu` (pulsante trasparente sopra la vista RN `tab-nuovo`); senza il
    modulo (binario vecchio) il tocco apre il foglio `home/add-action`. Il sollevamento al tocco del «+» lo fa iOS
    aprendo il menu (la vista RN non riceve il tocco).
  - Distanza dal fondo come la capsula di sistema (21 pt con l'indicatore home); lo spazio riservato è l'altezza vera.
- **Note per il ritorno alla barra nativa** (tag `tabbar-nativa`): il «+» va rimpicciolito e reso dello stesso grigio
  delle icone non selezionate (oggi è più scuro, a Tiziano non piace).
- **Limite noto**: chi entra come istruttore dopo essere stato in un altro ruolo nella stessa sessione tiene la barra
  già montata fino al riavvio (regola REG-800 sullo smontaggio della barra nativa).
- **File toccati**: `src/components/LinearTabBar.tsx`, `app/(tabs)/_layout.tsx`, `modules/tab-menu/ios/TabMenuModule.swift`.
