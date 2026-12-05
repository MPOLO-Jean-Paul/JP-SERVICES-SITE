<?php

declare(strict_types=1);

require_once dirname(__DIR__) . '/includes/connexion_db.php';

header('Cache-Control: no-store, private');
header('X-Robots-Tag: noindex, nofollow, noarchive');
header('Referrer-Policy: no-referrer');

$message = '';
$success = false;
$codeUsable = false;
$setupEmail = strtolower(trim((string)env('JP_ADMIN_SETUP_EMAIL', 'contact@jp-services.org')));
$codeHash = strtolower(trim((string)env('JP_ADMIN_SETUP_CODE_HASH', 'a3ff44b022f514a4725dd7525d4093efdd9457ebee03cb0b2106dd9356afcb15')));
$expiresAt = trim((string)env('JP_ADMIN_SETUP_EXPIRES_AT', '2026-12-07T05:50:00+02:00'));

// Un .env contenant encore des valeurs vides (copiées depuis .env.example)
// ne doit pas désactiver le code initial temporaire.
if ($setupEmail === '') $setupEmail = 'contact@jp-services.org';
if ($codeHash === '') $codeHash = 'a3ff44b022f514a4725dd7525d4093efdd9457ebee03cb0b2106dd9356afcb15';
if ($expiresAt === '') $expiresAt = '2026-12-07T05:50:00+02:00';

$configured = filter_var($setupEmail, FILTER_VALIDATE_EMAIL)
    && preg_match('/^[a-f0-9]{64}$/', $codeHash) === 1
    && $expiresAt !== '';

try {
    $adminExists = (int)$conn->query("SELECT COUNT(*) FROM users WHERE role = 'admin'")->fetchColumn() > 0;
} catch (Throwable $exception) {
    error_log('Vérification initialisation admin impossible: ' . $exception->getMessage());
    jp_abort(503, 'Le service est momentanément indisponible.');
}

if ($adminExists) {
    http_response_code(410);
    $message = 'L’administration a déjà été initialisée. Cette procédure ne peut être utilisée qu’une seule fois.';
} elseif (!$configured) {
    http_response_code(503);
    $message = 'La procédure d’initialisation n’est pas encore configurée par l’hébergeur.';
} else {
    try {
        $expiry = new DateTimeImmutable($expiresAt);
        if ($expiry->getTimestamp() <= time()) {
            http_response_code(410);
            $message = 'Le code d’initialisation a expiré. Demandez une nouvelle configuration sécurisée.';
        } else {
            $codeUsable = true;
        }
    } catch (Throwable $exception) {
        http_response_code(503);
        $message = 'La date d’expiration du code est invalide. Contactez le support technique.';
    }
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && $codeUsable && !$adminExists) {
    $rateKey = 'admin-first-setup:' . ($_SERVER['REMOTE_ADDR'] ?? 'unknown');
    $submittedCode = trim((string)($_POST['code'] ?? ''));

    if (!jp_rate_limit($rateKey, 5, 1800)) {
        http_response_code(429);
        $message = 'Trop de tentatives. Réessayez dans 30 minutes.';
    } elseif (!csrf_is_valid() || !jp_same_origin_request()) {
        http_response_code(403);
        $message = 'La vérification de sécurité a échoué. Rechargez la page.';
    } elseif ($submittedCode === '' || strlen($submittedCode) > 128 || !hash_equals($codeHash, hash('sha256', $submittedCode))) {
        usleep(350000);
        $message = 'Code invalide ou non reconnu.';
    } else {
        try {
            $conn->beginTransaction();
            $userQuery = $conn->prepare('SELECT id FROM users WHERE email = :email LIMIT 1 FOR UPDATE');
            $userQuery->execute(['email' => $setupEmail]);
            $targetUser = $userQuery->fetch();

            $adminCount = (int)$conn->query("SELECT COUNT(*) FROM users WHERE role = 'admin'")->fetchColumn();
            if ($adminCount > 0) {
                $conn->rollBack();
                http_response_code(410);
                $message = 'L’administration a déjà été initialisée. Le code ne peut plus être utilisé.';
            } elseif (!$targetUser) {
                $conn->rollBack();
                http_response_code(404);
                $message = 'Le compte administrateur prévu n’existe pas. Créez d’abord ce compte avec la même adresse e-mail, puis recommencez.';
            } else {
                $promote = $conn->prepare("UPDATE users SET role = 'admin', is_active = 1 WHERE id = :id AND email = :email");
                $promote->execute(['id' => (int)$targetUser['id'], 'email' => $setupEmail]);
                if ($promote->rowCount() !== 1) {
                    throw new RuntimeException('La promotion du compte administrateur n’a pas pu être confirmée.');
                }
                $conn->commit();
                $success = true;
                $codeUsable = false;
                $message = 'Le compte administrateur a été activé. Le code est désormais inutilisable. Connectez-vous avec l’adresse e-mail et le mot de passe déjà associés à ce compte.';
            }
        } catch (Throwable $exception) {
            if ($conn->inTransaction()) {
                $conn->rollBack();
            }
            error_log('Initialisation du premier administrateur échouée: ' . $exception->getMessage());
            http_response_code(503);
            $message = 'L’initialisation n’a pas pu aboutir. Réessayez plus tard ou contactez le support.';
        }
    }
}
?>
<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#f5f8ff">
<meta name="color-scheme" content="light">
<meta name="robots" content="noindex,nofollow,noarchive">
<title>Initialisation sécurisée | JP-Services</title>
<link rel="icon" href="<?= e(url('/images/logo2.png')) ?>">
<link rel="stylesheet" href="<?= e(url('/css/app.css')) ?>">
<style>
:root{color-scheme:light}*{box-sizing:border-box}
body{margin:0;min-height:100vh;background:radial-gradient(ellipse at 12% 8%,#e7f0ff 0,transparent 42%),#f6f8fc;color:#172033;font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;display:grid;place-items:center;padding:24px}
.setup{width:min(100%,460px);background:#fff;border:1px solid #e7ebf2;border-radius:22px;padding:clamp(24px,5vw,38px);box-shadow:0 18px 60px rgba(25,48,88,.08)}
.brand{display:flex;align-items:center;gap:12px;margin-bottom:28px}.brand img{width:42px;height:42px;object-fit:contain}.brand span{font-size:15px;font-weight:750;letter-spacing:.02em}
.eyebrow{font-size:12px;text-transform:uppercase;letter-spacing:.12em;color:#55729d;font-weight:750}
h1{font-size:clamp(25px,5vw,32px);letter-spacing:-.04em;line-height:1.12;margin:10px 0 12px}
.intro{color:#657188;line-height:1.65;font-size:14px;margin:0 0 25px}
label{display:block;font-weight:650;font-size:13px;margin-bottom:8px}
input{width:100%;height:54px;border:1px solid #d7dfeb;border-radius:12px;padding:0 15px;font:inherit;font-size:17px;letter-spacing:.08em;outline:none}
input:focus{border-color:#2878ed;box-shadow:0 0 0 4px rgba(40,120,237,.12)}
button{width:100%;height:52px;border:0;border-radius:12px;background:#1769e8;color:#fff;font:inherit;font-weight:700;margin-top:17px;cursor:pointer}
button:hover{background:#105acb}
.notice{border-radius:12px;padding:14px 15px;margin:0 0 18px;font-size:13px;line-height:1.55;background:#fff5e8;color:#855019;border:1px solid #f4dfbf}
.notice.success{background:#ecf8f0;color:#17663a;border-color:#cdebd7}
.notice.error{background:#fff1f0;color:#9b3028;border-color:#f4d0cd}
.foot{border-top:1px solid #edf0f5;margin-top:24px;padding-top:18px;color:#8a94a6;font-size:12px;line-height:1.6}
a{color:#1769e8;text-decoration:none}
</style>
</head>
<body>
<main class="setup">
  <div class="brand"><img src="<?= e(url('/images/logo2.png')) ?>" alt="JP-Services"><span>JP-SERVICES</span></div>
  <div class="eyebrow">Sécurité du compte</div>
  <h1>Initialiser l’administration</h1>
  <p class="intro">Cette étape permet d’activer le premier compte administrateur à l’aide du code temporaire fourni par le responsable du site.</p>
  <?php if ($message !== ''): ?>
    <div class="notice <?= $success ? 'success' : 'error' ?>" role="status"><?= e($message) ?></div>
  <?php endif; ?>
  <?php if (!$success && $codeUsable && !$adminExists): ?>
    <form method="post" action="<?= e(url('/admin/initialisation')) ?>" autocomplete="off">
      <?= csrf_field() ?>
      <label for="code">Code d’initialisation</label>
      <input id="code" name="code" type="password" inputmode="text" autocomplete="one-time-code" maxlength="128" required autofocus>
      <button type="submit">Activer le compte administrateur</button>
    </form>
  <?php endif; ?>
  <div class="foot">Procédure à usage unique. Elle ne modifie pas le mot de passe du compte. Après activation, connectez-vous depuis la page officielle de connexion.</div>
  <div class="foot"><a href="<?= e(url('/connexion')) ?>">Retour à la connexion</a></div>
</main>
</body>
</html>
