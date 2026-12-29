<?php
declare(strict_types=1);

session_start();
require_once __DIR__ . '/../api/config.php';

$pdo = get_pdo();
$error = '';

if (isset($_GET['logout'])) {
    session_destroy();
    header('Location: index.php');
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['login'])) {
    $email = strtolower(trim((string)($_POST['email'] ?? '')));
    $password = (string)($_POST['password'] ?? '');

    $stmt = $pdo->prepare('SELECT id, name, email, password_hash, role FROM users WHERE email = ? LIMIT 1');
    $stmt->execute([$email]);
    $user = $stmt->fetch();

    if ($user && $user['role'] === 'admin' && password_verify($password, $user['password_hash'])) {
        $_SESSION['mixon_admin'] = [
            'id' => (int)$user['id'],
            'name' => $user['name'],
            'email' => $user['email'],
        ];
        header('Location: index.php');
        exit;
    }
    $error = 'Email atau password admin tidak valid.';
}

$admin = $_SESSION['mixon_admin'] ?? null;

if ($admin && $_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['delete_project_id'])) {
    $delId = (int)$_POST['delete_project_id'];
    if ($delId > 0) {
        $pdo->prepare('DELETE FROM projects WHERE id = ?')->execute([$delId]);
    }
    header('Location: index.php');
    exit;
}

$stats = ['users' => 0, 'projects' => 0, 'tokens' => 0, 'musik' => 0, 'gambar' => 0, 'video' => 0];
$users = [];
$projects = [];

if ($admin) {
    $stats['users'] = (int)$pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
    $stats['projects'] = (int)$pdo->query('SELECT COUNT(*) FROM projects')->fetchColumn();
    $stats['tokens'] = (int)$pdo->query('SELECT COUNT(*) FROM api_tokens WHERE expires_at > NOW()')->fetchColumn();

    $modeCounts = $pdo->query('SELECT mode, COUNT(*) AS cnt FROM projects GROUP BY mode')->fetchAll();
    foreach ($modeCounts as $row) {
        $stats[$row['mode']] = (int)$row['cnt'];
    }

    $users = $pdo->query(
        'SELECT u.id, u.name, u.email, u.role, u.created_at, COUNT(p.id) AS project_count
         FROM users u
         LEFT JOIN projects p ON p.user_id = u.id
         GROUP BY u.id
         ORDER BY u.id DESC
         LIMIT 50'
    )->fetchAll();

    $projects = $pdo->query(
        'SELECT p.id, p.title, p.mode, p.updated_at, u.name AS owner_name, u.email AS owner_email
         FROM projects p
         JOIN users u ON u.id = p.user_id
         ORDER BY p.updated_at DESC
         LIMIT 50'
    )->fetchAll();
}
?>
<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mixon Backend &amp; Admin Dashboard</title>
<style>
:root{
  --bg:#070812;--panel:#111329;--panel2:rgba(255,255,255,.05);
  --ink:#f2f3ff;--muted:#a7aad0;--line:rgba(255,255,255,.1);
  --violet:#7c5cff;--teal:#19d3c5;--red:#ff6b8b;
  --grad:linear-gradient(120deg,#7c5cff,#3d8bff 55%,#19d3c5);
}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font-family:system-ui,-apple-system,"Segoe UI",sans-serif;line-height:1.5}
a{color:var(--teal);text-decoration:none}
.wrap{max-width:1120px;margin:0 auto;padding:24px 18px 48px}
.topbar{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:24px;padding-bottom:16px;border-bottom:1px solid var(--line)}
.brand{display:flex;align-items:center;gap:12px;font-weight:800;font-size:1.15rem}
.badge{font-size:.75rem;padding:3px 10px;border-radius:999px;background:rgba(25,211,197,.15);color:var(--teal);border:1px solid rgba(25,211,197,.35)}
.actions{display:flex;gap:10px;flex-wrap:wrap}
.btn{display:inline-flex;align-items:center;justify-content:center;padding:9px 16px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);color:var(--ink);font-weight:600;cursor:pointer;font-size:.9rem}
.btn.primary{background:var(--grad);border:none;color:#fff}
.btn.danger{border-color:rgba(255,107,139,.4);color:var(--red)}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px;margin-bottom:24px}
.card{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:18px}
.card .lbl{font-size:.82rem;color:var(--muted)}
.card .val{font-size:1.75rem;font-weight:800;margin-top:4px}
.section{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:18px;margin-bottom:20px;overflow-x:auto}
h2{margin:0 0 14px;font-size:1.05rem}
table{width:100%;border-collapse:collapse;font-size:.9rem}
th,td{text-align:left;padding:10px 8px;border-bottom:1px solid var(--line)}
th{color:var(--muted);font-weight:600;font-size:.82rem}
.login-box{max-width:400px;margin:70px auto;background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:24px}
.field{margin-bottom:14px}
.field label{display:block;font-size:.85rem;color:var(--muted);margin-bottom:6px}
.field input{width:100%;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:#0a0c1d;color:var(--ink);font:inherit}
.err{background:rgba(255,107,139,.14);border:1px solid rgba(255,107,139,.4);color:#ffb0c2;padding:10px 12px;border-radius:10px;margin-bottom:14px;font-size:.88rem}
.note{font-size:.82rem;color:var(--muted);margin-top:12px}
</style>
</head>
<body>
<div class="wrap">
<?php if (!$admin): ?>
  <div class="login-box">
    <h1 style="margin:0 0 6px;font-size:1.3rem">Mixon Admin</h1>
    <p style="margin:0 0 18px;color:var(--muted);font-size:.9rem">Masuk untuk mengelola user dan proyek.</p>
    <?php if ($error): ?><div class="err"><?= htmlspecialchars($error, ENT_QUOTES, 'UTF-8') ?></div><?php endif; ?>
    <form method="post">
      <div class="field">
        <label>Email Admin</label>
        <input type="email" name="email" required value="admin@mixon.local">
      </div>
      <div class="field">
        <label>Password</label>
        <input type="password" name="password" required placeholder="••••••••">
      </div>
      <button class="btn primary" style="width:100%" type="submit" name="login" value="1">Masuk Dashboard</button>
    </form>
    <p class="note">Default awal: <code>admin@mixon.local</code> / <code>admin123</code> (segera ubah di database setelah login).</p>
    <p class="note"><a href="../">&larr; Kembali ke Aplikasi Mixon</a></p>
  </div>
<?php else: ?>
  <div class="topbar">
    <div class="brand">
      <span>Mixon Backend</span>
      <span class="badge">MySQL Connected</span>
    </div>
    <div class="actions">
      <a class="btn" href="../">Buka Studio Web</a>
      <a class="btn" href="../api/health.php" target="_blank">Cek API Health</a>
      <a class="btn danger" href="?logout=1">Keluar (<?= htmlspecialchars($admin['name'], ENT_QUOTES, 'UTF-8') ?>)</a>
    </div>
  </div>

  <div class="grid">
    <div class="card"><div class="lbl">Total Pengguna</div><div class="val"><?= $stats['users'] ?></div></div>
    <div class="card"><div class="lbl">Total Proyek</div><div class="val"><?= $stats['projects'] ?></div></div>
    <div class="card"><div class="lbl">Token Aktif</div><div class="val"><?= $stats['tokens'] ?></div></div>
    <div class="card"><div class="lbl">Musik / Gambar / Video</div><div class="val"><?= $stats['musik'] ?> / <?= $stats['gambar'] ?> / <?= $stats['video'] ?></div></div>
  </div>

  <div class="section">
    <h2>Daftar Pengguna Terbaru</h2>
    <table>
      <thead><tr><th>ID</th><th>Nama</th><th>Email</th><th>Role</th><th>Proyek</th><th>Terdaftar</th></tr></thead>
      <tbody>
      <?php foreach ($users as $u): ?>
        <tr>
          <td>#<?= (int)$u['id'] ?></td>
          <td><?= htmlspecialchars($u['name'], ENT_QUOTES, 'UTF-8') ?></td>
          <td><?= htmlspecialchars($u['email'], ENT_QUOTES, 'UTF-8') ?></td>
          <td><?= htmlspecialchars($u['role'], ENT_QUOTES, 'UTF-8') ?></td>
          <td><?= (int)$u['project_count'] ?></td>
          <td><?= htmlspecialchars($u['created_at'], ENT_QUOTES, 'UTF-8') ?></td>
        </tr>
      <?php endforeach; ?>
      </tbody>
    </table>
  </div>

  <div class="section">
    <h2>Proyek Tersimpan</h2>
    <?php if (!$projects): ?>
      <p style="color:var(--muted);margin:0">Belum ada proyek yang disimpan ke server.</p>
    <?php else: ?>
      <table>
        <thead><tr><th>ID</th><th>Judul</th><th>Mode</th><th>Pemilik</th><th>Diperbarui</th><th>Aksi</th></tr></thead>
        <tbody>
        <?php foreach ($projects as $p): ?>
          <tr>
            <td>#<?= (int)$p['id'] ?></td>
            <td><?= htmlspecialchars($p['title'], ENT_QUOTES, 'UTF-8') ?></td>
            <td><?= htmlspecialchars($p['mode'], ENT_QUOTES, 'UTF-8') ?></td>
            <td><?= htmlspecialchars($p['owner_name'], ENT_QUOTES, 'UTF-8') ?> (<?= htmlspecialchars($p['owner_email'], ENT_QUOTES, 'UTF-8') ?>)</td>
            <td><?= htmlspecialchars($p['updated_at'], ENT_QUOTES, 'UTF-8') ?></td>
            <td>
              <form method="post" style="margin:0" onsubmit="return confirm('Hapus proyek ini?')">
                <input type="hidden" name="delete_project_id" value="<?= (int)$p['id'] ?>">
                <button class="btn danger" type="submit" style="padding:5px 10px;font-size:.8rem">Hapus</button>
              </form>
            </td>
          </tr>
        <?php endforeach; ?>
        </tbody>
      </table>
    <?php endif; ?>
  </div>
<?php endif; ?>
</div>
</body>
</html>
