<?php
declare(strict_types=1);
require __DIR__.'/server/db.php';
require __DIR__.'/server/auth.php';
require __DIR__.'/server/orders.php';
require __DIR__.'/server/reports.php';

date_default_timezone_set('Asia/Jakarta');
ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

function respond(array $data, int $status = 200): never
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    exit;
}

function fail(string $message, int $status = 422): never
{
    respond(['error' => $message], $status);
}

function query(string $sql, array $params = []): PDOStatement
{
    global $db;
    $stmt = $db->prepare($sql);
    $stmt->execute($params);
    return $stmt;
}

function field(string $key, int $length, bool $required = false): string
{
    $value = $_POST[$key] ?? '';
    if (!is_string($value) || !mb_check_encoding($value) || mb_strlen($value) > $length) {
        fail("Isian $key tidak valid atau melebihi $length karakter.");
    }
    $value = trim($value);
    if ($required && $value === '') fail('Lengkapi semua kolom wajib.');
    return $value;
}

function number(mixed $value, int $minimum = 1, int $maximum = PHP_INT_MAX): int
{
    $n = filter_var($value, FILTER_VALIDATE_INT);
    if ($n === false || $n < $minimum || $n > $maximum) fail("Masukkan angka bulat antara $minimum dan $maximum.");
    return $n;
}

try {
    $db = connection();
    $action = $_GET['action'] ?? '';
    $post = $_SERVER['REQUEST_METHOD'] === 'POST';
    if ($post && ($_SERVER['HTTP_X_MERCHORA'] ?? '') !== '1') fail('Permintaan tidak valid.', 403);
    if ($post && $action === 'create') createOrder();
    if ($post && $action === 'track') trackOrder();

    startAdminSession();
    $admin = currentAdmin();
    if ($action === 'session') respond(sessionData($admin));
    if ($post && !hash_equals($_SESSION['csrf'], $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '')) {
        fail('Sesi berubah. Muat ulang halaman.', 403);
    }
    if ($post && in_array($action, ['setup', 'login'], true)) authenticate($action);
    if (!$admin) fail('Silakan masuk kembali.', 401);
    if ($post) {
        switch ($action) {
            case 'logout': session_destroy(); respond(['ok' => true]);
            case 'account': updateAccount();
            case 'add': createOrder($admin);
            case 'edit': editOrder($admin);
            case 'delete': deleteOrder();
        }
    } elseif ($_SERVER['REQUEST_METHOD'] === 'GET') {
        switch ($action) {
            case 'dashboard': dashboard();
            case 'orders': listOrders();
            case 'export': listOrders(true);
            case 'customers': customers();
            case 'detail': orderDetail(number($_GET['id'] ?? ''));
            case 'file': downloadFile(number($_GET['id'] ?? ''));
        }
    }
    fail('Halaman tidak ditemukan.', 404);
} catch (Throwable $e) {
    if (isset($db) && $db->inTransaction()) $db->rollBack();
    error_log('MERCHORA: '.$e->getMessage());
    if ($e instanceof PDOException && in_array($e->errorInfo[1] ?? 0, [1049,1146], true)) {
        fail('Database MERCHORA belum lengkap. Impor database/merchora.sql di MySQL Laragon.', 503);
    }
    fail('Layanan pesanan belum tersedia. Periksa MySQL di Laragon dan koneksi di server/db.php.', 503);
}
