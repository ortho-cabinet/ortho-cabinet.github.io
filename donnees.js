/* Application pour ortho — enregistrement dans la tablette (IndexedDB). Rien ne sort de l'appareil. */
(function () {
  'use strict';
  const NOM = 'ortho', VERSION = 1;
  const MAGASINS = ['patients', 'visites', 'reglages'];
  let base = null;

  function req(r) { return new Promise((ok, ko) => { r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); }); }
  function fin(tx) { return new Promise((ok, ko) => { tx.oncomplete = () => ok(); tx.onerror = () => ko(tx.error); tx.onabort = () => ko(tx.error); }); }
  function magasin(nom, mode) { return base.transaction(nom, mode).objectStore(nom); }

  async function ouvrir() {
    if (base) return base;
    const r = indexedDB.open(NOM, VERSION);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains('patients')) db.createObjectStore('patients', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('visites')) db.createObjectStore('visites', { keyPath: 'id' }).createIndex('date', 'date');
      if (!db.objectStoreNames.contains('reglages')) db.createObjectStore('reglages');
    };
    base = await req(r);
    // Demande à la tablette de ne pas effacer ces données pour faire de la place.
    try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) { /* sans effet */ }
    return base;
  }

  const tous = (nom) => req(magasin(nom, 'readonly').getAll());
  const garder = (nom, objet) => req(magasin(nom, 'readwrite').put(objet));
  const id = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

  async function visites(debut, finJour) {
    return req(magasin('visites', 'readonly').index('date').getAll(IDBKeyRange.bound(debut, finJour)));
  }

  // Correction d'une visite par le responsable : l'état d'avant est gardé (une seule fois, le tout premier).
  async function corrigerVisite(v, changements) {
    const avant = v.correction ? v.correction.avant : { nom: v.nom, arrivee: v.arrivee, rdv: v.rdv, passe: v.passe, parti: v.parti || null, retire: v.retire };
    const n = Object.assign({}, v, changements, { correction: { le: Date.now(), avant } });
    await garder('visites', n);
    return n;
  }

  const DEFAUT = { orange: 15, rouge: 30, heureSauvegarde: '19:00', sauvegardeT: null, code: null, sel: null, depuis: null };
  async function reglages() {
    const r = await req(magasin('reglages', 'readonly').get('r'));
    return Object.assign({}, DEFAUT, r || {});
  }
  const garderReglages = (r) => req(magasin('reglages', 'readwrite').put(r, 'r'));

  async function sauvegarde() {
    const s = { application: 'ortho-cabinet', version: 1, le: new Date().toISOString() };
    s.patients = await tous('patients');
    s.visites = await tous('visites');
    s.reglages = await reglages();
    delete s.reglages.code; delete s.reglages.sel; // le code de la tablette ne quitte jamais la tablette
    return s;
  }

  async function restaurer(s) {
    window.CALC.verifierSauvegarde(s); // tout est contrôlé avant d'effacer quoi que ce soit
    const actuel = await reglages(); // le code actuel de la tablette est gardé (jamais celui d'un fichier)
    const tx = base.transaction(MAGASINS, 'readwrite');
    const termine = fin(tx);
    try {
      for (const m of MAGASINS) tx.objectStore(m).clear();
      for (const p of s.patients) tx.objectStore('patients').put(p);
      for (const v of s.visites) tx.objectStore('visites').put(v);
      tx.objectStore('reglages').put(Object.assign({}, DEFAUT, s.reglages, { code: actuel.code, sel: actuel.sel, depuis: actuel.depuis || s.reglages.depuis || null }), 'r');
    } catch (e) {
      tx.abort(); // rien n'est effacé
      await termine.catch(() => {});
      throw e;
    }
    await termine;
  }

  async function toutEffacer() {
    const tx = base.transaction(MAGASINS, 'readwrite');
    for (const m of MAGASINS) tx.objectStore(m).clear();
    await fin(tx);
  }

  window.DONNEES = {
    ouvrir, id,
    patients: () => tous('patients'), garderPatient: (p) => garder('patients', p),
    visites, toutesVisites: () => tous('visites'), garderVisite: (v) => garder('visites', v), corrigerVisite,
    reglages, garderReglages, sauvegarde, restaurer, toutEffacer,
  };
})();
