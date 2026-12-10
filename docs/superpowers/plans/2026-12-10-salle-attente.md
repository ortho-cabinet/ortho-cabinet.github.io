# Salle d'attente — plan
> Exécution inline (superpowers:executing-plans). Spec : `docs/superpowers/specs/2026-12-10-salle-attente-design.md`.

**Architecture :** `calcul.js` (calcul pur, `window.CALC`, essais node), `donnees.js` (IndexedDB `ortho` : `patients`, `visites` index `date`, `reglages`), `app.js` (écrans), `index.html`, `style.css`, `sw.js`, `manifest.webmanifest`, icônes, `serveur.js` (aperçu port 8771).

## Global Constraints
- Seuils par défaut : orange > 15 min, rouge > 30 min. Heure de sauvegarde : 19:00. Code : 4 caractères au moins, SHA-256 salé `ortho-cabinet:`.
- Visite : `{ id, patientId, nom, date, arrivee 'HH:MM', tArrivee, rdv 'HH:MM'|null, passe 'HH:MM'|null, tPasse, retire, correction }`.

## Review Focus
1. Patient arrivé en avance sur son rendez-vous (attente comptée depuis le rendez-vous), rendez-vous sans arrivée en avance.
2. Patient jamais passé (fin de journée, jour suivant) : pas compté dans la moyenne, signalé.
3. Même patient ajouté deux fois, nom avec espaces ou majuscules différentes.
4. Sauvegarde abîmée : refusée sans rien effacer.
5. Bandeau de sauvegarde : jour sans visite, veille oubliée, sauvegarde déjà faite.

### Task 1 : calcul (`calcul.js`, `tests/test-calcul.js`)
`normaliser`, `cle`, `attente(v)`, `attenteEnCours(v, minuteActuelle)`, `couleur(min, r)`, `bilanJour(visites, date)`, `bilanPeriode(visites, debut, fin)`, `sauvegardeDue(r, maintenant, derniereDate)`, `verifierSauvegarde(s)`, utilitaires de dates. `node --test tests` → tout passe.

### Task 2 : écrans et données
Salle d'attente, Bilan (jour / semaine / mois / dates), corrections avec code, Réglages, bandeau de sauvegarde. Vérification dans l'aperçu avec des patients fictifs.

### Task 3 : relecture indépendante, corrections, commit.
