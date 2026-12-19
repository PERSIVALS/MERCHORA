<?php
declare(strict_types=1);
ini_set('zend.exception_ignore_args', '1');

function connection(): PDO
{
    // Konfigurasi standar Laragon lokal. Sesuaikan jika akun MySQL sudah diubah.
    $host = getenv('DB_HOST') ?: '127.0.0.1';
    $port = (int)(getenv('DB_PORT') ?: 3306);
    $name = getenv('DB_NAME') ?: 'merchora';
    $user = getenv('DB_USER') ?: 'root';
    $password = getenv('DB_PASSWORD') === false ? '' : getenv('DB_PASSWORD');
    $pdo = new PDO("mysql:host=$host;port=$port;dbname=$name;charset=utf8mb4", $user, $password, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    $pdo->exec("SET time_zone = '+07:00'");
    return $pdo;
}
