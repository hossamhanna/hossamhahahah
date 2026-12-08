<?php
declare(strict_types=1);

// ============================================================================
// WAQAR Storefront - MySQL PDO Configuration (InfinityFree)
// Update these 4 values from your InfinityFree Control Panel -> MySQL Databases
// ============================================================================
define('DB_HOST', 'YOUR_INFINITYFREE_MYSQL_HOST'); // e.g. sqlXXX.infinityfree.com
define('DB_NAME', 'YOUR_INFINITYFREE_DB_NAME');    // e.g. if0_XXXXXXX_waqar
define('DB_USER', 'YOUR_INFINITYFREE_DB_USER');    // e.g. if0_XXXXXXX
define('DB_PASS', 'YOUR_INFINITYFREE_DB_PASS');    // Your vPanel / MySQL password
define('DB_CHARSET', 'utf8mb4');

// Optional: Set your canonical site URL (no trailing slash), e.g. https://waqar.epizy.com
define('APP_URL', '');

// Optional: Set a server-side Admin Password override, or leave empty to use the
// first-run Admin Setup form stored securely with password_hash() in `admins`.
define('ADMIN_PASSWORD_OVERRIDE', '');

function waqar_db(): PDO {
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $dsn = sprintf('mysql:host=%s;dbname=%s;charset=%s', DB_HOST, DB_NAME, DB_CHARSET);
    $options = [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ];

    $pdo = new PDO($dsn, DB_USER, DB_PASS, $options);
    return $pdo;
}
