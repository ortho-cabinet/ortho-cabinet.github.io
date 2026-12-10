/* Application pour ortho — écrans : salle d'attente, bilan, réglages. */
(function () {
  'use strict';
  const C = window.CALC, D = window.DONNEES;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
  const DEVERROUILLAGE = 3 * 60 * 1000; // le code reste valable 3 minutes après la dernière action

  const etat = { patients: [], r: null, jour: '', visitesJour: [], derniereDate: null, ecran: 'attente', verrou: false };
  const maintenant = () => (window.__horloge ? window.__horloge() : new Date()); // __horloge : essais seulement
  const minuteDe = (m) => m.getHours() * 60 + m.getMinutes();

  async function charger() {
    etat.r = await D.reglages();
    etat.patients = await D.patients();
    etat.jour = C.jourISO(maintenant());
    etat.visitesJour = await D.visites(etat.jour, etat.jour);
    const toutes = await D.toutesVisites();
    etat.derniereDate = toutes.reduce((m, v) => (!m || v.date > m ? v.date : m), null);
  }

  // ---------- Message bref en bas de l'écran (avec « Annuler » possible) ----------
  function message(html, classe, annuler) {
    const c = $('confirm');
    c.className = 'confirm ' + (classe || '');
    $('confirmTexte').innerHTML = html + (annuler ? ' <button class="secondaire" id="mAnnuler">Annuler</button>' : '');
    c.hidden = false;
    clearTimeout(message.t);
    message.t = setTimeout(() => { c.hidden = true; }, annuler ? 10000 : 3500);
    if (annuler) $('mAnnuler').onclick = () => { c.hidden = true; annuler(); };
  }

  // ---------- Salle d'attente ----------
  function dessinerAttente() {
    const m = maintenant(), min = minuteDe(m);
    $('date').textContent = m.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    $('heure').textContent = C.heureDe(m);
    const attendent = etat.visitesJour.filter((v) => !v.passe && !v.retire)
      .sort((a, b) => (a.tArrivee || 0) - (b.tArrivee || 0) || (a.arrivee < b.arrivee ? -1 : 1));
    $('vide').hidden = attendent.length > 0;
    $('liste').innerHTML = attendent.map((v) => {
      const e = C.attenteEnCours(v, min);
      const col = e.avantRdv ? 'vert' : C.couleur(e.minutes, etat.r);
      const info = 'arrivée ' + v.arrivee + (v.rdv ? ' · RDV ' + v.rdv : '');
      const temps = e.avantRdv ? 'en avance<small>avant son RDV</small>' : C.dureeTexte(e.minutes) + '<small>d\'attente</small>';
      return '<div class="patient ' + col + '"><div class="nom"><b>' + esc(v.nom) + '</b><span>' + info + '</span></div>' +
        '<div class="min">' + temps + '</div><button class="passe" data-passe="' + esc(v.id) + '">Passé</button></div>';
    }).join('');
    const b = C.bilanJour(etat.visitesJour, etat.jour, etat.r);
    $('resumeJour').textContent = b.passes
      ? 'Aujourd\'hui : ' + b.passes + ' patient' + (b.passes > 1 ? 's' : '') + ' passé' + (b.passes > 1 ? 's' : '') +
        ' · attente moyenne ' + C.dureeTexte(b.moyenne) + ' · la plus longue ' + C.dureeTexte(b.max)
      : '';
    $('noms').innerHTML = etat.patients.map((p) => '<option value="' + esc(p.nom) + '">').join('');
    majBandeau();
  }

  $('ajout').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (etat.verrou) return;
    const nom = C.joli($('aNom').value);
    $('aMsg').textContent = '';
    if (!nom) { $('aMsg').textContent = 'Tapez le nom du patient.'; $('aNom').focus(); return; }
    etat.verrou = true;
    try {
      const m = maintenant(), jour = C.jourISO(m);
      if (jour !== etat.jour) await charger();
      const k = C.cle(nom);
      let p = etat.patients.find((x) => x.cle === k);
      if (p && etat.visitesJour.some((v) => v.patientId === p.id && !v.passe && !v.retire)) {
        $('aMsg').textContent = p.nom + ' est déjà dans la salle d\'attente.'; return;
      }
      if (!p) { p = { id: D.id(), nom, cle: k, cree: m.getTime() }; await D.garderPatient(p); etat.patients.push(p); }
      const v = { id: D.id(), patientId: p.id, nom: p.nom, date: jour, arrivee: C.heureDe(m), tArrivee: m.getTime(),
        rdv: $('aRdv').value || null, passe: null, tPasse: null, retire: false };
      await D.garderVisite(v);
      etat.visitesJour.push(v); etat.derniereDate = jour;
      $('aNom').value = ''; $('aRdv').value = '';
      message('<b>' + esc(p.nom) + '</b> — arrivée ' + v.arrivee + ' notée');
      dessinerAttente();
    } catch (e) {
      $('aMsg').textContent = 'Le patient n\'a pas été enregistré. Réessayez.';
    } finally { etat.verrou = false; }
  });

  $('liste').addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-passe]');
    if (!b || etat.verrou) return;
    const v = etat.visitesJour.find((x) => x.id === b.dataset.passe);
    if (!v || v.passe) return;
    etat.verrou = true;
    try {
      const m = maintenant();
      v.passe = C.heureDe(m); v.tPasse = m.getTime();
      await D.garderVisite(v);
      const a = C.attente(v);
      dessinerAttente();
      message('<b>' + esc(v.nom) + '</b> — attente ' + C.dureeTexte(a.comptee), '', async () => {
        v.passe = null; v.tPasse = null; await D.garderVisite(v); dessinerAttente(); // toucher par erreur
      });
    } catch (e) {
      v.passe = null; v.tPasse = null;
      message('Non enregistré. Réessayez.', 'info');
    } finally { etat.verrou = false; }
  });

  // ---------- Écrans ----------
  document.querySelectorAll('[data-ecran]').forEach((b) => b.addEventListener('click', () => montrer(b.dataset.ecran)));
  async function montrer(e) {
    if (e === 'regl' && !(await demanderCode())) return;
    etat.ecran = e;
    document.querySelectorAll('[data-ecran]').forEach((b) => b.classList.toggle('actif', b.dataset.ecran === e));
    $('ecranAttente').hidden = e !== 'attente'; $('ecranBilan').hidden = e !== 'bilan'; $('ecranRegl').hidden = e !== 'regl';
    await charger();
    if (e === 'attente') dessinerAttente();
    else if (e === 'bilan') await dessinerBilan();
    else dessinerRegl();
  }

  // ---------- Bilan ----------
  const per = { debut: '', fin: '' };
  function periodes() {
    const j = C.jourISO(maintenant()), s = C.semaineDe(j), sp = C.semaineDe(C.ajouterJours(s.debut, -7));
    const m0 = j.slice(0, 8) + '01';
    const finMois = (d) => C.ajouterJours(C.ajouterJours(d.slice(0, 8) + '28', 4).slice(0, 8) + '01', -1);
    const mp = C.ajouterJours(m0, -1).slice(0, 8) + '01';
    const hier = C.ajouterJours(j, -1);
    return { 'Aujourd\'hui': { debut: j, fin: j }, 'Hier': { debut: hier, fin: hier }, 'Cette semaine': s, 'Semaine dernière': sp,
      'Ce mois': { debut: m0, fin: finMois(m0) }, 'Mois dernier': { debut: mp, fin: finMois(mp) } };
  }
  const attTd = (min) => (min === null ? '<td class="n">—</td>' : '<td class="n"><span class="att ' + C.couleur(min, etat.r) + '">' + C.dureeTexte(min) + '</span></td>');

  async function dessinerBilan() {
    if (!per.debut) { const j = C.jourISO(maintenant()); per.debut = j; per.fin = j; }
    const ps = periodes();
    let h = '<div class="ligne">' + Object.keys(ps).map((k) => '<button class="secondaire' + (ps[k].debut === per.debut && ps[k].fin === per.fin ? ' actif' : '') +
      '" data-per="' + k + '">' + k + '</button>').join('') + '</div>' +
      '<div class="ligne"><label>Du <input type="date" id="bDebut" value="' + per.debut + '"></label><label>au <input type="date" id="bFin" value="' + per.fin + '"></label></div>';
    if (per.debut > per.fin) { $('ecranBilan').innerHTML = h + '<p class="erreur">La date de début est après la date de fin.</p>'; brancherBilan(); return; }
    const vs = await D.visites(per.debut, per.fin);
    const tot = C.bilanPeriode(vs, per.debut, per.fin, etat.r);
    const t = tot.total;
    h += '<div class="chiffres"><div><b>' + t.passes + '</b><span>patients passés</span></div>' +
      '<div><b>' + C.dureeTexte(t.moyenne) + '</b><span>attente moyenne</span></div>' +
      '<div><b>' + C.dureeTexte(t.max) + '</b><span>attente la plus longue</span></div>' +
      '<div><b>' + t.auDela + '</b><span>au-delà de ' + etat.r.rouge + ' min</span></div>' +
      (t.nonPasses ? '<div><b>' + t.nonPasses + '</b><span>jamais passés</span></div>' : '') + '</div>';
    if (per.debut === per.fin) {
      const liste = vs.slice().sort((a, b) => (a.tArrivee || 0) - (b.tArrivee || 0) || (a.arrivee < b.arrivee ? -1 : 1));
      h += '<h3>' + JOURS[C.versDate(per.debut).getDay()] + ' ' + C.dateFr(per.debut) + '</h3>';
      if (!liste.length) h += '<p class="aide">Aucun patient ce jour-là.</p>';
      else {
        h += '<table><tr><th>Patient</th><th>RDV</th><th>Arrivée</th><th>Passé</th><th>Attente</th><th></th></tr>' + liste.map((v) => {
          const a = C.attente(v);
          const plus = a && a.brute !== a.comptee ? '<br><span class="aide">' + C.dureeTexte(a.brute) + ' depuis l\'arrivée</span>' : '';
          return '<tr' + (v.retire ? ' class="retire"' : '') + '><td>' + esc(v.nom) + (v.correction ? ' <span class="note">corrigé</span>' : '') + '</td><td class="n">' + (v.rdv || '—') +
            '</td><td class="n">' + v.arrivee + '</td><td class="n">' + (v.passe || (v.retire ? 'retiré' : 'pas passé')) + '</td>' +
            (a && !v.retire ? attTd(a.comptee).replace('</td>', plus + '</td>') : '<td class="n">—</td>') +
            '<td><button class="lien" data-corriger="' + esc(v.id) + '">Corriger</button></td></tr>';
        }).join('') + '</table>';
      }
    } else if (tot.jours.length) {
      h += '<h3>Jour par jour</h3><table><tr><th>Jour</th><th>Passés</th><th>Attente moyenne</th><th>La plus longue</th><th>Au-delà de ' + etat.r.rouge + ' min</th><th>Jamais passés</th></tr>' +
        tot.jours.map((b) => '<tr><td><button class="lien" data-jour="' + b.date + '">' + JOURS[C.versDate(b.date).getDay()] + ' ' + C.dateFr(b.date) + '</button></td><td class="n">' + b.passes +
          '</td>' + attTd(b.moyenne) + attTd(b.max) + '<td class="n">' + b.auDela + '</td><td class="n">' + (b.nonPasses || '—') + '</td></tr>').join('') + '</table>';
    } else h += '<p class="aide">Aucun patient sur cette période.</p>';
    $('ecranBilan').innerHTML = h;
    brancherBilan(vs);
  }

  function brancherBilan(vs) {
    const ps = periodes();
    $('ecranBilan').querySelectorAll('[data-per]').forEach((b) => b.onclick = () => { Object.assign(per, ps[b.dataset.per]); dessinerBilan(); });
    $('bDebut').onchange = () => { if ($('bDebut').value) { per.debut = $('bDebut').value; dessinerBilan(); } };
    $('bFin').onchange = () => { if ($('bFin').value) { per.fin = $('bFin').value; dessinerBilan(); } };
    $('ecranBilan').querySelectorAll('[data-jour]').forEach((b) => b.onclick = () => { per.debut = per.fin = b.dataset.jour; dessinerBilan(); });
    $('ecranBilan').querySelectorAll('[data-corriger]').forEach((b) => b.onclick = async () => {
      const v = (vs || []).find((x) => x.id === b.dataset.corriger);
      if (!v || !(await demanderCode())) return;
      corriger(v);
    });
  }

  function corriger(v) {
    dialogue('<h2>Corriger — ' + esc(v.nom) + '</h2><p class="aide">' + C.dateFr(v.date) + '. Laissez « Passé » vide si le patient n\'est pas encore passé.</p>' +
      '<label>Nom <input id="cNom" value="' + esc(v.nom) + '"></label>' +
      '<div class="ligne"><label>RDV <input type="time" id="cRdv" value="' + (v.rdv || '') + '"></label>' +
      '<label>Arrivée <input type="time" id="cArr" value="' + v.arrivee + '"></label>' +
      '<label>Passé <input type="time" id="cPas" value="' + (v.passe || '') + '"></label></div>' +
      '<label><input type="checkbox" id="cRet"' + (v.retire ? ' checked' : '') + '> Retirer (ajouté par erreur, ou parti sans être vu) : ne compte plus dans les bilans</label>' +
      '<p class="erreur" id="cErr"></p><div class="actions"><button class="lien" data-fermer>Annuler</button><button class="primaire" id="cOk">Enregistrer</button></div>');
    $('cOk').onclick = async () => {
      const nom = C.joli($('cNom').value), arrivee = $('cArr').value, passe = $('cPas').value || null, rdv = $('cRdv').value || null;
      if (!nom) { $('cErr').textContent = 'Indiquez un nom.'; return; }
      if (!arrivee) { $('cErr').textContent = 'Indiquez l\'heure d\'arrivée.'; return; }
      if (passe && passe < arrivee) { $('cErr').textContent = 'Le passage ne peut pas être avant l\'arrivée.'; return; }
      let patientId = v.patientId;
      if (C.cle(nom) !== C.cle(v.nom)) { // nom corrigé : rattaché au bon patient (créé s'il n'existe pas)
        let p = etat.patients.find((x) => x.cle === C.cle(nom));
        if (!p) { p = { id: D.id(), nom, cle: C.cle(nom), cree: Date.now() }; await D.garderPatient(p); }
        patientId = p.id;
      }
      await D.corrigerVisite(v, { nom, patientId, arrivee, passe, rdv, retire: $('cRet').checked, tPasse: passe === v.passe ? v.tPasse : null });
      fermerDialogue();
      await charger(); await dessinerBilan();
    };
  }

  // ---------- Réglages ----------
  function dessinerRegl() {
    const r = etat.r;
    $('ecranRegl').innerHTML = '<h3>Couleurs de l\'attente</h3><div class="carte"><div class="ligne">' +
      '<label>Orange au-delà de <input type="number" id="rOr" min="1" max="300" style="width:90px" value="' + r.orange + '"> min</label>' +
      '<label>Rouge au-delà de <input type="number" id="rRo" min="2" max="600" style="width:90px" value="' + r.rouge + '"> min</label></div></div>' +
      '<h3>Sauvegarde de chaque jour</h3><div class="carte"><div class="ligne"><label>Proposer la sauvegarde à partir de <input type="time" id="rSauvH" value="' + r.heureSauvegarde + '"></label></div>' +
      '<p class="aide">Les données ne sont gardées que dans cette tablette. Chaque soir, un bandeau propose d\'envoyer la sauvegarde (à vous-même par e-mail, dans Fichiers ou Drive). ' +
      'Elle contient des noms de patients : préférez un dossier à vous plutôt qu\'une messagerie partagée.</p>' +
      '<div class="ligne"><button class="secondaire" id="rSauver">Télécharger une sauvegarde maintenant</button>' +
      '<label class="secondaire">Restaurer une sauvegarde… <input type="file" id="rRestaurer" accept=".json,application/json" hidden></label></div></div>' +
      '<div class="ligne"><button class="primaire" id="rGarder">Enregistrer les réglages</button><span id="rMsg" class="aide"></span></div>' +
      '<h3>Code du responsable</h3><div class="carte"><button class="secondaire" id="rCode">Changer le code</button></div>' +
      '<h3>Tout effacer</h3><div class="carte"><div class="ligne"><input id="rEff" placeholder="Tapez EFFACER" autocomplete="off"><button class="danger" id="rEffOk">Tout effacer</button></div></div>';
    $('rGarder').onclick = async () => {
      const o = Number($('rOr').value), ro = Number($('rRo').value), h = $('rSauvH').value;
      if (!Number.isInteger(o) || !Number.isInteger(ro) || o < 1 || ro <= o || ro > 600) { $('rMsg').className = 'erreur'; $('rMsg').textContent = 'Le rouge doit dépasser l\'orange (minutes entières).'; return; }
      if (!h) { $('rMsg').className = 'erreur'; $('rMsg').textContent = 'Indiquez une heure.'; return; }
      Object.assign(etat.r, { orange: o, rouge: ro, heureSauvegarde: h });
      await D.garderReglages(etat.r);
      $('rMsg').className = 'aide'; $('rMsg').textContent = 'Réglages enregistrés.';
    };
    $('rSauver').onclick = async () => { const f = await fichierSauvegarde(); telecharger(f.nom, f.blob); };
    $('rRestaurer').onchange = async (ev) => {
      const f = ev.target.files[0]; if (!f) return;
      try {
        const s = JSON.parse(await f.text());
        if (!confirm('Remplacer toutes les données de la tablette par cette sauvegarde (du ' + new Date(s.le).toLocaleDateString('fr-FR') + ') ?')) return;
        await D.restaurer(s);
        alert('Sauvegarde restaurée. Le code est celui de la sauvegarde.');
        location.reload();
      } catch (e) { alert(e.message || 'Fichier illisible.'); }
    };
    $('rCode').onclick = async () => { if (await ecranCode('changer')) message('Code changé.'); };
    $('rEffOk').onclick = async () => {
      if ($('rEff').value.trim() !== 'EFFACER') { alert('Tapez EFFACER pour confirmer.'); return; }
      await D.toutEffacer(); location.reload();
    };
  }

  // ---------- Sauvegarde du jour ----------
  async function fichierSauvegarde() {
    const s = await D.sauvegarde();
    const nom = 'salle-attente_sauvegarde_' + C.jourISO(maintenant()) + '.json';
    return { nom, blob: new Blob([JSON.stringify(s)], { type: 'application/json' }) };
  }
  function telecharger(nom, blob) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = nom;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  // Fichier préparé à l'avance : l'iPad n'ouvre le partage que juste après le toucher, sans attente.
  let sauvPrete = null;
  function majBandeau() {
    const du = etat.r && C.sauvegardeDue(etat.r, maintenant(), etat.derniereDate);
    $('bandeau').hidden = !du;
    if (!du) { sauvPrete = null; return; }
    $('bandeau').textContent = '💾 Sauvegarde du jour à envoyer — toucher ici';
    fichierSauvegarde().then((f) => {
      sauvPrete = Object.assign(f, { fichier: typeof File === 'function' ? new File([f.blob], f.nom, { type: 'application/json' }) : null, jusqua: etat.derniereDate });
    }).catch(() => { sauvPrete = null; });
  }
  async function marquerSauve(jusqua) {
    etat.r.derniereSauvegarde = jusqua;
    await D.garderReglages(etat.r);
    majBandeau();
  }
  $('bandeau').addEventListener('click', () => {
    const f = sauvPrete;
    if (!f) { majBandeau(); return; }
    const titre = 'Sauvegarde salle d\'attente du ' + C.dateFr(C.jourISO(maintenant()));
    if (f.fichier && navigator.canShare && navigator.canShare({ files: [f.fichier] })) {
      navigator.share({ files: [f.fichier], title: titre, text: titre })
        .then(() => marquerSauve(f.jusqua))
        .catch((err) => { if (!err || err.name !== 'AbortError') sansPartage(f); });
      return;
    }
    sansPartage(f);
  });
  function sansPartage(f) {
    telecharger(f.nom, f.blob);
    setTimeout(() => {
      dialogue('<h2>Sauvegarde du jour</h2><p class="aide">Le fichier <b>' + esc(f.nom) + '</b> a été enregistré dans les téléchargements de la tablette. ' +
        'Rangez-le ailleurs (e-mail à vous-même, Drive, ordinateur).</p><p class="aide">Est-il bien rangé ?</p>' +
        '<div class="actions"><button class="lien" data-fermer>Pas encore</button><button class="primaire" id="dOk">Oui</button></div>');
      $('dOk').onclick = async () => { fermerDialogue(); await marquerSauve(f.jusqua); };
    }, 800);
  }

  // ---------- Code du responsable ----------
  async function empreinte(code) {
    const o = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('ortho-cabinet:' + code));
    return Array.from(new Uint8Array(o)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  let deverrouilleJusqua = 0;
  ['click', 'input', 'keydown'].forEach((t) => document.addEventListener(t, () => {
    if (deverrouilleJusqua > Date.now()) deverrouilleJusqua = Date.now() + DEVERROUILLAGE;
  }, { passive: true }));
  async function demanderCode() {
    if (deverrouilleJusqua > Date.now()) return true;
    const ok = await ecranCode('entrer');
    if (ok) deverrouilleJusqua = Date.now() + DEVERROUILLAGE;
    return ok;
  }
  let codeEnCours = null;
  function ecranCode(mode) { // 'creer' | 'entrer' | 'changer'
    if (codeEnCours) codeEnCours(false);
    return new Promise((resolve) => {
      const creer = mode !== 'entrer';
      $('codeTitre').textContent = mode === 'creer' ? 'Bienvenue — code du responsable' : mode === 'changer' ? 'Nouveau code' : 'Code du responsable';
      $('codeAide').textContent = mode === 'creer'
        ? 'Ce code protège les corrections et les réglages. L\'assistante n\'en a pas besoin pour la salle d\'attente. 4 caractères au moins.'
        : mode === 'changer' ? '4 caractères au moins.' : '';
      $('code2').hidden = !creer; $('codeAnnuler').hidden = mode === 'creer'; $('codeOublie').hidden = mode !== 'entrer';
      $('code1').value = ''; $('code2').value = ''; $('codeErreur').textContent = '';
      $('codeEcran').hidden = false;
      setTimeout(() => $('code1').focus(), 50);
      const finir = (v) => { codeEnCours = null; $('codeEcran').hidden = true; $('codeForm').onsubmit = null; resolve(v); };
      codeEnCours = finir;
      $('codeAnnuler').onclick = () => finir(false);
      $('codeOublie').onclick = () => { finir(false); oubli(); };
      $('codeForm').onsubmit = async (ev) => {
        ev.preventDefault();
        const a = $('code1').value;
        if (creer) {
          if (a.length < 4) { $('codeErreur').textContent = '4 caractères au moins.'; return; }
          if (a !== $('code2').value) { $('codeErreur').textContent = 'Les deux saisies ne sont pas identiques.'; return; }
          etat.r.code = await empreinte(a);
          if (!etat.r.depuis) etat.r.depuis = C.jourISO(maintenant());
          await D.garderReglages(etat.r);
          finir(true);
        } else if ((await empreinte(a)) === etat.r.code) finir(true);
        else { $('codeErreur').textContent = 'Code incorrect.'; $('code1').value = ''; }
      };
    });
  }
  function oubli() {
    dialogue('<h2>Code oublié</h2><p class="aide">Il n\'existe aucun moyen de le retrouver. La seule solution est de <b>tout effacer</b>, puis de restaurer une sauvegarde.</p>' +
      '<p class="aide">Pour confirmer, tapez <b>EFFACER</b> :</p><input id="dEff" autocomplete="off">' +
      '<div class="actions"><button class="lien" data-fermer>Annuler</button><button class="danger" id="dEffOk">Tout effacer</button></div>');
    $('dEffOk').onclick = async () => { if ($('dEff').value.trim() !== 'EFFACER') return; await D.toutEffacer(); location.reload(); };
  }

  // ---------- Dialogue ----------
  function dialogue(html) {
    $('dialogueCorps').innerHTML = html;
    $('dialogue').hidden = false;
    $('dialogueCorps').querySelectorAll('[data-fermer]').forEach((b) => { b.onclick = fermerDialogue; });
  }
  function fermerDialogue() { $('dialogue').hidden = true; $('dialogueCorps').innerHTML = ''; }

  // ---------- Démarrage ----------
  async function demarrer() {
    await D.ouvrir();
    await charger();
    if (!etat.r.code) await ecranCode('creer');
    dessinerAttente();
    setInterval(async () => {
      const m = maintenant();
      if (C.heureDe(m) === $('heure').textContent && C.jourISO(m) === etat.jour) return;
      if (C.jourISO(m) !== etat.jour) await charger(); // nouveau jour
      if (etat.ecran === 'attente') dessinerAttente(); else { $('heure').textContent = C.heureDe(m); majBandeau(); }
    }, 5000);
  }
  window.APP = { demarrer, _etat: etat, _dessiner: dessinerAttente, _charger: charger };
  demarrer().catch((e) => { document.body.innerHTML = '<p class="vide">Impossible d\'ouvrir les données de la tablette : ' + esc(e.message) + '</p>'; });
})();
