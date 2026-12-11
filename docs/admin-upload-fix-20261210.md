# Correctif téléversements — 10 décembre 2026
Erreur Render 282210712 observée deux fois : Body exceeded 1 MB limit.
Transport Next Server Actions borné à 8 MiB ; marge d'encodage, enveloppe cliente 7 MiB.
Images jusqu'à 20 MiB en entrée client, optimisées si >1,5 MiB avec canvas WebP ; limites serveur image 5 MiB / logo 2 MiB. Fichiers logiciels : 7 MiB maximum via formulaire (lien externe au-delà). Ce compromis évite un plafond global de 60 MiB sur l'hébergement gratuit. Aucun changement des fichiers ou données existants.
Les actions actualités et équipe conservent les anciens médias jusqu'à la réussite de l'écriture en base ; les nouveaux fichiers sont nettoyés si l'écriture échoue. Messages explicites, validations, conservation des champs.
Tests en PostgreSQL éphémère, images synthétiques >1 MiB, refus de fichier invalide.
