/**
 * REG-819 — il motore del percorso unico (`buildSteps` e compagnia).
 * Esecuzione: `npm run test:flow` (node:test via tsx, niente dipendenze nuove).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  buildSteps,
  pairedWithNext,
  progressOf,
  remainingLabel,
  remainingSteps,
  resumeIndex,
  resumePlan,
  signupAvailabilityDue,
  type FlowStepKey,
} from '../../src/flow/steps';

const keys = (steps: ReturnType<typeof buildSteps>) => steps.map((s) => s.key);

describe('buildSteps · registrazione', () => {
  it('percorso completo quando l’autoscuola lascia scegliere la patente', () => {
    const steps = buildSteps({ entry: 'signup', asksLicensePath: true, availabilityRequired: false });
    assert.deepEqual(keys(steps), [
      'code', 'school', 'name', 'email', 'phone', 'password', 'birth',
      'license', 'transmission', 'availability', 'confirm',
    ]);
  });

  it('senza patente e cambio se la assegna l’autoscuola', () => {
    const steps = buildSteps({ entry: 'signup', asksLicensePath: false, availabilityRequired: false });
    assert.ok(!keys(steps).includes('license'));
    assert.ok(!keys(steps).includes('transmission'));
    assert.equal(keys(steps).at(-1), 'confirm');
  });

  it('le disponibilità sono obbligatorie solo se si parte dalle guide', () => {
    const later = buildSteps({ entry: 'signup', asksLicensePath: true, availabilityRequired: false });
    const now = buildSteps({ entry: 'signup', asksLicensePath: true, availabilityRequired: true });
    assert.equal(later.find((s) => s.key === 'availability')?.required, false);
    assert.equal(now.find((s) => s.key === 'availability')?.required, true);
  });

  it('un solo riepilogo, ed è l’ultimo passo', () => {
    const steps = buildSteps({ entry: 'signup', asksLicensePath: true, availabilityRequired: true });
    assert.equal(keys(steps).filter((k) => k === 'confirm').length, 1);
    assert.equal(keys(steps).indexOf('confirm'), steps.length - 1);
  });
});

describe('buildSteps · primo accesso', () => {
  it('numero, dati, data di nascita, disponibilità, riepilogo', () => {
    const steps = buildSteps({ entry: 'first-access', availabilityRequired: true });
    assert.deepEqual(keys(steps), ['login-phone', 'name', 'email', 'password', 'birth', 'availability', 'confirm']);
    assert.equal(steps.find((s) => s.key === 'availability')?.required, true);
  });
});

describe('buildSteps · primo accesso, passi saltati', () => {
  it('disponibilità rimandabili fuori dalla fase guide', () => {
    const steps = buildSteps({ entry: 'first-access', availabilityRequired: false });
    assert.equal(steps.find((s) => s.key === 'availability')?.required, false);
  });

  it('niente disponibilità per chi le ha già (le ha scritte l’autoscuola)', () => {
    const steps = buildSteps({ entry: 'first-access', availabilityRequired: false, availabilityDue: false });
    assert.deepEqual(keys(steps), ['login-phone', 'name', 'email', 'password', 'birth', 'confirm']);
  });
});

describe('buildSteps · sessione aperta', () => {
  it('primo accesso normale: nome, email, cellulare, disponibilità, riepilogo', () => {
    const steps = buildSteps({
      entry: 'session',
      serverSteps: [
        { key: 'name', required: true },
        { key: 'email', required: true },
        { key: 'phone', required: true },
        { key: 'availability', required: true },
      ],
    });
    assert.deepEqual(keys(steps), ['name', 'email', 'phone', 'availability', 'confirm']);
  });

  it('un passo solo: niente riepilogo e niente linea', () => {
    const steps = buildSteps({ entry: 'session', serverSteps: [{ key: 'availability', required: false }] });
    assert.deepEqual(keys(steps), ['availability']);
    assert.equal(steps[0].required, false);
    assert.equal(progressOf(steps, 0), null);
  });

  it('la patente diventa due schermate; da sola non ha riepilogo', () => {
    const steps = buildSteps({ entry: 'session', serverSteps: [{ key: 'license', required: true }] });
    assert.deepEqual(keys(steps), ['license', 'transmission']);
  });

  it('patente + disponibilità: un percorso, col riepilogo', () => {
    const steps = buildSteps({
      entry: 'session',
      serverSteps: [
        { key: 'availability', required: false },
        { key: 'license', required: true },
      ],
    });
    // L'ordine è quello del catalogo, non quello della risposta.
    assert.deepEqual(keys(steps), ['license', 'transmission', 'availability', 'confirm']);
  });

  it('gli step che l’app non conosce si saltano', () => {
    const steps = buildSteps({
      entry: 'session',
      serverSteps: [
        { key: 'documenti', required: true },
        { key: 'phone', required: true },
      ],
    });
    assert.deepEqual(keys(steps), ['phone']);
  });

  it('niente da fare = nessun passo', () => {
    assert.deepEqual(buildSteps({ entry: 'session', serverSteps: [] }), []);
  });
});

describe('avanzamento', () => {
  const steps = buildSteps({ entry: 'signup', asksLicensePath: true, availabilityRequired: false });

  it('cresce a ogni schermata ed è pieno all’ultima', () => {
    const values = steps.map((_, i) => progressOf(steps, i) as number);
    for (let i = 1; i < values.length; i += 1) assert.ok(values[i] > values[i - 1]);
    assert.equal(values.at(-1), 1);
  });

  it('patente e cambio contano una posizione ciascuna', () => {
    const license = keys(steps).indexOf('license');
    assert.notEqual(progressOf(steps, license), progressOf(steps, license + 1));
  });
});

describe('rientro', () => {
  const steps = buildSteps({ entry: 'signup', asksLicensePath: true, availabilityRequired: false });
  const done = (...k: FlowStepKey[]) => new Set<FlowStepKey>(k);

  it('riparte dal primo passo non fatto', () => {
    assert.equal(resumeIndex(steps, done()), 0);
    assert.equal(steps[resumeIndex(steps, done('code', 'school', 'name'))].key, 'email');
  });

  it('con tutto fatto si ferma al riepilogo', () => {
    const all = done(...keys(steps));
    assert.equal(steps[resumeIndex(steps, all)].key, 'confirm');
  });

  it('conta i passi che restano, riepilogo escluso', () => {
    assert.equal(remainingSteps(steps, keys(steps).indexOf('license')), 3);
    assert.equal(remainingSteps(steps, keys(steps).indexOf('availability')), 1);
    assert.equal(remainingSteps(steps, steps.length - 1), 0);
  });
});

describe('remainingLabel', () => {
  it('parla italiano', () => {
    assert.equal(remainingLabel(0), '');
    assert.equal(remainingLabel(1), 'Ultimo passo.');
    assert.equal(remainingLabel(2), 'Ultimi due passi.');
    assert.equal(remainingLabel(3), 'Ultimi tre passi.');
    assert.equal(remainingLabel(5), 'Ti mancano cinque passi.');
    assert.equal(remainingLabel(12), 'Ti mancano 12 passi.');
  });
});

describe('pairedWithNext', () => {
  it('solo la patente fa coppia con il cambio', () => {
    const steps = buildSteps({ entry: 'signup', asksLicensePath: true, availabilityRequired: false });
    const k = keys(steps);
    assert.equal(pairedWithNext(steps, k.indexOf('license')), true);
    assert.equal(pairedWithNext(steps, k.indexOf('transmission')), false);
    assert.equal(pairedWithNext(steps, k.indexOf('name')), false);
  });
});

describe('resumePlan · rientro da una bozza', () => {
  const signup = buildSteps({ entry: 'signup', asksLicensePath: true, availabilityRequired: false });
  const at = (key: FlowStepKey) => signup.findIndex((s) => s.key === key);

  it('riapre dal passo dov’era', () => {
    assert.deepEqual(resumePlan(signup, 'phone'), { index: at('phone'), then: null });
  });

  it('la password non si salva: si rifà quella e poi si salta dov’era', () => {
    assert.deepEqual(resumePlan(signup, 'availability', ['password']), { index: at('password'), then: at('availability') });
    // Fermo proprio alla password, o prima: niente salto.
    assert.deepEqual(resumePlan(signup, 'password', ['password']), { index: at('password'), then: null });
    assert.deepEqual(resumePlan(signup, 'email', ['password']), { index: at('email'), then: null });
  });

  it('senza bozza, o con un passo che non c’è più, si parte da capo', () => {
    assert.deepEqual(resumePlan(signup, null), { index: 0, then: null });
    const session = buildSteps({ entry: 'session', serverSteps: [{ key: 'phone', required: true }] });
    assert.deepEqual(resumePlan(session, 'availability'), { index: 0, then: null });
  });
});

describe('REG-837 · disponibilità solo a chi prenoterà dall’app', () => {
  it('registrazione: il passo si salta quando non è dovuto', () => {
    const steps = buildSteps({ entry: 'signup', asksLicensePath: true, availabilityRequired: false, availabilityDue: false });
    assert.equal(keys(steps).includes('availability'), false);
    assert.deepEqual(keys(steps).slice(-3), ['license', 'transmission', 'confirm']);
  });

  it('registrazione: dovuto o server precedente (campo assente) = si chiede come sempre', () => {
    for (const availabilityDue of [true, undefined]) {
      const steps = buildSteps({ entry: 'signup', asksLicensePath: false, availabilityRequired: true, availabilityDue });
      assert.deepEqual(steps.find((s) => s.key === 'availability'), { key: 'availability', required: true });
    }
  });

  it('la patente scelta decide; prima della scelta vale la risposta dell’autoscuola', () => {
    const availability = { due: true, dueByLicense: { B: false, A2: true } };
    assert.equal(signupAvailabilityDue(availability, null), true);
    assert.equal(signupAvailabilityDue(availability, 'B'), false);
    assert.equal(signupAvailabilityDue(availability, 'A2'), true);
    // Patente che il server non elenca: vale la risposta dell'autoscuola.
    assert.equal(signupAvailabilityDue(availability, 'C'), true);
    assert.equal(signupAvailabilityDue({ due: false }, 'B'), false);
  });

  it('server precedente: niente da decidere', () => {
    assert.equal(signupAvailabilityDue(undefined, 'B'), undefined);
    assert.equal(signupAvailabilityDue({}, 'B'), undefined);
  });
});
