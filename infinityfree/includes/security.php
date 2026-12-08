<?php
declare(strict_types=1);

function waqar_log_error(string $context, Throwable $e): void {
    $logDir = dirname(__DIR__) . '/logs';
    if (!is_dir($logDir)) {
        @mkdir($logDir, 0750, true);
    }
    $line = sprintf("[%s] %s: %s\n", date('c'), $context, $e->getMessage());
    @file_put_contents($logDir . '/error.log', $line, FILE_APPEND);
}

function waqar_json(array $payload, int $status = 200): never {
    http_response_code($status);
    header('Content-Type: application/json; charset=UTF-8');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function waqar_body(): array {
    $raw = file_get_contents('php://input');
    if (!$raw) {
        return $_POST;
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : $_POST;
}

function waqar_bearer_token(): ?string {
    $auth = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if (!$auth && function_exists('apache_request_headers')) {
        $headers = apache_request_headers();
        $auth = $headers['Authorization'] ?? $headers['authorization'] ?? '';
    }
    if (str_starts_with($auth, 'Bearer ')) {
        $token = trim(substr($auth, 7));
        return $token !== '' ? $token : null;
    }
    return null;
}

function waqar_safe_url(string $url): bool {
    $trimmed = trim($url);
    if ($trimmed === '') return false;
    if (str_starts_with($trimmed, '/')) return true;
    $parts = parse_url($trimmed);
    if (!$parts || empty($parts['scheme'])) return false;
    return in_array(strtolower($parts['scheme']), ['http', 'https'], true);
}

function waqar_create_session(PDO $pdo, string $subjectType, int $subjectId): array {
    $rawToken = bin2hex(random_bytes(32));
    $tokenHash = hash('sha256', $rawToken);
    $csrfToken = bin2hex(random_bytes(24));
    $expiresAt = date('Y-m-d H:i:s', time() + 60 * 60 * 24 * 7);

    $stmt = $pdo->prepare(
        'INSERT INTO sessions (token_hash, subject_type, subject_id, csrf_token, expires_at) VALUES (?, ?, ?, ?, ?)'
    );
    $stmt->execute([$tokenHash, $subjectType, $subjectId, $csrfToken, $expiresAt]);

    return ['token' => $rawToken, 'csrfToken' => $csrfToken, 'expiresAt' => $expiresAt];
}

function waqar_resolve_session(PDO $pdo): ?array {
    $raw = waqar_bearer_token();
    if (!$raw) return null;

    $stmt = $pdo->prepare(
        'SELECT id, subject_type, subject_id, csrf_token, expires_at FROM sessions WHERE token_hash = ? LIMIT 1'
    );
    $stmt->execute([hash('sha256', $raw)]);
    $row = $stmt->fetch();
    if (!$row) return null;

    if (strtotime((string)$row['expires_at']) < time()) {
        $pdo->prepare('DELETE FROM sessions WHERE id = ?')->execute([$row['id']]);
        return null;
    }
    return $row;
}

function waqar_require_customer(PDO $pdo): array {
    $session = waqar_resolve_session($pdo);
    if (!$session || $session['subject_type'] !== 'customer') {
        waqar_json(['error' => 'يرجى تسجيل الدخول للمتابعة'], 401);
    }
    $stmt = $pdo->prepare('SELECT id, is_banned FROM users WHERE id = ? LIMIT 1');
    $stmt->execute([$session['subject_id']]);
    $user = $stmt->fetch();
    if (!$user) {
        waqar_json(['error' => 'جلسة غير صالحة'], 401);
    }
    if ((int)$user['is_banned'] === 1) {
        waqar_json(['error' => 'تم تعليق هذا الحساب، يرجى التواصل مع الإدارة'], 403);
    }
    return $session;
}

function waqar_require_admin(PDO $pdo): array {
    $session = waqar_resolve_session($pdo);
    if (!$session || $session['subject_type'] !== 'admin') {
        waqar_json(['error' => 'غير مصرح بالوصول إلى لوحة الإدارة'], 401);
    }
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if ($method !== 'GET' && $method !== 'HEAD') {
        $csrfHeader = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
        if (!$csrfHeader || !hash_equals((string)$session['csrf_token'], (string)$csrfHeader)) {
            waqar_json(['error' => 'تحقق الحماية (CSRF) غير صالح'], 403);
        }
    }
    return $session;
}

function waqar_base_url(): string {
    if (defined('APP_URL') && APP_URL !== '') {
        return rtrim(APP_URL, '/');
    }
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    $scheme = $https ? 'https' : 'http';
    $host = $_SERVER['HTTP_X_FORWARDED_HOST'] ?? $_SERVER['HTTP_HOST'] ?? 'localhost';
    return $scheme . '://' . $host;
}
