const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../calcul.js');

const R = { orange: 15, rouge: 30, heureSauvegarde: '19:00', derniereSauvegarde: null };
let n = 0;
const v = (o) => ({ id: 'v' + (++n), patientId: 'p', nom: 'Patient', date: '2026-12-10', arrivee: '10:00', rdv: null, passe: null, retire: false, ...o });
const d = (date, heure = '12:00') => { const [a, m, j] = date.split('-').map(Number); const [h, mi] = heure.split(':').map(Number); return new Date(a, m - 1, j, h, mi); };

test('normaliser et clé des noms', () => {
  assert.equal(C.normaliser('  Amina   BENALI '), 'Amina BENALI');
  assert.equal(C.cle(' amina  benali'), C.cle('Amina Benali'));
  assert.equal(C.cle('Élodie'), C.cle('elodie'));
});

test('attente : depuis l\'arrivée, ou depuis le rendez-vous si arrivé en avance', () => {
  assert.equal(C.attente(v({})), null);
  assert.deepEqual(C.attente(v({ arrivee: '10:00', passe: '10:25' })), { comptee: 25, brute: 25 });
  assert.deepEqual(C.attente(v({ arrivee: '10:00', rdv: '10:30', passe: '10:40' })), { comptee: 10, brute: 40 });
  assert.deepEqual(C.attente(v({ arrivee: '10:40', rdv: '10:30', passe: '11:00' })), { comptee: 20, brute: 20 });
  assert.deepEqual(C.attente(v({ arrivee: '10:00', rdv: '10:30', passe: '10:20' })), { comptee: 0, brute: 20 });
});

test('attente en cours', () => {
  assert.deepEqual(C.attenteEnCours(v({ arrivee: '10:00' }), 10 * 60 + 12), { minutes: 12, avantRdv: false });
  assert.deepEqual(C.attenteEnCours(v({ arrivee: '10:00', rdv: '10:30' }), 10 * 60 + 12), { minutes: 0, avantRdv: true });
  assert.deepEqual(C.attenteEnCours(v({ arrivee: '10:00', rdv: '10:30' }), 10 * 60 + 45), { minutes: 15, avantRdv: false });
});

test('couleur selon les seuils', () => {
  assert.equal(C.couleur(15, R), 'vert');
  assert.equal(C.couleur(16, R), 'orange');
  assert.equal(C.couleur(30, R), 'orange');
  assert.equal(C.couleur(31, R), 'rouge');
});

test('bilan du jour', () => {
  const vs = [v({ arrivee: '09:00', passe: '09:10' }), v({ arrivee: '09:05', passe: '09:45' }), v({ arrivee: '10:00', rdv: '10:30', passe: '10:50' }),
    v({ arrivee: '11:00' }), v({ arrivee: '11:10', retire: true }), v({ date: '2026-12-09', arrivee: '09:00', passe: '10:00' })];
  const b = C.bilanJour(vs, '2026-12-10', R);
  assert.deepEqual(b, { date: '2026-12-10', passes: 3, moyenne: 23, max: 40, auDela: 1, nonPasses: 1, retires: 1 });
  assert.deepEqual(C.bilanJour([], '2026-12-10', R), { date: '2026-12-10', passes: 0, moyenne: null, max: null, auDela: 0, nonPasses: 0, retires: 0 });
});

test('bilan d\'une période', () => {
  const vs = [v({ date: '2026-12-07', arrivee: '09:00', passe: '09:40' }), v({ date: '2026-12-08', arrivee: '09:00', passe: '09:10' }),
    v({ date: '2026-12-08', arrivee: '09:00', passe: '09:20' })];
  const p = C.bilanPeriode(vs, '2026-12-07', '2026-12-13', R);
  assert.equal(p.jours.length, 2); // seulement les jours avec des visites
  assert.deepEqual(p.total, { passes: 3, moyenne: 23, max: 40, auDela: 1, nonPasses: 0, retires: 0 });
});

test('semaine et dates', () => {
  assert.deepEqual(C.semaineDe('2026-12-10'), { debut: '2026-12-07', fin: '2026-12-13' });
  assert.equal(C.ajouterJours('2026-12-31', 1), '2027-01-01');
  assert.equal(C.dateFr('2026-12-10'), '10/12/2026');
  assert.equal(C.dureeTexte(75), '1 h 15');
  assert.equal(C.dureeTexte(40), '40 min');
});

test('bandeau de sauvegarde', () => {
  assert.equal(C.sauvegardeDue(R, d('2026-12-10', '19:30'), null), false); // aucune visite
  assert.equal(C.sauvegardeDue(R, d('2026-12-10', '18:00'), '2026-12-10'), false); // pas encore l'heure
  assert.equal(C.sauvegardeDue(R, d('2026-12-10', '19:00'), '2026-12-10'), true);
  assert.equal(C.sauvegardeDue({ ...R, derniereSauvegarde: '2026-12-10' }, d('2026-12-10', '19:30'), '2026-12-10'), false);
  assert.equal(C.sauvegardeDue({ ...R, derniereSauvegarde: '2026-12-08' }, d('2026-12-10', '08:00'), '2026-12-09'), true); // veille oubliée
  assert.equal(C.sauvegardeDue({ ...R, derniereSauvegarde: '2026-12-09' }, d('2026-12-10', '08:00'), '2026-12-09'), false);
});

test('vérification d\'une sauvegarde', () => {
  const ok = { application: 'ortho-cabinet', version: 1, patients: [{ id: 'p', nom: 'A', cle: 'a' }],
    visites: [{ id: 'v', patientId: 'p', nom: 'A', date: '2026-12-10', arrivee: '10:00', rdv: null, passe: '10:20', retire: false }],
    reglages: { orange: 15, rouge: 30, heureSauvegarde: '19:00', derniereSauvegarde: null } };
  assert.doesNotThrow(() => C.verifierSauvegarde(ok));
  assert.throws(() => C.verifierSauvegarde({ ...ok, application: 'pointage-cabinet' }));
  assert.throws(() => C.verifierSauvegarde({ ...ok, visites: [{ ...ok.visites[0], arrivee: '10h' }] }));
  assert.throws(() => C.verifierSauvegarde({ ...ok, visites: [{ ...ok.visites[0], passe: '9:5' }] }));
  assert.throws(() => C.verifierSauvegarde({ ...ok, reglages: { ...ok.reglages, rouge: 10 } })); // rouge doit dépasser orange
  assert.throws(() => C.verifierSauvegarde({ ...ok, patients: 'x' }));
});

test('nom présenté proprement', () => {
  assert.equal(C.joli('  omar   tazi '), 'Omar Tazi');
  assert.equal(C.joli('RAYAN EL IDRISSI'), 'Rayan El Idrissi');
  assert.equal(C.joli('lina ben-salah'), 'Lina Ben-Salah');
  assert.equal(C.joli("o'neil mcKay"), "o'neil mcKay"); // casse mélangée : gardée telle quelle
  assert.equal(C.joli('élodie'), 'Élodie');
});
