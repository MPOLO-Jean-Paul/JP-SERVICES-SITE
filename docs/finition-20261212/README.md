# Finition visuelle JP Services

Point de départ : [ff96f86](https://github.com/MPOLO-Jean-Paul/JP-SERVICES-SITE/commit/ff96f86745c2177f42d8f6e3911fed0081dab9e2), publié à la suite de la PR #22.

| Page | Avant | Après |
| --- | --- | --- |
| Accueil | L’illustration était recouverte de trois cartes animées imitant la progression, une session et un exercice. Les raccourcis étaient numérotés. | L’illustration et les raccourcis restent visibles. Les cartes, numéros décoratifs et effets superposés ont été supprimés. |
| Services | Le titre était centré au-dessus d’une rangée d’avatars déjà repris dans les fiches. Le sommaire pouvait masquer les derniers liens sur ordinateur. | Titre, action de devis et fiches alignés. Les sept liens tiennent sur ordinateur. Le sommaire mobile indique qu’il défile. |
| Contact | Une illustration et deux encadrés séparaient l’introduction du formulaire. Les conseils étaient répétés sous les coordonnées. | Le bouton mène directement au formulaire. Les indications utiles sont près des champs et les coordonnées tiennent dans un seul encadré. |
| Connexion et Inscription | Plusieurs feuilles se disputaient l’arrière-plan, la largeur de carte et les espacements. Deux repères graphiques se superposaient à l’inscription. | Une source de style pour la carte, le fond et les champs. La progression d’inscription et les liens juridiques restent visibles. |

[Comparaison à 390 px](390.webp) · [Comparaison à 1440 px](1440.webp)

Les colonnes de gauche montrent le site public. Les colonnes de droite montrent la compilation locale avec un catalogue et des réglages fictifs. Le bandeau d’annonce et l’absence de l’intégration Google dans l’aperçu tiennent à ces réglages.

Les sept pages ont été capturées à 360, 390 et 1440 px dans Chromium, sans débordement horizontal. La [suite d’audit](../../tests/e2e/site-audit.spec.ts) vérifie aussi la navigation clavier, le texte à 200 %, les thèmes et langues testés, la visibilité des sept liens sur ordinateur et les parcours de devis. Les [tests publics ciblés](../../tests/e2e/public.spec.ts) vérifient notamment le mouvement réduit et les raccourcis. Les captures mobiles sont émulées.
