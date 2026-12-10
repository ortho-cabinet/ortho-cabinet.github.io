/* Application pour ortho — calcul pur (aucun accès à l'écran ni au stockage).
   Utilisé par la page (window.CALC) et par les essais sous node. */
(function (racine) {
  'use strict';

  const deux = (n) => String(n).padStart(2, '0');
  function jourISO(date) { return date.getFullYear() + '-' + deux(date.getMonth() + 1) + '-' + deux(date.getDate()); }
  function heureDe(date) { return deux(date.getHours()) + ':' + deux(date.getMinutes()); }
  // Date locale à midi : aucun souci de changement d'heure en ajoutant des jours.
  function versDate(iso) { const [a, m, j] = iso.split('-').map(Number); return new Date(a, m - 1, j, 12); }
  function ajouterJours(iso, n) { const d = versDate(iso); d.setDate(d.getDate() + n); return jourISO(d); }
  function versMinutes(hhmm) { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; }
  function dateFr(iso) { const [a, m, j] = iso.split('-'); return j + '/' + m + '/' + a; }
  function dureeTexte(min) {
    if (min === null || min === undefined) return '—';
    if (min < 60) return min + ' min';
    return Math.floor(min / 60) + ' h' + (min % 60 ? ' ' + deux(min % 60) : '');
  }
  function semaineDe(iso) {
    const jour = versDate(iso).getDay(); // 0 = dimanche
    const debut = ajouterJours(iso, -((jour + 6) % 7));
    return { debut, fin: ajouterJours(debut, 6) };
  }

  // Noms : espaces en trop retirés ; clé de comparaison sans majuscules ni accents.
  function normaliser(nom) { return String(nom).trim().replace(/\s+/g, ' '); }
  // Nom tapé tout en minuscules ou tout en majuscules : majuscule au début de chaque mot (et après un tiret).
  function joli(nom) {
    const n = normaliser(nom);
    if (n !== n.toLowerCase() && n !== n.toUpperCase()) return n;
    return n.toLowerCase().replace(/(^|[\s-])(\S)/g, (t, sep, c) => sep + c.toUpperCase());
  }
  function cle(nom) { return normaliser(nom).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }

  // Début de l'attente comptée : l'heure du rendez-vous si le patient est arrivé en avance.
  function debutCompte(v) { const a = versMinutes(v.arrivee); return v.rdv ? Math.max(a, versMinutes(v.rdv)) : a; }

  function attente(v) {
    if (!v.passe) return null;
    const p = versMinutes(v.passe);
    return { comptee: Math.max(0, p - debutCompte(v)), brute: Math.max(0, p - versMinutes(v.arrivee)) };
  }

  function attenteEnCours(v, minuteActuelle) {
    const debut = debutCompte(v);
    if (minuteActuelle < debut) return { minutes: 0, avantRdv: true };
    return { minutes: minuteActuelle - debut, avantRdv: false };
  }

  function couleur(min, r) { return min > r.rouge ? 'rouge' : min > r.orange ? 'orange' : 'vert'; }

  function chiffres(liste, r) {
    const valides = liste.filter((v) => !v.retire);
    const att = valides.map(attente).filter(Boolean).map((a) => a.comptee);
    return {
      passes: att.length,
      moyenne: att.length ? Math.round(att.reduce((s, x) => s + x, 0) / att.length) : null,
      max: att.length ? Math.max(...att) : null,
      auDela: att.filter((x) => x > r.rouge).length,
      nonPasses: valides.filter((v) => !v.passe).length,
      retires: liste.filter((v) => v.retire).length,
    };
  }

  function bilanJour(visites, date, r) {
    return Object.assign({ date }, chiffres(visites.filter((v) => v.date === date), r));
  }

  // Une ligne par jour qui a des visites, et le total de la période.
  function bilanPeriode(visites, debut, fin, r) {
    const dans = visites.filter((v) => v.date >= debut && v.date <= fin);
    const dates = Array.from(new Set(dans.map((v) => v.date))).sort();
    return { jours: dates.map((dt) => bilanJour(dans, dt, r)), total: chiffres(dans, r) };
  }

  // Bandeau de sauvegarde : des visites non sauvegardées, et l'heure du soir passée (ou une journée d'avant oubliée).
  function sauvegardeDue(r, maintenant, derniereDate) {
    if (!derniereDate) return false;
    if (r.derniereSauvegarde && r.derniereSauvegarde >= derniereDate) return false;
    const aujourdHui = jourISO(maintenant);
    if (derniereDate < aujourdHui) return true;
    return heureDe(maintenant) >= r.heureSauvegarde;
  }

  // Contrôle complet d'un fichier de sauvegarde avant de toucher aux données (lance une erreur sinon).
  function verifierSauvegarde(s) {
    const non = (pourquoi) => { throw new Error("Ce fichier n'est pas une sauvegarde valable de la salle d'attente (" + pourquoi + ')'); };
    const JOUR = /^\d{4}-\d\d-\d\d$/, HEURE = /^([01]\d|2[0-3]):[0-5]\d$/;
    const texte = (x) => typeof x === 'string' && x.length > 0;
    const heureOuRien = (x) => x === null || x === undefined || HEURE.test(x);
    if (!s || typeof s !== 'object' || s.application !== 'ortho-cabinet' || s.version !== 1) non('en-tête');
    if (!Array.isArray(s.patients) || !Array.isArray(s.visites)) non('listes');
    for (const p of s.patients) if (!p || !texte(p.id) || !texte(p.nom)) non('patient');
    for (const v of s.visites) {
      if (!v || !texte(v.id) || !texte(v.patientId) || !texte(v.nom) || !JOUR.test(v.date) || !HEURE.test(v.arrivee) ||
        !heureOuRien(v.rdv) || !heureOuRien(v.passe)) non('visite');
    }
    const r = s.reglages;
    if (!r || typeof r !== 'object' || !Number.isInteger(r.orange) || !Number.isInteger(r.rouge) || r.orange < 1 || r.rouge <= r.orange ||
      r.rouge > 600 || !HEURE.test(r.heureSauvegarde) || !(r.derniereSauvegarde === null || r.derniereSauvegarde === undefined || JOUR.test(r.derniereSauvegarde))) non('réglages');
  }

  const CALC = {
    jourISO, heureDe, versDate, ajouterJours, versMinutes, dateFr, dureeTexte, semaineDe,
    normaliser, joli, cle, attente, attenteEnCours, couleur, bilanJour, bilanPeriode, sauvegardeDue, verifierSauvegarde,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = CALC;
  else racine.CALC = CALC;
})(typeof window !== 'undefined' ? window : globalThis);
