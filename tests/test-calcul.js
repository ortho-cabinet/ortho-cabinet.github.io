const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../calcul.js');

const R = { orange: 15, rouge: 30, heureSauvegarde: '19:00', sauvegardeT: null };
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
  assert.deepEqual(b, { date: '2026-12-10', passes: 3, moyenne: 23, max: 40, auDela: 1, nonPasses: 1, retires: 1, partis: 0, attentePartis: null });
  assert.deepEqual(C.bilanJour([], '2026-12-10', R), { date: '2026-12-10', passes: 0, moyenne: null, max: null, auDela: 0, nonPasses: 0, retires: 0, partis: 0, attentePartis: null });
});

test('bilan d\'une période', () => {
  const vs = [v({ date: '2026-12-07', arrivee: '09:00', passe: '09:40' }), v({ date: '2026-12-08', arrivee: '09:00', passe: '09:10' }),
    v({ date: '2026-12-08', arrivee: '09:00', passe: '09:20' })];
  const p = C.bilanPeriode(vs, '2026-12-07', '2026-12-13', R);
  assert.equal(p.jours.length, 2); // seulement les jours avec des visites
  assert.deepEqual(p.total, { passes: 3, moyenne: 23, max: 40, auDela: 1, nonPasses: 0, retires: 0, partis: 0, attentePartis: null });
});

test('semaine et dates', () => {
  assert.deepEqual(C.semaineDe('2026-12-10'), { debut: '2026-12-07', fin: '2026-12-13' });
  assert.equal(C.ajouterJours('2026-12-31', 1), '2027-01-01');
  assert.equal(C.dateFr('2026-12-10'), '10/12/2026');
  assert.equal(C.dureeTexte(75), '1 h 15');
  assert.equal(C.dureeTexte(40), '40 min');
});

test("bandeau de sauvegarde : d'après l'heure du dernier changement", () => {
  const t = (date, heure) => d(date, heure).getTime();
  assert.equal(C.sauvegardeDue(R, d('2026-12-10', '19:30'), null), false); // aucune donnée
  assert.equal(C.sauvegardeDue(R, d('2026-12-10', '18:00'), t('2026-12-10', '09:00')), false); // pas encore l'heure
  assert.equal(C.sauvegardeDue(R, d('2026-12-10', '19:00'), t('2026-12-10', '09:00')), true);
  const sauve = { ...R, sauvegardeT: t('2026-12-10', '19:05') };
  assert.equal(C.sauvegardeDue(sauve, d('2026-12-10', '19:30'), t('2026-12-10', '18:40')), false);
  assert.equal(C.sauvegardeDue(sauve, d('2026-12-10', '19:30'), t('2026-12-10', '19:20')), true); // passage noté après la sauvegarde
  // veille oubliée : bandeau dès le matin ; sauvegardée le matin, le bandeau revient le soir
  assert.equal(C.sauvegardeDue(R, d('2026-12-11', '08:00'), t('2026-12-10', '18:00')), true);
  const matin = { ...R, sauvegardeT: t('2026-12-11', '09:00') };
  assert.equal(C.sauvegardeDue(matin, d('2026-12-11', '19:10'), t('2026-12-11', '10:00')), true);
  assert.equal(C.sauvegardeDue(matin, d('2026-12-11', '12:00'), t('2026-12-11', '10:00')), false);
});

test('clé des noms : apostrophes et tirets', () => {
  assert.equal(C.cle("O'Neil"), C.cle('O’Neil'));
  assert.equal(C.cle('Ben-Salah'), C.cle('Ben Salah'));
});

test('dernier changement des visites', () => {
  assert.equal(C.dernierChangement([]), null);
  assert.equal(C.dernierChangement([{ tArrivee: 5, tPasse: 9 }, { tArrivee: 7, correction: { le: 12 } }]), 12);
});

test('rendez-vous douteux', () => {
  assert.equal(C.rdvDouteux('14:30', '10:00'), true); // plus de 2 h après l'arrivée
  assert.equal(C.rdvDouteux('11:30', '10:00'), false);
  assert.equal(C.rdvDouteux(null, '10:00'), false);
});

test('vérification d\'une sauvegarde', () => {
  const ok = { application: 'ortho-cabinet', version: 1, patients: [{ id: 'p', nom: 'A', cle: 'a' }],
    visites: [{ id: 'v', patientId: 'p', nom: 'A', date: '2026-12-10', arrivee: '10:00', rdv: null, passe: '10:20', retire: false }],
    reglages: { orange: 15, rouge: 30, heureSauvegarde: '19:00', sauvegardeT: null } };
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

test('patients partis sans être vus', () => {
  const vs = [v({ arrivee: '09:00', passe: '09:20' }), v({ arrivee: '09:00', parti: '09:40' }), v({ arrivee: '09:10', rdv: '09:30', parti: '09:50' })];
  const b = C.bilanJour(vs, '2026-12-10', R);
  assert.equal(b.passes, 1);
  assert.equal(b.moyenne, 20); // les partis ne comptent pas dans l'attente moyenne
  assert.equal(b.nonPasses, 0); // ni dans les « jamais passés »
  assert.equal(b.partis, 2);
  assert.equal(b.attentePartis, 30); // (40 + 20) / 2, depuis le rendez-vous s'il est arrivé en avance
  assert.deepEqual(C.attenteAvantDepart(vs[1]), 40);
  assert.equal(C.attenteAvantDepart(vs[0]), null);
  assert.equal(C.dernierChangement([{ tArrivee: 5, tParti: 20 }]), 20);
  const ok = { application: 'ortho-cabinet', version: 1, patients: [{ id: 'p', nom: 'A', cle: 'a' }],
    visites: [{ id: 'v', patientId: 'p', nom: 'A', date: '2026-12-10', arrivee: '10:00', rdv: null, passe: null, parti: '10:20', retire: false }],
    reglages: { orange: 15, rouge: 30, heureSauvegarde: '19:00', sauvegardeT: null } };
  assert.doesNotThrow(() => C.verifierSauvegarde(ok));
  assert.throws(() => C.verifierSauvegarde({ ...ok, visites: [{ ...ok.visites[0], parti: '10h' }] }));
});

test('alarme : patients qui attendent depuis une heure ou plus', () => {
  const v = (id, arrivee, o = {}) => ({ id, nom: id, arrivee, ...o });
  const liste = [v('a', '09:00'), v('b', '09:01'), v('c', '08:00', { passe: '08:30' }), v('d', '08:00', { parti: '08:40' }), v('e', '08:00', { retire: true }),
    v('f', '08:30', { rdv: '09:30' }), v('g', '08:10')];
  const al = C.alarmes(liste, C.versMinutes('10:00'));
  assert.deepEqual(al.map((x) => [x.visite.id, x.minutes]), [['g', 110], ['a', 60]]); // le plus ancien d'abord ; b : 59 min ; f : compté depuis son rendez-vous
  assert.equal(C.ALARME_MIN, 60);
  assert.deepEqual(C.alarmes(liste, C.versMinutes('09:30')).map((x) => x.visite.id), ['g']);
});
