<?php
declare(strict_types=1);

function startAdminSession(): void
{
    ini_set('session.use_strict_mode', '1');
    ini_set('session.gc_maxlifetime', '7200');
    session_name('merchora_admin_'.$_SERVER['SERVER_PORT']);
    session_set_cookie_params([
        'httponly' => true, 'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
        'samesite' => 'Strict', 'path' => rtrim(dirname($_SERVER['SCRIPT_NAME']), '/').'/'
    ]);
    session_start();
    if (isset($_SESSION['seen']) && time() - $_SESSION['seen'] > 7200) $_SESSION = [];
    $_SESSION['seen'] = time();
    $_SESSION['csrf'] ??= bin2hex(random_bytes(32));
}

function currentAdmin(): ?array
{
    if (!isset($_SESSION['version'])) return null;
    return query('SELECT id, name, email FROM admins WHERE id=1 AND session_version=?', [$_SESSION['version']])->fetch() ?: null;
}

function canSetup(): bool
{
    return in_array($_SERVER['REMOTE_ADDR'], ['127.0.0.1', '::1'], true) &&
        !query('SELECT 1 FROM admins LIMIT 1')->fetchColumn();
}

function sessionData(?array $admin): array
{
    $data = ['merchora' => true, 'admin' => $admin, 'csrf' => $_SESSION['csrf'], 'setup' => !$admin && canSetup()];
    if ($admin) {
        $data['statuses'] = orderStatuses();
        $data['products'] = query('SELECT name FROM products ORDER BY id')->fetchAll(PDO::FETCH_COLUMN);
    }
    return $data;
}

function newPassword(): string
{
    $password = $_POST['password'] ?? '';
    if (!is_string($password) || mb_strlen($password) < 10 || strlen($password) > 72) {
        fail('Gunakan kata sandi minimal 10 karakter dan maksimal 72 byte.');
    }
    return password_hash($password, PASSWORD_DEFAULT);
}

function authenticate(string $action): never
{
    $ip = $_SERVER['REMOTE_ADDR'];
    $email = field('email', 190, true);
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('Alamat email belum valid.');
    if ($action === 'setup') {
        if (!canSetup()) fail('Pendaftaran admin ditutup.', 403);
        query('INSERT INTO admins (id,name,email,password_hash) VALUES (1,?,?,?)',
            [field('name', 100, true), $email, newPassword()]);
    } else {
        query('DELETE FROM login_limits WHERE since < NOW() - INTERVAL 10 MINUTE');
        if (query('SELECT failures FROM login_limits WHERE ip=?', [$ip])->fetchColumn() >= 8) {
            fail('Terlalu banyak percobaan masuk. Coba kembali dalam 10 menit.', 429);
        }
        $row = query('SELECT * FROM admins WHERE email=? AND id=1', [$email])->fetch();
        if (!$row || !is_string($_POST['password'] ?? null) || !password_verify($_POST['password'], $row['password_hash'])) {
            query('INSERT INTO login_limits (ip, failures) VALUES (?,1) ON DUPLICATE KEY UPDATE failures=failures+1', [$ip]);
            fail('Email atau kata sandi salah.', 401);
        }
    }
    query('DELETE FROM login_limits WHERE ip=?', [$ip]);
    session_regenerate_id(true);
    $_SESSION['version'] = $row['session_version'] ?? 1;
    $_SESSION['csrf'] = bin2hex(random_bytes(32));
    respond(sessionData(currentAdmin()));
}

function updateAccount(): never
{
    $hash = query('SELECT password_hash FROM admins WHERE id=1')->fetchColumn();
    if (!is_string($_POST['current'] ?? null) || !password_verify($_POST['current'], $hash)) {
        fail('Kata sandi saat ini salah.');
    }
    $email = field('email', 190, true);
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('Alamat email belum valid.');
    if (!empty($_POST['password'])) $hash = newPassword();
    $changed = query('UPDATE admins SET name=?,email=?,password_hash=?,session_version=session_version+1 WHERE id=1 AND session_version=?',
        [field('name', 100, true), $email, $hash, $_SESSION['version']]);
    if (!$changed->rowCount()) fail('Silakan masuk kembali.', 401);
    session_regenerate_id(true);
    $_SESSION['version']++;
    $_SESSION['csrf'] = bin2hex(random_bytes(32));
    respond(sessionData(currentAdmin()));
}
