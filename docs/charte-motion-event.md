# Charte JP Services — famille Motion Event
La vitrine partage les mêmes fichiers locaux Marcellus 400 et Hanken Grotesk 400/600/700 que Motion Event (licences SIL OFL jointes). Les titres éditoriaux utilisent Marcellus ; la navigation, les formulaires, les données et la console conservent une sans-serif lisible. Aucun téléchargement de police sur Google Fonts pendant la compilation ou l'exécution n'est nécessaire.

Palette : bleu de marque #2F5BFF dominant, violet #7B4DFF secondaire, corail #FF4D3D ponctuel sur le liseré de marque ; rouge plus foncé pour les textes et badges afin de préserver le contraste. Le produit SCOLIA et les illustrations historiques conservent leur identité. Les pages de connexion, l'accueil, le pied de page et les surfaces éditoriales partagent cette famille visuelle.

Le mouvement ne bloque aucune action : transition d'entrée courte, animation focale de l'illustration, retour tactile, tiroir mobile accessible et respect du mouvement réduit. Les animations CSS décoratives mises hors écran sont mises en pause. Les parcours, URLs, permissions, données, formulaires et règles métier ne changent pas.

## Validation
- Lint, types et tests unitaires du dépôt.
- Contrôles Playwright en français, à 320/390/1024/1440px ; chargement local des deux fontes, absence de débordement, accès clavier et mouvement réduit.
- La PR est indépendante de la mise à jour du paquet Android (#33) et du chantier sécurité (#31).
- Aucun déploiement de production ni changement de base de données par ce lot.
