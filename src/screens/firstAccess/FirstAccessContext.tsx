import React, { createContext, useContext } from 'react';
import { useFlow, type FlowStepKey } from '../../flow';
import type { PhoneValue } from '../../components/PhoneField';
import type { FirstAccessStartResult } from '../../types/regloApi';
import type { PersonDraft } from '../signup/SignupContext';

/**
 * REG-819 — «Primo accesso» (allievo iscritto dall'autoscuola col solo
 * telefono) sul percorso unico (`src/flow`): una rotta sola
 * (`app/(auth)/first-access`), un passo per schermata dentro il guscio fermo.
 * Numero → nome → email → password → data di nascita → disponibilità →
 * «Tutto giusto?». Il server riceve tutto in un colpo solo, lì
 * (`first-access/complete`), poi «Eccoti» e la home.
 */
export type FirstAccessDraft = PersonDraft & {
  /** Il numero lasciato all'autoscuola. */
  phone: PhoneValue;
};

/**
 * La risposta di `first-access/start` sta fuori dalla bozza: da lei dipendono
 * i passi (disponibilità obbligatorie, rimandabili o già date).
 */
type Ctx = {
  start: FirstAccessStartResult | null;
  setStart: (start: FirstAccessStartResult | null) => void;
  /** Messaggio da mostrare sul passo del numero (permesso scaduto). */
  notice: string | null;
  setNotice: (notice: string | null) => void;
  /** Vero finché la schermata sta ancora entrando (push dal login). */
  arriving: () => boolean;
  /**
   * Rientro: il passo a cui l'allievo era arrivato (bozza locale). Si usa una
   * volta, dopo aver riverificato il numero; poi torna `null`.
   */
  takeResume: () => FlowStepKey | null;
};

/** Chiave della bozza locale del Primo accesso (`src/flow/draft`). */
export const FIRST_ACCESS_DRAFT_KEY = 'first-access';
/** Sul telefono resta tutto tranne la password. */
export type StoredFirstAccess = Omit<FirstAccessDraft, 'password'>;

export const FirstAccessContext = createContext<Ctx | null>(null);

export function useFirstAccess() {
  const ctx = useContext(FirstAccessContext);
  if (!ctx) throw new Error('useFirstAccess fuori dal Primo accesso');
  return ctx;
}

/** Il percorso del Primo accesso, con la sua bozza. */
export const useFirstAccessFlow = () => useFlow<FirstAccessDraft>();

export const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());

/** `+393331234567` → `+39 333 123 4567` */
export function formatPhone(e164: string): string {
  if (e164.startsWith('+39') && e164.length >= 12) {
    const rest = e164.slice(3);
    return `+39 ${rest.slice(0, 3)} ${rest.slice(3, 6)} ${rest.slice(6)}`;
  }
  return e164;
}

/** `2007-03-14` → `14 marzo 2007` */
export function formatBirthDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const months = [
    'gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno',
    'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre',
  ];
  return `${d} ${months[m - 1]} ${y}`;
}
