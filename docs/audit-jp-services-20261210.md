# Audit JP Services — 10 décembre 2026
- Production Render : 4169663be520a59f6d5c0c931ca888048ba2b728 (PR #9).
- PR #10 : CI 134 réussie ; reprise sans fusion sur cette branche.
- Comparaison : exécutions locales sur PostgreSQL éphémère, 360 et 390 px, contexte Chromium neuf, 150 ms de latence, 200 kB/s en réception, 75 kB/s en émission. Trois essais par largeur et délai de lecture (0 / 2000 ms). Mesure depuis pointerdown jusqu'au décodage et deux trames, pas une mesure matérielle de peinture. Résultats JSON et captures déposés par le workflow Audit isolé.
- Versions officielles : Windows 1.3.23 (EXE) et Android 1.3.25 (APK), source GitHub Releases du dépôt SCOLIA. Aucun lien direct tant que les contrôles indépendants de version, signature et SHA256 n'ont pas réussi. Les sources sont des pages de notes de publication. Les anciens téléchargements SCOLIA sont redirigés avant incrémentation.
- L'entrée Windows 1.2.3 en production est une donnée administrable : le fichier effectivement associé n'a pas été consulté via le compteur ni depuis la base de production. Le tag scolia-owner-v1.2.3 est un canal Console distinct ; il ne prouve pas l'identité du fichier historique. Ne pas distribuer ce fichier sans preuve.
- Les contenus éditoriaux saisis en base (titres de cours, actualités, témoignages, descriptions tierces) restent dans leur langue d'origine ; ne pas inventer de traduction ou de contenu publié. Les textes statiques de l'interface sont localisés FR/EN.
- Ne fusionner ni déployer cette PR. Aucun changement de DNS, secrets ou données de production.
