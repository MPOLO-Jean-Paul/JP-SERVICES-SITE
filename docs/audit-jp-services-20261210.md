# Audit JP Services — 10 décembre 2026
- Production Render : 4169663be520a59f6d5c0c931ca888048ba2b728 (PR #9).
- PR #10 : CI 134 réussie ; reprise sans fusion sur cette branche.
- Comparaison : exécutions locales sur PostgreSQL éphémère, 360 et 390 px, contexte Chromium neuf, 150 ms de latence, 200 kB/s en réception, 75 kB/s en émission. Trois essais par largeur et délai de lecture (0 / 2000 ms). Mesure depuis pointerdown jusqu'au décodage et deux trames, pas une mesure matérielle de peinture. Résultats JSON et captures déposés par le workflow Audit isolé.
- Versions officielles : Windows 1.3.23 (EXE) et Android 1.3.25 (APK), source GitHub Releases du dépôt SCOLIA. Lien direct Android autorisé uniquement après réussite des contrôles ; Windows bloqué. Les sources sont des pages de notes de publication. Les anciens téléchargements SCOLIA sont redirigés avant incrémentation.
- L'entrée Windows 1.2.3 en production est une donnée administrable : le fichier effectivement associé n'a pas été consulté via le compteur ni depuis la base de production. Le tag scolia-owner-v1.2.3 est un canal Console distinct ; il ne prouve pas l'identité du fichier historique. Ne pas distribuer ce fichier sans preuve.
- Les contenus éditoriaux saisis en base (titres de cours, actualités, témoignages, descriptions tierces) restent dans leur langue d'origine ; ne pas inventer de traduction ou de contenu publié. Les textes statiques de l'interface sont localisés FR/EN.
- Ne fusionner ni déployer cette PR. Aucun changement de DNS, secrets ou données de production.

## Résultats binaires effectivement obtenus
Run : https://github.com/MPOLO-Jean-Paul/JP-SERVICES-SITE/actions/runs/48572861958
- Windows : SHA-256 45bdd6443828cedefe5cc3dd66a030cb3027a6a6ac3fe5dd6c1727bd666c8747 conforme ; ProductVersion et FileVersion 1.3.23 ; Authenticode NotSigned, aucun signataire. Téléchargement direct interdit.
- Android : SHA-256 5499f185a6e766c65afaaa4219055a4d326dbc44e717f9a0c258546dba0ac871 conforme ; package com.jpservices.scolia ; versionName 1.3.25 ; signature apksigner valide et même certificat SHA-256 e5b5f7fa415411eeac4bf734849024ffcf7f93500c6013839931b02038f58980 que l'APK 1.3.23. Téléchargement direct autorisé pour cet asset exact uniquement.

## Fiche historique publique observée
Lecture de https://jp-services.org/logiciels sans suivre le lien : SCOLIA Pro v1.2.3, Windows 10/11, Gratuit, 126 Mo, mise à jour 7 décembre 2026, compteur affiché 1, libellé « Accéder », route /telecharger/1. Le code détermine « Accéder » lorsqu'un lien externe existe sans fichier local. La destination réelle n'est pas exposée dans le HTML ; aucune requête à /telecharger/1 en production afin de ne pas incrémenter le compteur. Le test isolé reproduit une ancienne fiche et vérifie qu'aucun téléchargement non validé ni compteur artificiel n'est créé.
