import React, { createContext, useContext } from 'react';
import { useFlow } from '../../flow';
import type { LicenseCategory, SignupSchool, StudentRangesByDay, Transmission } from '../../types/regloApi';
import { ITALY } from '../../utils/phoneCountries';
import type { PhoneValue } from '../../components/PhoneField';

/**
 * REG-819 — registrazione dell'allievo sul percorso unico (`src/flow`): una
 * rotta sola (`app/(auth)/signup`), un passo per schermata dentro il guscio
 * fisso. Codice di invito → autoscuola → nome → email → cellulare → password
 * → data di nascita → patente e cambio (se l'autoscuola lascia scegliere) →
 * disponibilità → «Tutto giusto?». L'account nasce SOLO lì, in un colpo
 * (`POST /api/mobile/auth/student-register`), poi «Eccoti» e la home.
 */
export type SignupDraft = {
  code: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: PhoneValue;
  password: string;
  /** YYYY-MM-DD */
  birthDate: string | null;
  licenseCategory: LicenseCategory | null;
  transmission: Transmission | null;
  /** Piano 008: «Non lo so ancora» sul cambio (solo percorso caldo); al server non va il cambio. */
  transmissionUnsure?: boolean;
  /** null = non scelte, o rimandate con «Configura in seguito». */
  days: StudentRangesByDay | null;
};

export const EMPTY_SIGNUP: SignupDraft = {
  code: '',
  firstName: '',
  lastName: '',
  email: '',
  phone: { country: ITALY, text: '' },
  password: '',
  birthDate: null,
  licenseCategory: null,
  transmission: null,
  days: null,
};

/**
 * La parte della bozza che i passi del catalogo (nome, email, password, data
 * di nascita, disponibilità) leggono: uguale in registrazione e Primo accesso.
 */
export type PersonDraft = Pick<SignupDraft, 'firstName' | 'lastName' | 'email' | 'password' | 'birthDate' | 'days'>;

/** Chiave della bozza locale della registrazione (`src/flow/draft`). */
export const SIGNUP_DRAFT_KEY = 'signup';
/** Quello che si salva sul telefono: tutto tranne la password, più l'autoscuola del codice. */
export type StoredSignup = { draft: Omit<SignupDraft, 'password'>; school: SignupSchool | null };

export const CODE_LENGTH = 6;

/**
 * L'autoscuola del codice sta fuori dalla bozza: da lei dipendono i passi
 * (patente sì o no, disponibilità obbligatorie o no), che si decidono prima
 * del percorso.
 */
type SchoolCtx = {
  school: SignupSchool | null;
  setSchool: (school: SignupSchool | null) => void;
  /** Vero finché la schermata sta ancora entrando (push dal login). */
  arriving: () => boolean;
};

export const SignupSchoolContext = createContext<SchoolCtx | null>(null);

export function useSignupSchool() {
  const ctx = useContext(SignupSchoolContext);
  if (!ctx) throw new Error('useSignupSchool fuori dalla registrazione');
  return ctx;
}

/** Il percorso della registrazione, con la sua bozza. */
export const useSignup = () => useFlow<SignupDraft>();

/** Patente e cambio: la parte di bozza che leggono i loro due passi (registrazione e sessione aperta). */
export type LicenseDraft = Pick<SignupDraft, 'licenseCategory' | 'transmission'>;
export const useLicenseFlow = () => useFlow<LicenseDraft>();

/** Il percorso visto dai passi del catalogo, qualunque sia l'ingresso. */
export const usePersonFlow = () => useFlow<PersonDraft>();

export const errorText = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;
