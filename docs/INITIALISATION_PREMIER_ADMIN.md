# Initialisation du premier administrateur

La route publique `/admin/initialisation` est réservée à l'activation initiale. Elle ne crée pas de nouvel utilisateur et ne change aucun mot de passe : elle promeut uniquement le compte existant dont l'adresse correspond exactement à `JP_ADMIN_SETUP_EMAIL`.

## Configuration temporaire sur l'hébergement

La version initiale embarque déjà un code aléatoire temporaire dont seule l'empreinte SHA-256 figure dans le code source. Il est associé au compte `contact@jp-services.org` et expire le 7 décembre 2026 à 05 h 50 (heure de Lubumbashi). La page est donc utilisable dès le déploiement, sans migration SQL.

Pour remplacer ce code ou prolonger une opération autorisée, les variables suivantes peuvent être définies dans le fichier d'environnement privé du site (jamais dans Git) :

- `JP_ADMIN_SETUP_EMAIL` : adresse du compte existant à promouvoir.
- `JP_ADMIN_SETUP_CODE_HASH` : empreinte SHA-256 hexadécimale du code d'activation.
- `JP_ADMIN_SETUP_EXPIRES_AT` : date ISO 8601 avec fuseau, par exemple `2026-12-07T05:50:00+02:00`.

Le code brut ne figure jamais dans le dépôt, un fichier public, une URL ou un journal. Après activation, retirer les variables de configuration si elles ont été définies. La page se ferme automatiquement dès qu'un compte administrateur existe.

## Protections

- Code comparé en temps constant après empreinte SHA-256.
- Expiration obligatoire.
- Limitation à cinq tentatives par adresse IP sur 30 minutes.
- Jeton CSRF et contrôle d'origine.
- Transaction SQL et verrouillage du compte cible.
- Vérification qu'aucun administrateur n'existe déjà.
- Activation du seul compte existant configuré ; mot de passe inchangé.
- En-têtes empêchant la mise en cache et l'indexation.

## Procédure après activation

Se connecter par la page habituelle `/connexion` avec l'adresse et le mot de passe déjà associés au compte, puis ouvrir `/admin`. Supprimer immédiatement les variables temporaires de l'environnement de production.

La page d'initialisation ne constitue pas un second facteur d'authentification : elle est une procédure ponctuelle de première activation, et non une méthode de connexion quotidienne.
