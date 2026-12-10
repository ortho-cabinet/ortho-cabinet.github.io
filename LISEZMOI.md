# Application pour ortho — partie 1 : salle d'attente

Application pour tablette, utilisable sans Internet. Les données (noms des patients, heures) restent **dans la tablette**.

## Utilisation
- **Salle d'attente** : taper le nom du patient (les noms déjà vus sont proposés), l'heure du rendez-vous si on la connaît, puis « Ajouter » : l'heure d'arrivée est notée. Quand on l'appelle : **« Passé »** ; s'il est reparti sans être vu : **« Parti »** (il sort de la liste et compte à part dans le bilan). Un toucher par erreur s'annule pendant 10 secondes.
- Couleur de l'attente : vert jusqu'à 15 min, orange jusqu'à 30, rouge au-delà (réglable). Patient arrivé avant son rendez-vous : l'attente compte à partir de l'heure du rendez-vous.
- **Bilan** : aujourd'hui, hier, semaine, mois, dates libres ; « Corriger » (avec le code) pour une heure, un nom, ou retirer un patient ajouté par erreur ou parti sans être vu.
- **⚙ Réglages** (avec le code) : seuils, heure de la sauvegarde, sauvegarde et restauration, code, tout effacer.
- **Sauvegarde** : chaque soir (19:00 par défaut), un bandeau propose d'envoyer le fichier du jour. À ranger dans un endroit à vous : c'est la seule copie hors de la tablette.

## Pour Claude (maintenance)
- Calcul pur : `calcul.js` (essais : `node --test tests`). Données : `donnees.js` (IndexedDB `ortho`). Écrans : `app.js`.
- Aperçu : `node serveur.js` → http://localhost:8771 (ne sert que les fichiers de l'application).
- **Changer `VERSION` dans `sw.js` à chaque modification** : sinon la tablette garde l'ancienne version.
- Données de santé : essais avec des patients fictifs seulement ; aucune donnée réelle ne doit sortir de la tablette.
- À venir (demande du 10/12/2026) : fiches patients (multi-attaches / aligneurs, paiements), séances et actes, rendez-vous et retards, photos, bilans de revenus avec code, dictée (seulement sur l'appareil), messages aux patients, plusieurs tablettes.
