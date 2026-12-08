<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/config/database.php';
require_once dirname(__DIR__) . '/includes/security.php';
$oauthConfig = require dirname(__DIR__) . '/config/oauth.php';

$ORDER_STATUSES = [
    'جديد',
    'قيد المراجعة',
    'تم التأكيد',
    'قيد التجهيز',
    'تم الشحن',
    'خرج للتوصيل',
    'مكتمل',
    'ملغي',
];

function waqar_hydrate_products(PDO $pdo, array $rows): array {
    $imgStmt = $pdo->prepare(
        'SELECT id, image_url, sort_order FROM product_images WHERE product_id = ? ORDER BY sort_order ASC, id ASC'
    );
    $out = [];
    foreach ($rows as $row) {
        $imgStmt->execute([(int)$row['id']]);
        $imgs = $imgStmt->fetchAll();
        $row['sizes'] = json_decode((string)($row['sizes_json'] ?? '[]'), true) ?: [];
        $row['colors'] = json_decode((string)($row['colors_json'] ?? '[]'), true) ?: [];
        $row['images'] = array_map(static fn($i) => $i['image_url'], $imgs);
        $row['image_records'] = $imgs;
        $row['price'] = (float)$row['price'];
        $row['discount_price'] = $row['discount_price'] !== null ? (float)$row['discount_price'] : null;
        $row['stock_qty'] = (int)$row['stock_qty'];
        $row['is_featured'] = (int)$row['is_featured'];
        $row['is_bestseller'] = (int)$row['is_bestseller'];
        $row['sales_count'] = (int)$row['sales_count'];
        $row['views_count'] = (int)$row['views_count'];
        $out[] = $row;
    }
    return $out;
}

function waqar_settings_map(PDO $pdo): array {
    $rows = $pdo->query('SELECT setting_key, setting_value FROM settings')->fetchAll();
    $map = [];
    foreach ($rows as $r) {
        $map[$r['setting_key']] = $r['setting_value'];
    }
    return $map;
}

function waqar_oauth_status(array $oauthConfig): array {
    return [
        'google' => !empty($oauthConfig['google']['client_id']) && !empty($oauthConfig['google']['client_secret']),
        'facebook' => !empty($oauthConfig['facebook']['app_id']) && !empty($oauthConfig['facebook']['app_secret']),
        'apple' => !empty($oauthConfig['apple']['client_id']) && !empty($oauthConfig['apple']['team_id'])
            && !empty($oauthConfig['apple']['key_id']) && !empty($oauthConfig['apple']['private_key']),
    ];
}

try {
    $pdo = waqar_db();
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    $route = trim((string)($_GET['route'] ?? ''), '/');
    if ($route === '') {
        $uriPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
        $route = trim(preg_replace('#^/api/?#', '', $uriPath), '/');
    }

    // 1. Storefront Bootstrap
    if ($method === 'GET' && $route === 'storefront') {
        $settings = waqar_settings_map($pdo);
        $categories = $pdo->query(
            'SELECT id, name_ar, name_en, slug, description_ar, image_url, sort_order, is_active
             FROM categories WHERE is_active = 1 ORDER BY sort_order ASC, id ASC'
        )->fetchAll();

        $rawProducts = $pdo->query(
            "SELECT p.*, c.name_ar AS category_name_ar, c.name_en AS category_name_en, c.slug AS category_slug
             FROM products p
             JOIN categories c ON c.id = p.category_id
             WHERE p.status = 'active' AND c.is_active = 1
             ORDER BY p.id DESC"
        )->fetchAll();

        $govs = $pdo->query(
            'SELECT id, name_ar, name_en, delivery_fee, cities_json FROM governorates WHERE is_active = 1 ORDER BY id ASC'
        )->fetchAll();
        foreach ($govs as &$g) {
            $g['delivery_fee'] = (float)$g['delivery_fee'];
            $g['cities'] = json_decode((string)($g['cities_json'] ?? '[]'), true) ?: [];
        }
        unset($g);

        $discounts = $pdo->query(
            'SELECT id, title_ar, code, discount_percent, start_date, end_date FROM discounts WHERE is_active = 1'
        )->fetchAll();

        waqar_json([
            'settings' => $settings,
            'categories' => $categories,
            'products' => waqar_hydrate_products($pdo, $rawProducts),
            'governorates' => $govs,
            'discounts' => $discounts,
            'oauth' => waqar_oauth_status($oauthConfig),
        ]);
    }

    // 2. Single Product Details
    if ($method === 'GET' && preg_match('#^products/(\d+)$#', $route, $m)) {
        $id = (int)$m[1];
        $pdo->prepare('UPDATE products SET views_count = views_count + 1 WHERE id = ?')->execute([$id]);
        $stmt = $pdo->prepare(
            "SELECT p.*, c.name_ar AS category_name_ar, c.name_en AS category_name_en, c.slug AS category_slug
             FROM products p
             JOIN categories c ON c.id = p.category_id
             WHERE p.id = ? AND p.status = 'active' LIMIT 1"
        );
        $stmt->execute([$id]);
        $row = $stmt->fetch();
        if (!$row) {
            waqar_json(['error' => 'المنتج غير موجود'], 404);
        }
        $relStmt = $pdo->prepare(
            "SELECT p.*, c.name_ar AS category_name_ar, c.name_en AS category_name_en, c.slug AS category_slug
             FROM products p
             JOIN categories c ON c.id = p.category_id
             WHERE p.category_id = ? AND p.id != ? AND p.status = 'active'
             ORDER BY p.sales_count DESC LIMIT 4"
        );
        $relStmt->execute([(int)$row['category_id'], $id]);
        $relatedRows = $relStmt->fetchAll();

        waqar_json([
            'product' => waqar_hydrate_products($pdo, [$row])[0],
            'related' => waqar_hydrate_products($pdo, $relatedRows),
        ]);
    }

    // 3. Customer Auth: Register
    if ($method === 'POST' && $route === 'auth/register') {
        $body = waqar_body();
        $first = trim((string)($body['first_name'] ?? ''));
        $last = trim((string)($body['last_name'] ?? ''));
        $email = strtolower(trim((string)($body['email'] ?? '')));
        $phone = trim((string)($body['phone'] ?? ''));
        $password = (string)($body['password'] ?? '');
        $confirm = (string)($body['confirm_password'] ?? '');

        if ($first === '' || $last === '' || $email === '' || $phone === '' || $password === '') {
            waqar_json(['error' => 'جميع الحقول مطلوبة لإنشاء الحساب'], 400);
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            waqar_json(['error' => 'صيغة البريد الإلكتروني غير صحيحة'], 400);
        }
        if (strlen($password) < 8) {
            waqar_json(['error' => 'يجب أن تكون كلمة المرور 8 أحرف على الأقل'], 400);
        }
        if ($password !== $confirm) {
            waqar_json(['error' => 'كلمتا المرور غير متطابقتين'], 400);
        }

        $chk = $pdo->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
        $chk->execute([$email]);
        if ($chk->fetch()) {
            waqar_json(['error' => 'هذا البريد الإلكتروني مسجل مسبقاً'], 409);
        }

        $hash = password_hash($password, PASSWORD_DEFAULT);
        $ins = $pdo->prepare(
            "INSERT INTO users (first_name, last_name, email, phone, password_hash, role, oauth_provider)
             VALUES (?, ?, ?, ?, ?, 'customer', 'local')"
        );
        $ins->execute([$first, $last, $email, $phone, $hash]);
        $userId = (int)$pdo->lastInsertId();
        $session = waqar_create_session($pdo, 'customer', $userId);

        $uStmt = $pdo->prepare('SELECT id, first_name, last_name, email, phone, oauth_provider, created_at FROM users WHERE id = ?');
        $uStmt->execute([$userId]);
        waqar_json(['token' => $session['token'], 'user' => $uStmt->fetch()], 201);
    }

    // 4. Customer Auth: Login
    if ($method === 'POST' && $route === 'auth/login') {
        $body = waqar_body();
        $email = strtolower(trim((string)($body['email'] ?? '')));
        $password = (string)($body['password'] ?? '');

        $stmt = $pdo->prepare(
            'SELECT id, first_name, last_name, email, phone, password_hash, is_banned, oauth_provider, created_at FROM users WHERE email = ? LIMIT 1'
        );
        $stmt->execute([$email]);
        $user = $stmt->fetch();

        if (!$user || !$user['password_hash'] || !password_verify($password, (string)$user['password_hash'])) {
            waqar_json(['error' => 'البريد الإلكتروني أو كلمة المرور غير صحيحة'], 401);
        }
        if ((int)$user['is_banned'] === 1) {
            waqar_json(['error' => 'تم تعليق هذا الحساب، يرجى التواصل مع خدمة العملاء'], 403);
        }

        $session = waqar_create_session($pdo, 'customer', (int)$user['id']);
        unset($user['password_hash'], $user['is_banned']);
        waqar_json(['token' => $session['token'], 'user' => $user]);
    }

    if ($method === 'POST' && $route === 'auth/logout') {
        $raw = waqar_bearer_token();
        if ($raw) {
            $pdo->prepare('DELETE FROM sessions WHERE token_hash = ?')->execute([hash('sha256', $raw)]);
        }
        waqar_json(['ok' => true]);
    }

    if ($method === 'GET' && $route === 'auth/me') {
        $session = waqar_require_customer($pdo);
        $stmt = $pdo->prepare('SELECT id, first_name, last_name, email, phone, oauth_provider, created_at FROM users WHERE id = ?');
        $stmt->execute([$session['subject_id']]);
        waqar_json(['user' => $stmt->fetch()]);
    }

    if ($method === 'PUT' && $route === 'auth/profile') {
        $session = waqar_require_customer($pdo);
        $body = waqar_body();
        $first = trim((string)($body['first_name'] ?? ''));
        $last = trim((string)($body['last_name'] ?? ''));
        $phone = trim((string)($body['phone'] ?? ''));
        $newPass = (string)($body['new_password'] ?? '');

        if ($first === '' || $last === '' || $phone === '') {
            waqar_json(['error' => 'الاسم الأول واسم العائلة ورقم الهاتف مطلوبة'], 400);
        }
        if ($newPass !== '') {
            if (strlen($newPass) < 8) {
                waqar_json(['error' => 'كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل'], 400);
            }
            $pdo->prepare('UPDATE users SET first_name = ?, last_name = ?, phone = ?, password_hash = ? WHERE id = ?')
                ->execute([$first, $last, $phone, password_hash($newPass, PASSWORD_DEFAULT), $session['subject_id']]);
        } else {
            $pdo->prepare('UPDATE users SET first_name = ?, last_name = ?, phone = ? WHERE id = ?')
                ->execute([$first, $last, $phone, $session['subject_id']]);
        }

        $stmt = $pdo->prepare('SELECT id, first_name, last_name, email, phone, oauth_provider, created_at FROM users WHERE id = ?');
        $stmt->execute([$session['subject_id']]);
        waqar_json(['user' => $stmt->fetch()]);
    }

    // 5. Forgot & Reset Password
    if ($method === 'POST' && $route === 'auth/forgot-password') {
        $body = waqar_body();
        $email = strtolower(trim((string)($body['email'] ?? '')));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            waqar_json(['error' => 'يرجى إدخال بريد إلكتروني صحيح'], 400);
        }
        $stmt = $pdo->prepare('SELECT id, email FROM users WHERE email = ? LIMIT 1');
        $stmt->execute([$email]);
        $user = $stmt->fetch();
        if ($user) {
            $code = (string)random_int(100000, 999999);
            $expires = date('Y-m-d H:i:s', time() + 1800);
            $pdo->prepare('INSERT INTO password_resets (user_id, email, token_hash, expires_at) VALUES (?, ?, ?, ?)')
                ->execute([$user['id'], $user['email'], hash('sha256', $code), $expires]);

            if (!empty($oauthConfig['smtp']['from'])) {
                @mail(
                    $user['email'],
                    'رمز استعادة كلمة المرور - متجر وَقَــــار',
                    "رمز استعادة كلمة المرور الخاص بك هو: {$code}\nصالح لمدة 30 دقيقة.",
                    'From: ' . $oauthConfig['smtp']['from']
                );
            }
        }
        waqar_json([
            'ok' => true,
            'message' => 'إذا كان البريد مسجلاً لدينا، تم إنشاء رمز استعادة صالح لمدة 30 دقيقة.',
        ]);
    }

    if ($method === 'POST' && $route === 'auth/reset-password') {
        $body = waqar_body();
        $email = strtolower(trim((string)($body['email'] ?? '')));
        $code = trim((string)($body['code'] ?? ''));
        $newPass = (string)($body['new_password'] ?? '');
        if ($email === '' || $code === '' || strlen($newPass) < 8) {
            waqar_json(['error' => 'تحقق من البريد والرمز وكلمة المرور الجديدة (8 أحرف فأكثر)'], 400);
        }
        $stmt = $pdo->prepare(
            'SELECT id, user_id, expires_at, used_at FROM password_resets WHERE email = ? AND token_hash = ? ORDER BY id DESC LIMIT 1'
        );
        $stmt->execute([$email, hash('sha256', $code)]);
        $reset = $stmt->fetch();
        if (!$reset || $reset['used_at'] !== null || strtotime((string)$reset['expires_at']) < time()) {
            waqar_json(['error' => 'رمز الاستعادة غير صالح أو منتهي الصلاحية'], 400);
        }
        $pdo->prepare('UPDATE users SET password_hash = ? WHERE id = ?')
            ->execute([password_hash($newPass, PASSWORD_DEFAULT), $reset['user_id']]);
        $pdo->prepare('UPDATE password_resets SET used_at = NOW() WHERE id = ?')->execute([$reset['id']]);
        waqar_json(['ok' => true, 'message' => 'تم تحديث كلمة المرور بنجاح، يمكنك تسجيل الدخول الآن.']);
    }

    // 6. Real OAuth Start & Callback (Google, Facebook, Apple)
    if ($method === 'GET' && $route === 'auth/oauth/status') {
        waqar_json(waqar_oauth_status($oauthConfig));
    }

    if ($method === 'GET' && preg_match('#^auth/oauth/(google|facebook|apple)/start$#', $route, $m)) {
        if (session_status() !== PHP_SESSION_ACTIVE) {
            session_start();
        }
        $provider = $m[1];
        $status = waqar_oauth_status($oauthConfig);
        if (empty($status[$provider])) {
            waqar_json(['error' => "يتطلب تسجيل الدخول عبر {$provider} إعداد مفاتيح التطبيق في /config/oauth.php"], 503);
        }
        $state = bin2hex(random_bytes(16));
        $_SESSION['waqar_oauth_state'] = $state;
        $_SESSION['waqar_oauth_provider'] = $provider;
        $baseUrl = waqar_base_url();

        if ($provider === 'google') {
            $q = http_build_query([
                'client_id' => $oauthConfig['google']['client_id'],
                'redirect_uri' => "{$baseUrl}/api/auth/oauth/google/callback",
                'response_type' => 'code',
                'scope' => 'openid email profile',
                'state' => $state,
            ]);
            header("Location: https://accounts.google.com/o/oauth2/v2/auth?{$q}");
            exit;
        }
        if ($provider === 'facebook') {
            $q = http_build_query([
                'client_id' => $oauthConfig['facebook']['app_id'],
                'redirect_uri' => "{$baseUrl}/api/auth/oauth/facebook/callback",
                'scope' => 'email,public_profile',
                'state' => $state,
            ]);
            header("Location: https://www.facebook.com/v19.0/dialog/oauth?{$q}");
            exit;
        }
        $q = http_build_query([
            'client_id' => $oauthConfig['apple']['client_id'],
            'redirect_uri' => "{$baseUrl}/api/auth/oauth/apple/callback",
            'response_type' => 'code',
            'response_mode' => 'form_post',
            'scope' => 'name email',
            'state' => $state,
        ]);
        header("Location: https://appleid.apple.com/auth/authorize?{$q}");
        exit;
    }

    if (preg_match('#^auth/oauth/(google|facebook|apple)/callback$#', $route, $m)) {
        if (session_status() !== PHP_SESSION_ACTIVE) {
            session_start();
        }
        $provider = $m[1];
        $state = (string)($_REQUEST['state'] ?? '');
        $code = (string)($_REQUEST['code'] ?? '');
        $expectedState = (string)($_SESSION['waqar_oauth_state'] ?? '');
        unset($_SESSION['waqar_oauth_state'], $_SESSION['waqar_oauth_provider']);

        if ($state === '' || $code === '' || !hash_equals($expectedState, $state)) {
            http_response_code(400);
            exit('Invalid OAuth state.');
        }

        $baseUrl = waqar_base_url();
        $email = '';
        $first = 'عميل';
        $last = 'وقار';
        $subject = '';

        if ($provider === 'google') {
            $ch = curl_init('https://oauth2.googleapis.com/token');
            curl_setopt_array($ch, [
                CURLOPT_POST => true,
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_POSTFIELDS => http_build_query([
                    'code' => $code,
                    'client_id' => $oauthConfig['google']['client_id'],
                    'client_secret' => $oauthConfig['google']['client_secret'],
                    'redirect_uri' => "{$baseUrl}/api/auth/oauth/google/callback",
                    'grant_type' => 'authorization_code',
                ]),
            ]);
            $tokenResp = json_decode((string)curl_exec($ch), true);
            curl_close($ch);
            $accessToken = $tokenResp['access_token'] ?? '';
            if (!$accessToken) exit('Google token exchange failed.');

            $ch2 = curl_init('https://www.googleapis.com/oauth2/v3/userinfo');
            curl_setopt_array($ch2, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_HTTPHEADER => ["Authorization: Bearer {$accessToken}"],
            ]);
            $profile = json_decode((string)curl_exec($ch2), true);
            curl_close($ch2);
            $email = strtolower((string)($profile['email'] ?? ''));
            $first = (string)($profile['given_name'] ?? 'عميل');
            $last = (string)($profile['family_name'] ?? 'وقار');
            $subject = (string)($profile['sub'] ?? '');
        } elseif ($provider === 'facebook') {
            $url = 'https://graph.facebook.com/v19.0/oauth/access_token?' . http_build_query([
                'client_id' => $oauthConfig['facebook']['app_id'],
                'client_secret' => $oauthConfig['facebook']['app_secret'],
                'redirect_uri' => "{$baseUrl}/api/auth/oauth/facebook/callback",
                'code' => $code,
            ]);
            $tokenResp = json_decode((string)@file_get_contents($url), true);
            $accessToken = $tokenResp['access_token'] ?? '';
            if (!$accessToken) exit('Facebook token exchange failed.');
            $pUrl = 'https://graph.facebook.com/me?fields=id,first_name,last_name,email&access_token=' . urlencode($accessToken);
            $profile = json_decode((string)@file_get_contents($pUrl), true);
            $subject = (string)($profile['id'] ?? '');
            $email = strtolower((string)($profile['email'] ?? "{$subject}@facebook.waqar.local"));
            $first = (string)($profile['first_name'] ?? 'عميل');
            $last = (string)($profile['last_name'] ?? 'وقار');
        } else {
            exit('Apple JWT client_secret exchange requires signing library setup on your hosting.');
        }

        if ($email === '') exit('Unable to verify email.');

        $uStmt = $pdo->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
        $uStmt->execute([$email]);
        $existing = $uStmt->fetch();
        if (!$existing) {
            $pdo->prepare(
                "INSERT INTO users (first_name, last_name, email, phone, password_hash, role, oauth_provider, oauth_subject)
                 VALUES (?, ?, ?, '', '', 'customer', ?, ?)"
            )->execute([$first, $last, $email, $provider, $subject]);
            $userId = (int)$pdo->lastInsertId();
        } else {
            $userId = (int)$existing['id'];
        }
        $session = waqar_create_session($pdo, 'customer', $userId);
        header('Content-Type: text/html; charset=UTF-8');
        $tokJson = json_encode($session['token']);
        echo "<!doctype html><html lang=\"ar\" dir=\"rtl\"><body><script>if(window.opener){window.opener.postMessage({type:'waqar-oauth-success',token:{$tokJson}},window.location.origin);window.close();}</script><p>تم تسجيل الدخول بنجاح.</p></body></html>";
        exit;
    }

    // 7. Cart (Protected)
    if ($method === 'GET' && $route === 'cart') {
        $session = waqar_require_customer($pdo);
        $stmt = $pdo->prepare(
            "SELECT ci.id, ci.product_id, ci.selected_size, ci.selected_color, ci.quantity,
                    p.name_ar, p.name_en, p.price, p.discount_price, p.stock_qty, p.status,
                    (SELECT image_url FROM product_images WHERE product_id = p.id ORDER BY sort_order ASC, id ASC LIMIT 1) AS image_url
             FROM cart_items ci
             JOIN products p ON p.id = ci.product_id
             WHERE ci.user_id = ? ORDER BY ci.id DESC"
        );
        $stmt->execute([$session['subject_id']]);
        waqar_json(['items' => $stmt->fetchAll()]);
    }

    if ($method === 'POST' && $route === 'cart') {
        $session = waqar_require_customer($pdo);
        $body = waqar_body();
        $productId = (int)($body['product_id'] ?? 0);
        $qty = max(1, min(20, (int)($body['quantity'] ?? 1)));
        $size = trim((string)($body['selected_size'] ?? ''));
        $color = trim((string)($body['selected_color'] ?? ''));

        $pStmt = $pdo->prepare("SELECT id, stock_qty, status FROM products WHERE id = ? AND status = 'active' LIMIT 1");
        $pStmt->execute([$productId]);
        $prod = $pStmt->fetch();
        if (!$prod) waqar_json(['error' => 'المنتج غير متوفر حالياً'], 404);
        if ((int)$prod['stock_qty'] < $qty) waqar_json(['error' => 'الكمية المطلوبة غير متوفرة في المخزون'], 400);

        $chk = $pdo->prepare(
            'SELECT id, quantity FROM cart_items WHERE user_id = ? AND product_id = ? AND selected_size = ? AND selected_color = ? LIMIT 1'
        );
        $chk->execute([$session['subject_id'], $productId, $size, $color]);
        $existing = $chk->fetch();
        if ($existing) {
            $nextQty = min((int)$prod['stock_qty'], (int)$existing['quantity'] + $qty);
            $pdo->prepare('UPDATE cart_items SET quantity = ? WHERE id = ?')->execute([$nextQty, $existing['id']]);
        } else {
            $pdo->prepare(
                'INSERT INTO cart_items (user_id, product_id, selected_size, selected_color, quantity) VALUES (?, ?, ?, ?, ?)'
            )->execute([$session['subject_id'], $productId, $size, $color, $qty]);
        }
        waqar_json(['ok' => true], 201);
    }

    if ($method === 'PATCH' && preg_match('#^cart/(\d+)$#', $route, $m)) {
        $session = waqar_require_customer($pdo);
        $cartId = (int)$m[1];
        $qty = (int)(waqar_body()['quantity'] ?? 0);
        if ($qty < 1) waqar_json(['error' => 'بيانات الكمية غير صالحة'], 400);

        $stmt = $pdo->prepare(
            'SELECT ci.id, p.stock_qty FROM cart_items ci JOIN products p ON p.id = ci.product_id WHERE ci.id = ? AND ci.user_id = ? LIMIT 1'
        );
        $stmt->execute([$cartId, $session['subject_id']]);
        $item = $stmt->fetch();
        if (!$item) waqar_json(['error' => 'العنصر غير موجود في السلة'], 404);
        $clamped = min((int)$item['stock_qty'], $qty);
        $pdo->prepare('UPDATE cart_items SET quantity = ? WHERE id = ? AND user_id = ?')
            ->execute([$clamped, $cartId, $session['subject_id']]);
        waqar_json(['ok' => true]);
    }

    if ($method === 'DELETE' && preg_match('#^cart/(\d+)$#', $route, $m)) {
        $session = waqar_require_customer($pdo);
        $pdo->prepare('DELETE FROM cart_items WHERE id = ? AND user_id = ?')->execute([(int)$m[1], $session['subject_id']]);
        waqar_json(['ok' => true]);
    }

    // 8. Checkout & Orders (PDO Transaction)
    if ($method === 'POST' && $route === 'orders') {
        $session = waqar_require_customer($pdo);
        $body = waqar_body();
        $first = trim((string)($body['first_name'] ?? ''));
        $last = trim((string)($body['last_name'] ?? ''));
        $phone = trim((string)($body['phone'] ?? ''));
        $gov = trim((string)($body['governorate'] ?? ''));
        $city = trim((string)($body['city'] ?? ''));
        $address = trim((string)($body['address_details'] ?? ''));
        $notes = trim((string)($body['notes'] ?? ''));
        $code = strtoupper(trim((string)($body['discount_code'] ?? '')));

        if ($first === '' || $last === '' || $phone === '' || $gov === '' || $city === '' || $address === '') {
            waqar_json(['error' => 'يرجى إكمال جميع بيانات التوصيل المطلوبة'], 400);
        }

        $gStmt = $pdo->prepare('SELECT delivery_fee FROM governorates WHERE name_ar = ? AND is_active = 1 LIMIT 1');
        $gStmt->execute([$gov]);
        $govRow = $gStmt->fetch();
        if (!$govRow) waqar_json(['error' => 'المحافظة المختارة غير متاحة للتوصيل'], 400);

        $cStmt = $pdo->prepare(
            "SELECT ci.id, ci.product_id, ci.selected_size, ci.selected_color, ci.quantity,
                    p.name_ar, p.price, p.discount_price, p.stock_qty, p.status,
                    (SELECT image_url FROM product_images WHERE product_id = p.id ORDER BY sort_order ASC, id ASC LIMIT 1) AS image_url
             FROM cart_items ci
             JOIN products p ON p.id = ci.product_id
             WHERE ci.user_id = ?"
        );
        $cStmt->execute([$session['subject_id']]);
        $cartRows = $cStmt->fetchAll();
        if (empty($cartRows)) waqar_json(['error' => 'سلة التسوق فارغة'], 400);

        $subtotal = 0.0;
        $prodSavings = 0.0;
        foreach ($cartRows as $item) {
            if ($item['status'] !== 'active' || (int)$item['stock_qty'] < (int)$item['quantity']) {
                waqar_json(['error' => "الكمية المطلوبة من \"{$item['name_ar']}\" غير متوفرة حالياً"], 400);
            }
            $price = (float)$item['price'];
            $disc = $item['discount_price'] !== null ? (float)$item['discount_price'] : null;
            $unit = ($disc !== null && $disc > 0 && $disc < $price) ? $disc : $price;
            $subtotal += $unit * (int)$item['quantity'];
            if ($disc !== null && $disc > 0 && $disc < $price) {
                $prodSavings += ($price - $disc) * (int)$item['quantity'];
            }
        }

        $promoDiscount = 0.0;
        if ($code !== '') {
            $dStmt = $pdo->prepare('SELECT discount_percent FROM discounts WHERE code = ? AND is_active = 1 LIMIT 1');
            $dStmt->execute([$code]);
            $coupon = $dStmt->fetch();
            if ($coupon && (float)$coupon['discount_percent'] > 0) {
                $promoDiscount = round(($subtotal * (float)$coupon['discount_percent']) / 100, 2);
            }
        }

        $deliveryFee = (float)$govRow['delivery_fee'];
        $total = max(0.0, $subtotal - $promoDiscount + $deliveryFee);
        $orderNumber = 'WQR-' . date('Y') . '-' . random_int(10000, 99999);

        $pdo->beginTransaction();
        try {
            $oStmt = $pdo->prepare(
                "INSERT INTO orders (
                    order_number, user_id, first_name, last_name, phone, governorate, city,
                    address_details, notes, subtotal, discount_total, delivery_fee, total, status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'جديد')"
            );
            $oStmt->execute([
                $orderNumber,
                $session['subject_id'],
                $first,
                $last,
                $phone,
                $gov,
                $city,
                $address,
                $notes,
                $subtotal,
                $prodSavings + $promoDiscount,
                $deliveryFee,
                $total,
            ]);
            $orderId = (int)$pdo->lastInsertId();

            $itemIns = $pdo->prepare(
                'INSERT INTO order_items (order_id, product_id, product_name, product_image, selected_size, selected_color, quantity, unit_price, line_total)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
            );
            $stockUpd = $pdo->prepare(
                'UPDATE products SET stock_qty = stock_qty - ?, sales_count = sales_count + ? WHERE id = ?'
            );

            foreach ($cartRows as $item) {
                $price = (float)$item['price'];
                $disc = $item['discount_price'] !== null ? (float)$item['discount_price'] : null;
                $unit = ($disc !== null && $disc > 0 && $disc < $price) ? $disc : $price;
                $qty = (int)$item['quantity'];
                $itemIns->execute([
                    $orderId,
                    (int)$item['product_id'],
                    $item['name_ar'],
                    (string)($item['image_url'] ?? ''),
                    $item['selected_size'],
                    $item['selected_color'],
                    $qty,
                    $unit,
                    $unit * $qty,
                ]);
                $stockUpd->execute([$qty, $qty, (int)$item['product_id']]);
            }

            $pdo->prepare('DELETE FROM cart_items WHERE user_id = ?')->execute([$session['subject_id']]);
            $pdo->commit();

            $created = $pdo->prepare('SELECT * FROM orders WHERE id = ?');
            $created->execute([$orderId]);
            $ord = $created->fetch();
            $itStmt = $pdo->prepare('SELECT * FROM order_items WHERE order_id = ?');
            $itStmt->execute([$orderId]);
            $ord['items'] = $itStmt->fetchAll();

            waqar_json(['order' => $ord], 201);
        } catch (Throwable $txErr) {
            $pdo->rollBack();
            throw $txErr;
        }
    }

    if ($method === 'GET' && $route === 'orders/my') {
        $session = waqar_require_customer($pdo);
        $stmt = $pdo->prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC');
        $stmt->execute([$session['subject_id']]);
        $orders = $stmt->fetchAll();
        $itStmt = $pdo->prepare('SELECT * FROM order_items WHERE order_id = ?');
        foreach ($orders as &$o) {
            $itStmt->execute([$o['id']]);
            $o['items'] = $itStmt->fetchAll();
        }
        waqar_json(['orders' => $orders]);
    }

    if ($method === 'GET' && preg_match('#^orders/track/([^/]+)$#', $route, $m)) {
        $orderNum = strtoupper(trim(urldecode($m[1])));
        $phone = trim((string)($_GET['phone'] ?? ''));
        $stmt = $pdo->prepare('SELECT * FROM orders WHERE order_number = ? LIMIT 1');
        $stmt->execute([$orderNum]);
        $order = $stmt->fetch();
        if (!$order) waqar_json(['error' => 'لم يتم العثور على طلب بهذا الرقم'], 404);

        $session = waqar_resolve_session($pdo);
        $isOwner = $session && $session['subject_type'] === 'customer' && (int)$session['subject_id'] === (int)$order['user_id'];
        if (!$isOwner && ($phone === '' || $phone !== (string)$order['phone'])) {
            waqar_json(['error' => 'يرجى إدخال رقم الهاتف المسجل في الطلب للتحقق'], 403);
        }

        $itStmt = $pdo->prepare('SELECT * FROM order_items WHERE order_id = ?');
        $itStmt->execute([$order['id']]);
        $order['items'] = $itStmt->fetchAll();
        waqar_json(['order' => $order]);
    }

    // 9. Admin Auth: Status, Bootstrap, Login
    if ($method === 'GET' && $route === 'admin/auth/status') {
        $count = (int)$pdo->query('SELECT COUNT(*) FROM admins')->fetchColumn();
        $envSet = defined('ADMIN_PASSWORD_OVERRIDE') && ADMIN_PASSWORD_OVERRIDE !== '';
        waqar_json(['needs_setup' => ($count === 0 && !$envSet), 'env_configured' => $envSet]);
    }

    if ($method === 'POST' && $route === 'admin/auth/bootstrap') {
        $count = (int)$pdo->query('SELECT COUNT(*) FROM admins')->fetchColumn();
        $envSet = defined('ADMIN_PASSWORD_OVERRIDE') && ADMIN_PASSWORD_OVERRIDE !== '';
        if ($count > 0 || $envSet) {
            waqar_json(['error' => 'تم إعداد حساب الإدارة مسبقاً'], 403);
        }
        $body = waqar_body();
        $username = trim((string)($body['username'] ?? 'admin')) ?: 'admin';
        $email = strtolower(trim((string)($body['email'] ?? '')));
        $password = (string)($body['password'] ?? '');
        if (strlen($password) < 8) {
            waqar_json(['error' => 'يجب أن تكون كلمة مرور المدير 8 أحرف على الأقل'], 400);
        }
        $pdo->prepare('INSERT INTO admins (username, email, password_hash) VALUES (?, ?, ?)')
            ->execute([$username, $email, password_hash($password, PASSWORD_DEFAULT)]);
        $adminId = (int)$pdo->lastInsertId();
        $session = waqar_create_session($pdo, 'admin', $adminId);
        waqar_json([
            'token' => $session['token'],
            'csrfToken' => $session['csrfToken'],
            'admin' => ['id' => $adminId, 'username' => $username, 'email' => $email],
        ], 201);
    }

    if ($method === 'POST' && $route === 'admin/auth/login') {
        $body = waqar_body();
        $username = trim((string)($body['username'] ?? ''));
        $password = (string)($body['password'] ?? '');
        if ($password === '') waqar_json(['error' => 'يرجى إدخال كلمة مرور الإدارة'], 400);

        if (defined('ADMIN_PASSWORD_OVERRIDE') && ADMIN_PASSWORD_OVERRIDE !== '') {
            if (!hash_equals(ADMIN_PASSWORD_OVERRIDE, $password)) {
                waqar_json(['error' => 'بيانات دخول الإدارة غير صحيحة'], 401);
            }
            $admin = $pdo->query('SELECT id, username, email FROM admins LIMIT 1')->fetch();
            if (!$admin) {
                $pdo->prepare('INSERT INTO admins (username, email, password_hash) VALUES (?, ?, ?)')
                    ->execute([$username ?: 'admin', '', password_hash($password, PASSWORD_DEFAULT)]);
                $admin = ['id' => (int)$pdo->lastInsertId(), 'username' => $username ?: 'admin', 'email' => ''];
            }
            $session = waqar_create_session($pdo, 'admin', (int)$admin['id']);
            waqar_json(['token' => $session['token'], 'csrfToken' => $session['csrfToken'], 'admin' => $admin]);
        }

        $stmt = $pdo->prepare('SELECT id, username, email, password_hash FROM admins WHERE username = ? OR email = ? LIMIT 1');
        $stmt->execute([$username, strtolower($username)]);
        $admin = $stmt->fetch();
        if (!$admin || !password_verify($password, (string)$admin['password_hash'])) {
            waqar_json(['error' => 'بيانات دخول الإدارة غير صحيحة'], 401);
        }
        $session = waqar_create_session($pdo, 'admin', (int)$admin['id']);
        unset($admin['password_hash']);
        waqar_json(['token' => $session['token'], 'csrfToken' => $session['csrfToken'], 'admin' => $admin]);
    }

    // 10. Admin Protected Endpoints
    if ($method === 'POST' && $route === 'admin/admins') {
        waqar_require_admin($pdo);
        $b = waqar_body();
        $username = trim((string)($b['username'] ?? ''));
        $email = strtolower(trim((string)($b['email'] ?? '')));
        $password = (string)($b['password'] ?? '');

        if ($username === '' || strlen($password) < 8) {
            waqar_json(['error' => 'اسم المستخدم وكلمة المرور (8 أحرف فأكثر) مطلوبان'], 400);
        }
        if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            waqar_json(['error' => 'صيغة البريد الإلكتروني غير صحيحة'], 400);
        }

        $chk = $pdo->prepare('SELECT id FROM admins WHERE username = ? LIMIT 1');
        $chk->execute([$username]);
        if ($chk->fetch()) {
            waqar_json(['error' => 'اسم مستخدم المدير مسجل مسبقاً'], 409);
        }

        $pdo->prepare('INSERT INTO admins (username, email, password_hash) VALUES (?, ?, ?)')
            ->execute([$username, $email, password_hash($password, PASSWORD_DEFAULT)]);

        waqar_json([
            'admin' => [
                'id' => (int)$pdo->lastInsertId(),
                'username' => $username,
                'email' => $email,
            ],
        ], 201);
    }

    if ($method === 'GET' && $route === 'admin/dashboard') {
        waqar_require_admin($pdo);
        $totalSales = (float)$pdo->query("SELECT COALESCE(SUM(total), 0) FROM orders WHERE status != 'ملغي'")->fetchColumn();
        $orderCount = (int)$pdo->query('SELECT COUNT(*) FROM orders')->fetchColumn();
        $newOrders = (int)$pdo->query("SELECT COUNT(*) FROM orders WHERE status = 'جديد'")->fetchColumn();
        $customerCount = (int)$pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
        $productCount = (int)$pdo->query('SELECT COUNT(*) FROM products')->fetchColumn();
        $outOfStock = (int)$pdo->query('SELECT COUNT(*) FROM products WHERE stock_qty <= 0')->fetchColumn();

        $bestsellers = waqar_hydrate_products($pdo, $pdo->query(
            'SELECT p.*, c.name_ar AS category_name_ar, c.slug AS category_slug FROM products p JOIN categories c ON c.id = p.category_id ORDER BY p.sales_count DESC LIMIT 5'
        )->fetchAll());

        $categories = $pdo->query('SELECT * FROM categories ORDER BY sort_order ASC, id ASC')->fetchAll();
        $products = waqar_hydrate_products($pdo, $pdo->query(
            'SELECT p.*, c.name_ar AS category_name_ar, c.slug AS category_slug FROM products p JOIN categories c ON c.id = p.category_id ORDER BY p.id DESC'
        )->fetchAll());

        $orders = $pdo->query('SELECT * FROM orders ORDER BY id DESC')->fetchAll();
        $itStmt = $pdo->prepare('SELECT * FROM order_items WHERE order_id = ?');
        foreach ($orders as &$o) {
            $itStmt->execute([$o['id']]);
            $o['items'] = $itStmt->fetchAll();
        }
        unset($o);

        $customers = $pdo->query(
            "SELECT u.id, u.first_name, u.last_name, u.email, u.phone, u.is_banned, u.oauth_provider, u.created_at,
                    (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS orders_count,
                    (SELECT COALESCE(SUM(total), 0) FROM orders o WHERE o.user_id = u.id AND o.status != 'ملغي') AS total_spent
             FROM users u ORDER BY u.id DESC"
        )->fetchAll();

        $discounts = $pdo->query('SELECT * FROM discounts ORDER BY id DESC')->fetchAll();
        $govs = $pdo->query('SELECT * FROM governorates ORDER BY id ASC')->fetchAll();
        foreach ($govs as &$g) {
            $g['delivery_fee'] = (float)$g['delivery_fee'];
            $g['cities'] = json_decode((string)($g['cities_json'] ?? '[]'), true) ?: [];
        }

        waqar_json([
            'stats' => [
                'total_sales' => $totalSales,
                'order_count' => $orderCount,
                'new_orders' => $newOrders,
                'customer_count' => $customerCount,
                'product_count' => $productCount,
                'out_of_stock' => $outOfStock,
            ],
            'bestsellers' => $bestsellers,
            'categories' => $categories,
            'products' => $products,
            'orders' => $orders,
            'customers' => $customers,
            'discounts' => $discounts,
            'governorates' => $govs,
            'settings' => waqar_settings_map($pdo),
        ]);
    }

    if ($method === 'POST' && $route === 'admin/categories') {
        waqar_require_admin($pdo);
        $b = waqar_body();
        $nameAr = trim((string)($b['name_ar'] ?? ''));
        $nameEn = trim((string)($b['name_en'] ?? ''));
        $slug = trim((string)($b['slug'] ?? '')) ?: 'cat-' . time();
        $desc = trim((string)($b['description_ar'] ?? ''));
        $img = trim((string)($b['image_url'] ?? '/src/assets/images/hero_thobe_editorial_1796688929087.jpg'));
        $sort = (int)($b['sort_order'] ?? 0);
        if ($nameAr === '' || !waqar_safe_url($img)) waqar_json(['error' => 'بيانات التصنيف غير صالحة'], 400);

        $pdo->prepare(
            'INSERT INTO categories (name_ar, name_en, slug, description_ar, image_url, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)'
        )->execute([$nameAr, $nameEn, $slug, $desc, $img, $sort]);
        waqar_json(['id' => (int)$pdo->lastInsertId()], 201);
    }

    if ($method === 'DELETE' && preg_match('#^admin/categories/(\d+)$#', $route, $m)) {
        waqar_require_admin($pdo);
        $id = (int)$m[1];
        $chk = $pdo->prepare('SELECT COUNT(*) FROM products WHERE category_id = ?');
        $chk->execute([$id]);
        if ((int)$chk->fetchColumn() > 0) waqar_json(['error' => 'لا يمكن حذف تصنيف يحتوي على منتجات مرتبطة به'], 400);
        $pdo->prepare('DELETE FROM categories WHERE id = ?')->execute([$id]);
        waqar_json(['ok' => true]);
    }

    if ($method === 'POST' && $route === 'admin/products') {
        waqar_require_admin($pdo);
        $b = waqar_body();
        $catId = (int)($b['category_id'] ?? 0);
        $nameAr = trim((string)($b['name_ar'] ?? ''));
        $nameEn = trim((string)($b['name_en'] ?? ''));
        $desc = trim((string)($b['description_ar'] ?? ''));
        $price = (float)($b['price'] ?? 0);
        $disc = !empty($b['discount_price']) ? (float)$b['discount_price'] : null;
        $stock = max(0, (int)($b['stock_qty'] ?? 0));
        $sizes = is_array($b['sizes'] ?? null) ? $b['sizes'] : [];
        $colors = is_array($b['colors'] ?? null) ? $b['colors'] : [];
        $images = array_values(array_filter((array)($b['images'] ?? []), static fn($u) => waqar_safe_url((string)$u)));
        $status = ($b['status'] ?? 'active') === 'hidden' ? 'hidden' : 'active';
        $feat = !empty($b['is_featured']) ? 1 : 0;
        $best = !empty($b['is_bestseller']) ? 1 : 0;

        if ($nameAr === '' || $price <= 0 || $catId <= 0) {
            waqar_json(['error' => 'يرجى إدخال اسم المنتج والتصنيف والسعر الصحيح'], 400);
        }
        $slug = 'waqar-' . time() . '-' . random_int(100, 999);
        $pdo->prepare(
            'INSERT INTO products (category_id, name_ar, name_en, slug, description_ar, price, discount_price, sizes_json, colors_json, stock_qty, status, is_featured, is_bestseller)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )->execute([
            $catId, $nameAr, $nameEn, $slug, $desc, $price, $disc,
            json_encode($sizes, JSON_UNESCAPED_UNICODE),
            json_encode($colors, JSON_UNESCAPED_UNICODE),
            $stock, $status, $feat, $best
        ]);
        $pid = (int)$pdo->lastInsertId();
        $finalImgs = !empty($images) ? $images : ['/src/assets/images/hero_thobe_editorial_1796688929087.jpg'];
        $imgIns = $pdo->prepare('INSERT INTO product_images (product_id, image_url, sort_order) VALUES (?, ?, ?)');
        foreach ($finalImgs as $idx => $url) {
            $imgIns->execute([$pid, $url, $idx]);
        }
        waqar_json(['id' => $pid], 201);
    }

    if ($method === 'PUT' && preg_match('#^admin/products/(\d+)$#', $route, $m)) {
        waqar_require_admin($pdo);
        $id = (int)$m[1];
        $b = waqar_body();
        $catId = (int)($b['category_id'] ?? 0);
        $nameAr = trim((string)($b['name_ar'] ?? ''));
        $nameEn = trim((string)($b['name_en'] ?? ''));
        $desc = trim((string)($b['description_ar'] ?? ''));
        $price = (float)($b['price'] ?? 0);
        $disc = !empty($b['discount_price']) ? (float)$b['discount_price'] : null;
        $stock = max(0, (int)($b['stock_qty'] ?? 0));
        $sizes = is_array($b['sizes'] ?? null) ? $b['sizes'] : [];
        $colors = is_array($b['colors'] ?? null) ? $b['colors'] : [];
        $images = array_values(array_filter((array)($b['images'] ?? []), static fn($u) => waqar_safe_url((string)$u)));
        $status = ($b['status'] ?? 'active') === 'hidden' ? 'hidden' : 'active';
        $feat = !empty($b['is_featured']) ? 1 : 0;
        $best = !empty($b['is_bestseller']) ? 1 : 0;

        $pdo->prepare(
            'UPDATE products SET category_id=?, name_ar=?, name_en=?, description_ar=?, price=?, discount_price=?, sizes_json=?, colors_json=?, stock_qty=?, status=?, is_featured=?, is_bestseller=? WHERE id=?'
        )->execute([
            $catId, $nameAr, $nameEn, $desc, $price, $disc,
            json_encode($sizes, JSON_UNESCAPED_UNICODE),
            json_encode($colors, JSON_UNESCAPED_UNICODE),
            $stock, $status, $feat, $best, $id
        ]);
        if (!empty($images)) {
            $pdo->prepare('DELETE FROM product_images WHERE product_id = ?')->execute([$id]);
            $imgIns = $pdo->prepare('INSERT INTO product_images (product_id, image_url, sort_order) VALUES (?, ?, ?)');
            foreach ($images as $idx => $url) {
                $imgIns->execute([$id, $url, $idx]);
            }
        }
        waqar_json(['ok' => true]);
    }

    if ($method === 'DELETE' && preg_match('#^admin/products/(\d+)$#', $route, $m)) {
        waqar_require_admin($pdo);
        $id = (int)$m[1];
        $chk = $pdo->prepare('SELECT COUNT(*) FROM order_items WHERE product_id = ?');
        $chk->execute([$id]);
        if ((int)$chk->fetchColumn() > 0) {
            $pdo->prepare("UPDATE products SET status = 'hidden' WHERE id = ?")->execute([$id]);
            waqar_json(['ok' => true, 'archived' => true]);
        }
        $pdo->prepare('DELETE FROM products WHERE id = ?')->execute([$id]);
        waqar_json(['ok' => true]);
    }

    if ($method === 'PATCH' && preg_match('#^admin/orders/(\d+)/status$#', $route, $m)) {
        waqar_require_admin($pdo);
        $status = trim((string)(waqar_body()['status'] ?? ''));
        if (!in_array($status, $ORDER_STATUSES, true)) waqar_json(['error' => 'حالة الطلب غير صالحة'], 400);
        $pdo->prepare('UPDATE orders SET status = ?, updated_at = NOW() WHERE id = ?')->execute([$status, (int)$m[1]]);
        waqar_json(['ok' => true]);
    }

    if ($method === 'PATCH' && preg_match('#^admin/customers/(\d+)/ban$#', $route, $m)) {
        waqar_require_admin($pdo);
        $banned = !empty(waqar_body()['is_banned']) ? 1 : 0;
        $pdo->prepare('UPDATE users SET is_banned = ? WHERE id = ?')->execute([$banned, (int)$m[1]]);
        waqar_json(['ok' => true]);
    }

    if ($method === 'POST' && $route === 'admin/discounts') {
        waqar_require_admin($pdo);
        $b = waqar_body();
        $title = trim((string)($b['title_ar'] ?? ''));
        $code = strtoupper(trim((string)($b['code'] ?? '')));
        $pct = (float)($b['discount_percent'] ?? 0);
        if ($title === '' || $code === '' || $pct <= 0 || $pct > 90) waqar_json(['error' => 'بيانات الخصم غير صالحة'], 400);
        $pdo->prepare(
            'INSERT INTO discounts (title_ar, code, discount_percent, start_date, end_date, is_active) VALUES (?, ?, ?, ?, ?, 1)'
        )->execute([$title, $code, $pct, (string)($b['start_date'] ?? ''), (string)($b['end_date'] ?? '')]);
        waqar_json(['id' => (int)$pdo->lastInsertId()], 201);
    }

    if ($method === 'PATCH' && preg_match('#^admin/discounts/(\d+)$#', $route, $m)) {
        waqar_require_admin($pdo);
        $active = !empty(waqar_body()['is_active']) ? 1 : 0;
        $pdo->prepare('UPDATE discounts SET is_active = ? WHERE id = ?')->execute([$active, (int)$m[1]]);
        waqar_json(['ok' => true]);
    }

    if ($method === 'PUT' && preg_match('#^admin/governorates/(\d+)$#', $route, $m)) {
        waqar_require_admin($pdo);
        $b = waqar_body();
        $fee = max(0.0, (float)($b['delivery_fee'] ?? 0));
        $cities = is_array($b['cities'] ?? null) ? $b['cities'] : [];
        $active = !empty($b['is_active']) ? 1 : 0;
        $pdo->prepare('UPDATE governorates SET delivery_fee = ?, cities_json = ?, is_active = ? WHERE id = ?')
            ->execute([$fee, json_encode($cities, JSON_UNESCAPED_UNICODE), $active, (int)$m[1]]);
        waqar_json(['ok' => true]);
    }

    if ($method === 'PUT' && $route === 'admin/settings') {
        waqar_require_admin($pdo);
        $updates = waqar_body()['settings'] ?? null;
        if (!is_array($updates)) waqar_json(['error' => 'بيانات الإعدادات غير صالحة'], 400);
        $upsert = $pdo->prepare(
            'INSERT INTO settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)'
        );
        foreach ($updates as $k => $v) {
            if ($k === 'logo_url' && !waqar_safe_url((string)$v)) {
                waqar_json(['error' => 'رابط الشعار غير صالح'], 400);
            }
            $upsert->execute([(string)$k, (string)$v]);
        }
        waqar_json(['ok' => true]);
    }

    // 11. Admin-Only Protected Database Backup Download
    if ($method === 'GET' && $route === 'admin/backup/database') {
        waqar_require_admin($pdo);
        $tables = ['categories', 'products', 'product_images', 'governorates', 'users', 'orders', 'order_items', 'discounts', 'settings'];
        $export = ['exported_at' => date('c'), 'store' => 'WAQAR', 'tables' => []];
        foreach ($tables as $t) {
            $export['tables'][$t] = $pdo->query("SELECT * FROM `{$t}`")->fetchAll();
        }
        $filename = 'waqar-db-backup-' . date('Y-m-d') . '.json';
        header('Content-Type: application/json; charset=UTF-8');
        header('Content-Disposition: attachment; filename="' . $filename . '"');
        echo json_encode($export, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
        exit;
    }

    if ($method === 'GET' && $route === 'admin/backup/sql') {
        waqar_require_admin($pdo);
        $sqlFile = dirname(__DIR__) . '/database/waqar_database.sql';
        if (!is_file($sqlFile)) waqar_json(['error' => 'ملف SQL غير متوفر'], 404);
        header('Content-Type: application/sql; charset=UTF-8');
        header('Content-Disposition: attachment; filename="waqar_database.sql"');
        readfile($sqlFile);
        exit;
    }

    waqar_json(['error' => 'المسار غير موجود'], 404);
} catch (Throwable $e) {
    waqar_log_error('API', $e);
    waqar_json(['error' => 'حدث خطأ داخلي في الخادم، يرجى مراجعة سجل الأخطاء'], 500);
}
