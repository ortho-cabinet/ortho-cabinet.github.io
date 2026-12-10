# Application pour ortho — partie 1 : salle d'attente (description)

Demande du clinicien du 10/12/2026, approuvée le même jour. Les fiches patients, séances, paiements, bilans de revenus,
photos, dictée et messages aux patients viendront ensuite dans la même application.

## Pourquoi
Les patients se plaignent d'attendre trop longtemps et certains ne reviennent plus. Le clinicien veut mesurer le temps
d'attente de chaque patient, chaque jour, pour le faire baisser.

## Cadre
- Une seule tablette pour l'instant (plusieurs plus tard). Page installable, sans Internet, données dans la tablette seulement.
- Données de santé : rien ne sort de la tablette sauf la sauvegarde que le responsable envoie lui-même.
- Rapide et fluide : ajouter un patient = taper le nom + un toucher.

## Salle d'attente
- Champ du nom (noms déjà vus proposés), heure du rendez-vous facultative, bouton « Ajouter » : heure d'arrivée notée d'office.
- Liste des patients qui attendent, une ligne chacun, attente en direct : vert jusqu'à 15 min, orange jusqu'à 30, rouge au-delà (réglables).
- Un seul bouton par patient : **« Passé »** (on l'appelle) → heure de passage notée, le patient quitte la liste.
- Un patient déjà dans la liste n'est pas ajouté deux fois.

## Temps d'attente
- De l'arrivée au passage. Si le patient est arrivé avant l'heure de son rendez-vous, l'attente comptée part de l'heure du rendez-vous ; l'attente depuis l'arrivée est gardée aussi.

## Bilans
- Jour : chaque patient (nom, rendez-vous, arrivée, passage, attente), nombre de patients passés, attente moyenne, plus longue, nombre au-delà du seuil rouge, patients jamais passés.
- Semaine, mois, dates libres : une ligne par jour avec les mêmes chiffres, et le total.

## Code du responsable
- Choisi au premier lancement. Demandé pour corriger une visite (nom, heures, retirer un patient ajouté par erreur ou parti sans être vu) et pour les réglages. Voir les bilans : sans code.

## Sauvegarde de chaque jour
- Bandeau dès l'heure choisie (19:00 par défaut) s'il y a des visites non sauvegardées, et le matin si la veille n'a pas été sauvegardée : un toucher ouvre le partage de la tablette avec le fichier (e-mail, Fichiers, Drive), sinon téléchargement.
- Restauration d'une sauvegarde dans les réglages, contrôlée avant de rien effacer.

## Approches
Une seule raisonnable aujourd'hui : même technique que l'application de pointage (page hors ligne, stockage de la tablette), déjà éprouvée. Écartées : serveur ou hébergement en ligne (données de santé, plusieurs appareils pas encore nécessaires).
