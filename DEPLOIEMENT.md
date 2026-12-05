# Mise en production

Le site est une application **Next.js 16** (TypeScript) avec une base **PostgreSQL**. Il n’y a plus de PHP ni de MySQL. Deux hébergements sont prêts et testés :

| | **A. Render** (recommandé) | **B. Cloudflare Workers** |
|---|---|---|
| Application | Service web Node.js 22 | Worker (adaptateur OpenNext) |
| Base de données | Render PostgreSQL, créée par le Blueprint | PostgreSQL externe (Neon, Render…) via Cloudflare Hyperdrive |
| Fichiers téléversés | Cloudflare R2 | Cloudflare R2 |
| Mise en place | Un clic avec `render.yaml` | `pnpm cf:deploy` |
| Coût indicatif | Web Starter + Postgres Basic | Workers Paid (le plan gratuit limite le calcul à 10 ms par requête, insuffisant pour le rendu des pages et le hachage des mots de passe) |

Dans les deux cas, le site répond sur le domaine officiel **`jp-services.org`** (DNS, HTTPS et CDN sur Cloudflare, voir section 4) et les fichiers sont stockés sur R2.

## 1. Préparer Cloudflare R2 (fichiers)

1. Tableau de bord Cloudflare → **R2** → créer le bucket `jp-services-uploads`.
2. **R2 → Gérer les jetons d’API** → créer un jeton « Lecture et écriture d’objets » limité à ce bucket.
3. Notez `S3_ENDPOINT` (`https://<ID_COMPTE>.r2.cloudflarestorage.com`), `S3_ACCESS_KEY_ID` et `S3_SECRET_ACCESS_KEY`.

Le bucket reste privé : le site sert lui-même les fichiers par la route `/uploads/…`.

Pour transférer les médias historiques (actualités) vers R2, une seule fois :

```bash
S3_ENDPOINT=… S3_ACCESS_KEY_ID=… S3_SECRET_ACCESS_KEY=… S3_BUCKET=jp-services-uploads pnpm storage:upload-r2
```

Copiez d’abord dans `uploads/logiciels/` les fichiers de logiciels de l’ancien serveur, s’il y en avait.

## 2. Option A : Render

1. Poussez le dépôt sur GitHub, branche `main`.
2. Render → **New → Blueprint** → choisissez le dépôt. Render lit `render.yaml` et crée :
   - le service web `jp-services` (région Francfort) ;
   - la base PostgreSQL 16 `jp-services-db`, reliée automatiquement par `DATABASE_URL` ;
   - un `APP_SECRET` aléatoire.
3. Renseignez les variables demandées : les clés R2, le SMTP et, si besoin, `NEXT_PUBLIC_GOOGLE_CLIENT_ID`. `APP_URL` vaut déjà `https://jp-services.org`.
4. Au démarrage, `pnpm db:migrate` crée les tables, puis le serveur démarre. La sonde `/api/health` vérifie la base.
5. Configurez une [activation administrateur par code](#activation-et-récupération-administrateur).

6. Domaine : `jp-services.org` et `www.jp-services.org` sont déclarés dans `render.yaml` ; il reste à créer les enregistrements DNS (section 4).

Le plan gratuit de Render existe mais met le site en veille après 15 minutes et sa base PostgreSQL gratuite expire après 30 jours. Pour un site professionnel, gardez les plans du Blueprint, ou utilisez une base Neon gratuite en remplaçant `DATABASE_URL`.

## 3. Option B : Cloudflare Workers

1. Créez une base PostgreSQL (par exemple Neon, région Europe) et notez son URL.
2. Créez la liaison Hyperdrive et reportez son identifiant dans `wrangler.jsonc` :

```bash
npx wrangler hyperdrive create jp-services-db --connection-string="postgres://…"
```

3. Ajoutez les secrets :

```bash
npx wrangler secret put APP_URL
npx wrangler secret put APP_SECRET        # openssl rand -base64 48
npx wrangler secret put S3_ENDPOINT
npx wrangler secret put S3_ACCESS_KEY_ID
npx wrangler secret put S3_SECRET_ACCESS_KEY
npx wrangler secret put SMTP_HOST         # et SMTP_USERNAME, SMTP_PASSWORD, SMTP_FROM_ADDRESS
```

4. Appliquez les migrations depuis votre poste, puis déployez :

```bash
DATABASE_URL="postgres://…" pnpm db:migrate
DATABASE_URL="postgres://…" pnpm db:seed
pnpm cf:deploy
```

5. Domaine : `wrangler.jsonc` déclare `jp-services.org` et `www.jp-services.org` comme domaines personnalisés ; `pnpm cf:deploy` crée les enregistrements DNS et le certificat (section 4).

`pnpm cf:preview` lance le Worker en local (workerd) avec les valeurs de `.dev.vars`.

## 4. Domaine officiel : jp-services.org

Le domaine est déjà inscrit dans la configuration : `APP_URL=https://jp-services.org` (Render et Cloudflare), domaines déclarés dans `render.yaml` et `wrangler.jsonc`, redirection permanente de `www.jp-services.org` vers `jp-services.org` dans `next.config.ts`. Il reste uniquement le DNS.

### 4.1 Placer le DNS du domaine sur Cloudflare (une seule fois)

1. Cloudflare → **Ajouter un domaine** → `jp-services.org` (plan Free suffisant).
2. Cloudflare importe les enregistrements existants. **Vérifiez que les enregistrements de messagerie sont présents** (`MX`, et les `TXT` SPF / DKIM / DMARC) : sans eux, les adresses e-mail `@jp-services.org` cessent de fonctionner.
3. Chez le bureau d’enregistrement du domaine, remplacez les serveurs de noms par les deux serveurs indiqués par Cloudflare. La bascule prend de quelques minutes à 24 h.
4. **SSL/TLS** → mode **Full (strict)**. N’utilisez jamais le mode « Flexible » (boucles de redirection).

### 4.2 Avec Render (option A)

Supprimez d’abord les anciens enregistrements `A` / `AAAA` / `CNAME` de `jp-services.org` et `www` qui pointaient vers l’ancien hébergement PHP, puis créez :

| Type | Nom | Cible | Proxy |
|---|---|---|---|
| `CNAME` | `@` | `jp-services.onrender.com` | DNS uniquement (nuage gris) |
| `CNAME` | `www` | `jp-services.onrender.com` | DNS uniquement (nuage gris) |

Utilisez l’adresse `….onrender.com` exacte affichée par Render (**Settings → Custom Domains**). Cloudflare accepte un `CNAME` à la racine grâce à l’aplatissement CNAME. Cliquez ensuite sur **Verify** dans Render : le certificat HTTPS est émis automatiquement en quelques minutes.

### 4.3 Avec Cloudflare Workers (option B)

Supprimez les anciens enregistrements `@` et `www`, puis lancez `pnpm cf:deploy` : Cloudflare crée lui-même les enregistrements et le certificat des deux domaines personnalisés.

### 4.4 Vérifications

```bash
curl -I https://jp-services.org/api/health      # 200
curl -I https://www.jp-services.org/formations  # 308 → https://jp-services.org/formations
curl -I https://jp-services.org/contact.php     # 308 → /contact (anciennes adresses PHP)
```

- **Google** : ajoutez `https://jp-services.org` aux origines JavaScript autorisées du client OAuth, puis déclarez le domaine dans Google Search Console.
- **E-mails** : le site envoie depuis `contact@jp-services.org` (`SMTP_FROM_ADDRESS`) et y reçoit les notifications internes (`ADMIN_NOTIFICATION_EMAIL`). Utilisez le serveur SMTP du fournisseur de cette boîte, autorisé par les enregistrements SPF et DKIM du domaine, sinon les messages partent en indésirables.
- **Coordonnées affichées** : l’adresse de contact publique se modifie dans **Administration → Paramètres**.

## 5. Partir d’une base vierge (recommandé)

Une base neuve créée par Render, Neon ou Docker est vierge : au premier démarrage, `pnpm db:migrate` crée toutes les tables, sans aucune donnée. Il suffit ensuite de créer l’administrateur avec `pnpm db:seed` (voir plus haut). Le site affiche alors des pages « en préparation » propres, et le contenu se publie depuis la console d’administration.

Pour remettre une base à zéro :

```bash
ADMIN_EMAIL=vous@domaine.tld ADMIN_PASSWORD='Mot-De-Passe-Solide-2026' pnpm db:reset --yes
```

La commande efface toutes les données, rejoue les migrations depuis zéro et installe uniquement les paramètres du site et les catégories de logiciels. Sur une base distante, elle refuse de s’exécuter sans `ALLOW_REMOTE_RESET=1`, pour éviter tout effacement accidentel de la production.

Pour faire évoluer la structure ensuite : modifiez `src/server/db/schema.ts`, lancez `pnpm db:generate` pour créer une nouvelle migration versionnée dans `drizzle/`, puis déployez. Chaque démarrage applique les migrations manquantes.

## 6. Reprendre les données de l’ancien site (facultatif)

L’ancienne base MySQL (InfinityFree) est importée dans PostgreSQL en conservant les identifiants, les comptes et leurs mots de passe.

1. Exportez la base depuis phpMyAdmin (format SQL).
2. Chargez cet export dans un MySQL temporaire sur votre poste :

```bash
docker run -d --name ancien-mysql -e MYSQL_ROOT_PASSWORD=temp -e MYSQL_DATABASE=ancien -p 3307:3306 mysql:8.4
docker exec -i ancien-mysql mysql -uroot -ptemp ancien < export.sql
```

3. Créez les tables dans PostgreSQL, puis importez :

```bash
DATABASE_URL="postgres://…production…" pnpm db:migrate
MYSQL_URL="mysql://root:temp@127.0.0.1:3307/ancien" DATABASE_URL="postgres://…production…" pnpm db:import-mysql
```

Le script affiche, table par table, les lignes lues, importées et ignorées. Il peut être relancé sans créer de doublons. Les membres se connectent ensuite avec leur mot de passe habituel.

## 7. Variables d’environnement

| Variable | Rôle |
|---|---|
| `APP_URL` | Origine HTTPS canonique (liens des e-mails, sitemap, SEO). |
| `APP_SECRET` | 32 caractères aléatoires minimum. |
| `DATABASE_URL` | URL PostgreSQL. Ajoutez `?sslmode=require` pour une base externe. |
| `STORAGE_DRIVER` | `s3` (R2) en production ; `local` pour Docker avec volume. |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Accès au bucket R2. |
| `SMTP_*`, `ADMIN_NOTIFICATION_EMAIL` | E-mails transactionnels et notifications internes. |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Facultatif : « Continuer avec Google ». |

Les anciens identifiants MySQL et SMTP présents dans l’archive PHP sont à considérer comme compromis : créez-en de nouveaux.

## 8. Après la mise en ligne

1. **Administration → Santé du système** : base, migrations, SMTP, stockage et Google doivent être au vert.
2. Envoyez un e-mail de test depuis cette page.
3. Créez un compte de test, activez-le et inscrivez-vous à une formation.
4. Dans Google Cloud Console, ajoutez `APP_URL` aux origines JavaScript autorisées.
5. Soumettez `https://jp-services.org/sitemap.xml` dans Google Search Console.

Les anciennes adresses `.php` sont redirigées de façon permanente : le référencement est conservé.

## 9. Autre option : VPS avec Docker

`docker compose up -d --build` démarre PostgreSQL, applique les migrations et lance le site sur le port 3000. Les fichiers sont conservés dans un volume (`STORAGE_DRIVER=local`). Placez Caddy ou Nginx devant pour le HTTPS.

## 10. Sécurité intégrée

- Sessions stockées en base, cookie `HttpOnly`, `SameSite=Lax`, `Secure`, révoquées à la réinitialisation du mot de passe.
- Server Actions protégées par Next.js contre les requêtes d’une autre origine.
- Limitation des tentatives en base : connexion, inscription, activation, réinitialisation et formulaires publics.
- Validation stricte des entrées (Zod) et requêtes paramétrées (Drizzle).
- Téléversements contrôlés par signature binaire, taille limitée et noms aléatoires ; bucket privé.
- En-têtes HSTS, `nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`.
- Journal d’activité des actions d’administration.


## Activation et récupération administrateur

La connexion directe se fait à `/admin/connexion`. Un administrateur qui connaît son mot de passe peut l’utiliser immédiatement après le déploiement. Pour une première activation ou une récupération, renseignez temporairement les quatre variables suivantes dans le service hébergé.

| Variable | Valeur |
| --- | --- |
| `JP_ADMIN_SETUP_EMAIL` | Adresse exacte du compte autorisé, en minuscules |
| `JP_ADMIN_SETUP_MODE` | `bootstrap` pour créer ou promouvoir le premier administrateur, `recovery` pour récupérer un administrateur existant |
| `JP_ADMIN_SETUP_CODE_HASH` | Empreinte SHA-256 produite par la commande ci-dessous |
| `JP_ADMIN_SETUP_EXPIRES_AT` | Expiration ISO 8601 avec fuseau produite par la commande ci-dessous |

Générez le code dans un terminal privé avec Node.js. Conservez le code brut dans votre gestionnaire de mots de passe jusqu’à son utilisation. Saisissez seulement son empreinte dans l’hébergement.

```sh
node --input-type=module -e 'import { randomBytes, createHash } from "node:crypto"; const code = randomBytes(24).toString("hex"); console.log("Code à saisir :", code); console.log("JP_ADMIN_SETUP_CODE_HASH=" + createHash("sha256").update(code).digest("hex")); console.log("JP_ADMIN_SETUP_EXPIRES_AT=" + new Date(Date.now() + 3_600_000).toISOString());'
```

Enregistrez les variables et redéployez. Ouvrez `/admin/initialisation`, saisissez l’adresse configurée et le code, puis choisissez votre mot de passe. Après validation, connectez-vous avec l’adresse et le nouveau mot de passe. Retirez les quatre variables temporaires et les anciennes variables `ADMIN_EMAIL` et `ADMIN_PASSWORD` de production. Le code est consommé dans PostgreSQL en même temps que le changement de mot de passe. La récupération réactive l’administrateur désigné, révoque ses sessions et désassocie Google. Le journal d’administration consigne l’opération.

Sur Render, le démarrage applique automatiquement les migrations. Sur Cloudflare, appliquez les migrations avant de déployer. En préproduction marquée `JP_PREVIEW_MODE=1`, cette procédure est désactivée. Le code sert à activer ou récupérer l’accès. La connexion courante utilise un mot de passe.
