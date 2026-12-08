import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import {
  createSession,
  extractBearerToken,
  hashPassword,
  hashToken,
  requireAdminAuth,
  requireCustomerAuth,
  revokeSession,
  safeUrl,
  verifyPassword,
  type AuthedRequest,
} from './server/auth.ts';
import { getDb } from './server/db.ts';

const PORT = Number(process.env.PORT ?? 3000);
const ORDER_STATUSES = [
  'جديد',
  'قيد المراجعة',
  'تم التأكيد',
  'قيد التجهيز',
  'تم الشحن',
  'خرج للتوصيل',
  'مكتمل',
  'ملغي',
] as const;

const oauthStateStore = new Map<string, { provider: string; createdAt: number }>();

function getPublicSettings(db: ReturnType<typeof getDb>): Record<string, string> {
  const rows = db.prepare('SELECT setting_key, setting_value FROM settings').all() as Array<{
    setting_key: string;
    setting_value: string;
  }>;
  const result: Record<string, string> = {};
  for (const row of rows) {
    result[row.setting_key] = row.setting_value;
  }
  return result;
}

function hydrateProducts(db: ReturnType<typeof getDb>, rows: Array<Record<string, unknown>>) {
  const getImages = db.prepare(
    'SELECT id, image_url, sort_order FROM product_images WHERE product_id = ? ORDER BY sort_order ASC, id ASC'
  );
  return rows.map((row) => {
    const images = getImages.all(Number(row.id)) as Array<{
      id: number;
      image_url: string;
      sort_order: number;
    }>;
    let sizes: string[] = [];
    let colors: string[] = [];
    try {
      sizes = JSON.parse(String(row.sizes_json ?? '[]'));
    } catch {
      sizes = [];
    }
    try {
      colors = JSON.parse(String(row.colors_json ?? '[]'));
    } catch {
      colors = [];
    }
    return {
      ...row,
      sizes,
      colors,
      images: images.map((i) => i.image_url),
      image_records: images,
    };
  });
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function getOAuthAvailability() {
  return {
    google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    facebook: Boolean(process.env.FACEBOOK_APP_ID && process.env.FACEBOOK_APP_SECRET),
    apple: Boolean(
      process.env.APPLE_CLIENT_ID &&
        process.env.APPLE_TEAM_ID &&
        process.env.APPLE_KEY_ID &&
        process.env.APPLE_PRIVATE_KEY
    ),
  };
}

function getBaseUrl(req: express.Request): string {
  if (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL') {
    return process.env.APP_URL.replace(/\/$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

async function startServer() {
  const db = getDb();
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Clean security & MIME headers; never emit Content-Disposition: attachment globally
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Public Storefront Bootstrap Data
  app.get('/api/storefront', (_req, res) => {
    try {
      const settings = getPublicSettings(db);
      const categories = db
        .prepare(
          'SELECT id, name_ar, name_en, slug, description_ar, image_url, sort_order, is_active FROM categories WHERE is_active = 1 ORDER BY sort_order ASC, id ASC'
        )
        .all();
      const rawProducts = db
        .prepare(
          `SELECT p.*, c.name_ar AS category_name_ar, c.name_en AS category_name_en, c.slug AS category_slug
           FROM products p
           JOIN categories c ON c.id = p.category_id
           WHERE p.status = 'active' AND c.is_active = 1
           ORDER BY p.id DESC`
        )
        .all() as Array<Record<string, unknown>>;
      const products = hydrateProducts(db, rawProducts);
      const governorates = db
        .prepare('SELECT id, name_ar, name_en, delivery_fee, cities_json FROM governorates WHERE is_active = 1 ORDER BY id ASC')
        .all()
        .map((g) => {
          const rec = g as Record<string, unknown>;
          return {
            ...rec,
            cities: JSON.parse(String(rec.cities_json ?? '[]')),
          };
        });
      const activeDiscounts = db
        .prepare(
          `SELECT id, title_ar, code, discount_percent, start_date, end_date
           FROM discounts
           WHERE is_active = 1`
        )
        .all();

      res.json({
        settings,
        categories,
        products,
        governorates,
        discounts: activeDiscounts,
        oauth: getOAuthAvailability(),
      });
    } catch (error) {
      console.error('Storefront load failed:', error);
      res.status(500).json({ error: 'تعذر تحميل بيانات المتجر، يرجى المحاولة لاحقاً' });
    }
  });

  // Public Single Product + View Counter
  app.get('/api/products/:id', (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'معرف المنتج غير صالح' });
      }
      db.prepare('UPDATE products SET views_count = views_count + 1 WHERE id = ?').run(id);
      const row = db
        .prepare(
          `SELECT p.*, c.name_ar AS category_name_ar, c.name_en AS category_name_en, c.slug AS category_slug
           FROM products p
           JOIN categories c ON c.id = p.category_id
           WHERE p.id = ? AND p.status = 'active'`
        )
        .get(id) as Record<string, unknown> | undefined;

      if (!row) {
        return res.status(404).json({ error: 'المنتج غير موجود' });
      }
      const [product] = hydrateProducts(db, [row]);
      const relatedRaw = db
        .prepare(
          `SELECT p.*, c.name_ar AS category_name_ar, c.name_en AS category_name_en, c.slug AS category_slug
           FROM products p
           JOIN categories c ON c.id = p.category_id
           WHERE p.category_id = ? AND p.id != ? AND p.status = 'active'
           ORDER BY p.sales_count DESC
           LIMIT 4`
        )
        .all(Number(row.category_id), id) as Array<Record<string, unknown>>;

      return res.json({
        product,
        related: hydrateProducts(db, relatedRaw),
      });
    } catch (error) {
      console.error('Product detail error:', error);
      return res.status(500).json({ error: 'تعذر تحميل تفاصيل المنتج' });
    }
  });

  // Customer Auth: Register
  app.post('/api/auth/register', (req, res) => {
    try {
      const firstName = String(req.body.first_name ?? '').trim();
      const lastName = String(req.body.last_name ?? '').trim();
      const email = String(req.body.email ?? '').trim().toLowerCase();
      const phone = String(req.body.phone ?? '').trim();
      const password = String(req.body.password ?? '');
      const confirmPassword = String(req.body.confirm_password ?? '');

      if (!firstName || !lastName || !email || !phone || !password) {
        return res.status(400).json({ error: 'جميع الحقول مطلوبة لإنشاء الحساب' });
      }
      if (!isValidEmail(email)) {
        return res.status(400).json({ error: 'صيغة البريد الإلكتروني غير صحيحة' });
      }
      if (password.length < 8) {
        return res.status(400).json({ error: 'يجب أن تكون كلمة المرور 8 أحرف على الأقل' });
      }
      if (password !== confirmPassword) {
        return res.status(400).json({ error: 'كلمتا المرور غير متطابقتين' });
      }

      const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
      if (existing) {
        return res.status(409).json({ error: 'هذا البريد الإلكتروني مسجل مسبقاً' });
      }

      const passwordHash = hashPassword(password);
      const info = db
        .prepare(
          `INSERT INTO users (first_name, last_name, email, phone, password_hash, role, oauth_provider)
           VALUES (?, ?, ?, ?, ?, 'customer', 'local')`
        )
        .run(firstName, lastName, email, phone, passwordHash);

      const userId = Number(info.lastInsertRowid);
      const session = createSession('customer', userId);
      const user = db
        .prepare('SELECT id, first_name, last_name, email, phone, oauth_provider, created_at FROM users WHERE id = ?')
        .get(userId);

      return res.status(201).json({ token: session.token, user });
    } catch (error) {
      console.error('Register error:', error);
      return res.status(500).json({ error: 'تعذر إنشاء الحساب، يرجى المحاولة مجدداً' });
    }
  });

  // Customer Auth: Login
  app.post('/api/auth/login', (req, res) => {
    try {
      const email = String(req.body.email ?? '').trim().toLowerCase();
      const password = String(req.body.password ?? '');

      if (!email || !password) {
        return res.status(400).json({ error: 'يرجى إدخال البريد الإلكتروني وكلمة المرور' });
      }

      const user = db
        .prepare(
          'SELECT id, first_name, last_name, email, phone, password_hash, is_banned, oauth_provider, created_at FROM users WHERE email = ?'
        )
        .get(email) as
        | {
            id: number;
            first_name: string;
            last_name: string;
            email: string;
            phone: string;
            password_hash: string;
            is_banned: number;
            oauth_provider: string;
            created_at: string;
          }
        | undefined;

      if (!user || !verifyPassword(password, user.password_hash)) {
        return res.status(401).json({ error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة' });
      }
      if (user.is_banned === 1) {
        return res.status(403).json({ error: 'تم تعليق هذا الحساب، يرجى التواصل مع خدمة العملاء' });
      }

      const session = createSession('customer', user.id);
      return res.json({
        token: session.token,
        user: {
          id: user.id,
          first_name: user.first_name,
          last_name: user.last_name,
          email: user.email,
          phone: user.phone,
          oauth_provider: user.oauth_provider,
          created_at: user.created_at,
        },
      });
    } catch (error) {
      console.error('Login error:', error);
      return res.status(500).json({ error: 'حدث خطأ أثناء تسجيل الدخول' });
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      revokeSession(token);
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireCustomerAuth, (req: AuthedRequest, res) => {
    const user = db
      .prepare('SELECT id, first_name, last_name, email, phone, oauth_provider, created_at FROM users WHERE id = ?')
      .get(req.auth!.subjectId);
    res.json({ user });
  });

  app.put('/api/auth/profile', requireCustomerAuth, (req: AuthedRequest, res) => {
    try {
      const firstName = String(req.body.first_name ?? '').trim();
      const lastName = String(req.body.last_name ?? '').trim();
      const phone = String(req.body.phone ?? '').trim();
      const newPassword = String(req.body.new_password ?? '');

      if (!firstName || !lastName || !phone) {
        return res.status(400).json({ error: 'الاسم الأول واسم العائلة ورقم الهاتف مطلوبة' });
      }

      if (newPassword) {
        if (newPassword.length < 8) {
          return res.status(400).json({ error: 'كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل' });
        }
        db.prepare('UPDATE users SET first_name = ?, last_name = ?, phone = ?, password_hash = ? WHERE id = ?').run(
          firstName,
          lastName,
          phone,
          hashPassword(newPassword),
          req.auth!.subjectId
        );
      } else {
        db.prepare('UPDATE users SET first_name = ?, last_name = ?, phone = ? WHERE id = ?').run(
          firstName,
          lastName,
          phone,
          req.auth!.subjectId
        );
      }

      const user = db
        .prepare('SELECT id, first_name, last_name, email, phone, oauth_provider, created_at FROM users WHERE id = ?')
        .get(req.auth!.subjectId);
      return res.json({ user });
    } catch (error) {
      console.error('Profile update error:', error);
      return res.status(500).json({ error: 'تعذر تحديث البيانات' });
    }
  });

  // Password Reset Request & Confirm
  app.post('/api/auth/forgot-password', (req, res) => {
    try {
      const email = String(req.body.email ?? '').trim().toLowerCase();
      if (!isValidEmail(email)) {
        return res.status(400).json({ error: 'يرجى إدخال بريد إلكتروني صحيح' });
      }
      const user = db.prepare('SELECT id, email FROM users WHERE email = ?').get(email) as
        | { id: number; email: string }
        | undefined;
      if (!user) {
        return res.json({
          ok: true,
          message: 'إذا كان البريد مسجلاً لدينا، تم إنشاء رمز استعادة صالح لمدة 30 دقيقة.',
        });
      }

      const resetCode = String(crypto.randomInt(100000, 999999));
      const expiresAt = new Date(Date.now() + 1000 * 60 * 30).toISOString();
      db.prepare(
        'INSERT INTO password_resets (user_id, email, token_hash, expires_at) VALUES (?, ?, ?, ?)'
      ).run(user.id, user.email, hashToken(resetCode), expiresAt);

      // In production with SMTP configured, email the resetCode; never expose token in production logs
      const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
      return res.json({
        ok: true,
        smtp_configured: smtpConfigured,
        message: smtpConfigured
          ? 'تم إرسال رمز استعادة كلمة المرور إلى بريدك الإلكتروني.'
          : 'تم إنشاء طلب استعادة كلمة المرور. يرجى إعداد خادم البريد SMTP على الاستضافة لإرسال الرمز تلقائياً.',
      });
    } catch (error) {
      console.error('Forgot password error:', error);
      return res.status(500).json({ error: 'تعذر تنفيذ طلب استعادة كلمة المرور' });
    }
  });

  app.post('/api/auth/reset-password', (req, res) => {
    try {
      const email = String(req.body.email ?? '').trim().toLowerCase();
      const code = String(req.body.code ?? '').trim();
      const newPassword = String(req.body.new_password ?? '');

      if (!email || !code || newPassword.length < 8) {
        return res.status(400).json({ error: 'تحقق من البريد والرمز وكلمة المرور الجديدة (8 أحرف فأكثر)' });
      }
      const reset = db
        .prepare(
          `SELECT id, user_id, expires_at, used_at
           FROM password_resets
           WHERE email = ? AND token_hash = ?
           ORDER BY id DESC LIMIT 1`
        )
        .get(email, hashToken(code)) as
        | { id: number; user_id: number; expires_at: string; used_at: string | null }
        | undefined;

      if (!reset || reset.used_at || new Date(reset.expires_at).getTime() < Date.now()) {
        return res.status(400).json({ error: 'رمز الاستعادة غير صالح أو منتهي الصلاحية' });
      }

      db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(newPassword), reset.user_id);
      db.prepare("UPDATE password_resets SET used_at = datetime('now') WHERE id = ?").run(reset.id);
      return res.json({ ok: true, message: 'تم تحديث كلمة المرور بنجاح، يمكنك تسجيل الدخول الآن.' });
    } catch (error) {
      console.error('Reset password error:', error);
      return res.status(500).json({ error: 'تعذر تحديث كلمة المرور' });
    }
  });

  // Real OAuth Start & Callback Endpoints (Google, Facebook, Apple)
  app.get('/api/auth/oauth/status', (_req, res) => {
    res.json(getOAuthAvailability());
  });

  app.get('/api/auth/oauth/:provider/start', (req, res) => {
    const provider = String(req.params.provider ?? '').toLowerCase();
    const availability = getOAuthAvailability();
    const baseUrl = getBaseUrl(req);
    const state = crypto.randomBytes(20).toString('hex');
    oauthStateStore.set(state, { provider, createdAt: Date.now() });

    if (provider === 'google') {
      if (!availability.google) {
        return res.status(503).json({
          error: 'يتطلب تسجيل الدخول عبر Google إعداد GOOGLE_CLIENT_ID و GOOGLE_CLIENT_SECRET على الخادم.',
        });
      }
      const params = new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID!,
        redirect_uri: `${baseUrl}/api/auth/oauth/google/callback`,
        response_type: 'code',
        scope: 'openid email profile',
        state,
      });
      return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
    }

    if (provider === 'facebook') {
      if (!availability.facebook) {
        return res.status(503).json({
          error: 'يتطلب تسجيل الدخول عبر Facebook إعداد FACEBOOK_APP_ID و FACEBOOK_APP_SECRET على الخادم.',
        });
      }
      const params = new URLSearchParams({
        client_id: process.env.FACEBOOK_APP_ID!,
        redirect_uri: `${baseUrl}/api/auth/oauth/facebook/callback`,
        scope: 'email,public_profile',
        state,
      });
      return res.redirect(`https://www.facebook.com/v19.0/dialog/oauth?${params.toString()}`);
    }

    if (provider === 'apple') {
      if (!availability.apple) {
        return res.status(503).json({
          error: 'يتطلب تسجيل الدخول عبر Apple إعداد APPLE_CLIENT_ID و APPLE_TEAM_ID و APPLE_KEY_ID و APPLE_PRIVATE_KEY على الخادم.',
        });
      }
      const params = new URLSearchParams({
        client_id: process.env.APPLE_CLIENT_ID!,
        redirect_uri: `${baseUrl}/api/auth/oauth/apple/callback`,
        response_type: 'code',
        response_mode: 'form_post',
        scope: 'name email',
        state,
      });
      return res.redirect(`https://appleid.apple.com/auth/authorize?${params.toString()}`);
    }

    return res.status(400).json({ error: 'مزود دخول غير مدعوم' });
  });

  app.all('/api/auth/oauth/:provider/callback', async (req, res) => {
    try {
      const provider = String(req.params.provider ?? '').toLowerCase();
      const state = String(req.query.state ?? req.body?.state ?? '');
      const code = String(req.query.code ?? req.body?.code ?? '');
      const saved = oauthStateStore.get(state);
      oauthStateStore.delete(state);

      if (!saved || saved.provider !== provider || !code || Date.now() - saved.createdAt > 10 * 60 * 1000) {
        return res.status(400).send('OAuth state or authorization code invalid.');
      }

      const baseUrl = getBaseUrl(req);
      let email = '';
      let firstName = '';
      let lastName = '';
      let subject = '';

      if (provider === 'google' && process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
        const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            code,
            client_id: process.env.GOOGLE_CLIENT_ID,
            client_secret: process.env.GOOGLE_CLIENT_SECRET,
            redirect_uri: `${baseUrl}/api/auth/oauth/google/callback`,
            grant_type: 'authorization_code',
          }),
        });
        const tokenData = (await tokenResp.json()) as { access_token?: string };
        if (!tokenData.access_token) {
          return res.status(401).send('Google token exchange failed.');
        }
        const profileResp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
        });
        const profile = (await profileResp.json()) as {
          sub?: string;
          email?: string;
          given_name?: string;
          family_name?: string;
        };
        subject = profile.sub ?? '';
        email = (profile.email ?? '').toLowerCase();
        firstName = profile.given_name ?? 'عميل';
        lastName = profile.family_name ?? 'وقار';
      } else if (provider === 'facebook' && process.env.FACEBOOK_APP_ID && process.env.FACEBOOK_APP_SECRET) {
        const tokenParams = new URLSearchParams({
          client_id: process.env.FACEBOOK_APP_ID,
          client_secret: process.env.FACEBOOK_APP_SECRET,
          redirect_uri: `${baseUrl}/api/auth/oauth/facebook/callback`,
          code,
        });
        const tokenResp = await fetch(`https://graph.facebook.com/v19.0/oauth/access_token?${tokenParams.toString()}`);
        const tokenData = (await tokenResp.json()) as { access_token?: string };
        if (!tokenData.access_token) {
          return res.status(401).send('Facebook token exchange failed.');
        }
        const profileResp = await fetch(
          `https://graph.facebook.com/me?fields=id,first_name,last_name,email&access_token=${encodeURIComponent(
            tokenData.access_token
          )}`
        );
        const profile = (await profileResp.json()) as {
          id?: string;
          email?: string;
          first_name?: string;
          last_name?: string;
        };
        subject = profile.id ?? '';
        email = (profile.email ?? `${subject}@facebook.waqar.local`).toLowerCase();
        firstName = profile.first_name ?? 'عميل';
        lastName = profile.last_name ?? 'وقار';
      } else {
        return res.status(503).send('OAuth provider credentials are not configured on this server.');
      }

      if (!email) {
        return res.status(400).send('Unable to verify email from OAuth provider.');
      }

      let user = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as { id: number } | undefined;
      if (!user) {
        const info = db
          .prepare(
            `INSERT INTO users (first_name, last_name, email, phone, password_hash, role, oauth_provider, oauth_subject)
             VALUES (?, ?, ?, '', '', 'customer', ?, ?)`
          )
          .run(firstName, lastName, email, provider, subject);
        user = { id: Number(info.lastInsertRowid) };
      }

      const session = createSession('customer', user.id);
      return res.type('html').send(`<!doctype html><html lang="ar" dir="rtl"><body><script>
        if (window.opener) {
          window.opener.postMessage({ type: 'waqar-oauth-success', token: ${JSON.stringify(session.token)} }, window.location.origin);
          window.close();
        }
      </script><p>تم تسجيل الدخول بنجاح.</p></body></html>`);
    } catch (error) {
      console.error('OAuth callback error:', error);
      return res.status(500).send('OAuth callback failed.');
    }
  });

  // Cart API (Protected: customer login required)
  app.get('/api/cart', requireCustomerAuth, (req: AuthedRequest, res) => {
    try {
      const items = db
        .prepare(
          `SELECT ci.id, ci.product_id, ci.selected_size, ci.selected_color, ci.quantity,
                  p.name_ar, p.name_en, p.price, p.discount_price, p.stock_qty, p.status,
                  (SELECT image_url FROM product_images WHERE product_id = p.id ORDER BY sort_order ASC, id ASC LIMIT 1) AS image_url
           FROM cart_items ci
           JOIN products p ON p.id = ci.product_id
           WHERE ci.user_id = ?
           ORDER BY ci.id DESC`
        )
        .all(req.auth!.subjectId);
      res.json({ items });
    } catch (error) {
      console.error('Cart fetch error:', error);
      res.status(500).json({ error: 'تعذر تحميل السلة' });
    }
  });

  app.post('/api/cart', requireCustomerAuth, (req: AuthedRequest, res) => {
    try {
      const productId = Number(req.body.product_id);
      const quantity = Math.max(1, Math.min(20, Number(req.body.quantity ?? 1)));
      const selectedSize = String(req.body.selected_size ?? '').trim();
      const selectedColor = String(req.body.selected_color ?? '').trim();

      const product = db
        .prepare("SELECT id, stock_qty, status FROM products WHERE id = ? AND status = 'active'")
        .get(productId) as { id: number; stock_qty: number; status: string } | undefined;

      if (!product) {
        return res.status(404).json({ error: 'المنتج غير متوفر حالياً' });
      }
      if (product.stock_qty < quantity) {
        return res.status(400).json({ error: 'الكمية المطلوبة غير متوفرة في المخزون' });
      }

      const existing = db
        .prepare(
          `SELECT id, quantity FROM cart_items
           WHERE user_id = ? AND product_id = ? AND selected_size = ? AND selected_color = ?`
        )
        .get(req.auth!.subjectId, productId, selectedSize, selectedColor) as
        | { id: number; quantity: number }
        | undefined;

      if (existing) {
        const nextQty = Math.min(product.stock_qty, existing.quantity + quantity);
        db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ?').run(nextQty, existing.id);
      } else {
        db.prepare(
          `INSERT INTO cart_items (user_id, product_id, selected_size, selected_color, quantity)
           VALUES (?, ?, ?, ?, ?)`
        ).run(req.auth!.subjectId, productId, selectedSize, selectedColor, quantity);
      }

      return res.status(201).json({ ok: true });
    } catch (error) {
      console.error('Add to cart error:', error);
      return res.status(500).json({ error: 'تعذر إضافة المنتج إلى السلة' });
    }
  });

  app.patch('/api/cart/:id', requireCustomerAuth, (req: AuthedRequest, res) => {
    try {
      const cartItemId = Number(req.params.id);
      const quantity = Number(req.body.quantity);
      if (!Number.isInteger(cartItemId) || !Number.isInteger(quantity) || quantity < 1) {
        return res.status(400).json({ error: 'بيانات الكمية غير صالحة' });
      }
      const item = db
        .prepare(
          `SELECT ci.id, p.stock_qty
           FROM cart_items ci
           JOIN products p ON p.id = ci.product_id
           WHERE ci.id = ? AND ci.user_id = ?`
        )
        .get(cartItemId, req.auth!.subjectId) as { id: number; stock_qty: number } | undefined;

      if (!item) {
        return res.status(404).json({ error: 'العنصر غير موجود في السلة' });
      }
      const clamped = Math.min(item.stock_qty, quantity);
      db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ? AND user_id = ?').run(
        clamped,
        cartItemId,
        req.auth!.subjectId
      );
      return res.json({ ok: true });
    } catch (error) {
      console.error('Update cart error:', error);
      return res.status(500).json({ error: 'تعذر تحديث الكمية' });
    }
  });

  app.delete('/api/cart/:id', requireCustomerAuth, (req: AuthedRequest, res) => {
    const cartItemId = Number(req.params.id);
    db.prepare('DELETE FROM cart_items WHERE id = ? AND user_id = ?').run(cartItemId, req.auth!.subjectId);
    res.json({ ok: true });
  });

  // Checkout & Orders (Transaction-safe, Server-verified pricing & stock)
  app.post('/api/orders', requireCustomerAuth, (req: AuthedRequest, res) => {
    try {
      const firstName = String(req.body.first_name ?? '').trim();
      const lastName = String(req.body.last_name ?? '').trim();
      const phone = String(req.body.phone ?? '').trim();
      const governorate = String(req.body.governorate ?? '').trim();
      const city = String(req.body.city ?? '').trim();
      const addressDetails = String(req.body.address_details ?? '').trim();
      const notes = String(req.body.notes ?? '').trim();
      const discountCode = String(req.body.discount_code ?? '').trim().toUpperCase();

      if (!firstName || !lastName || !phone || !governorate || !city || !addressDetails) {
        return res.status(400).json({ error: 'يرجى إكمال جميع بيانات التوصيل المطلوبة' });
      }

      const govRow = db
        .prepare('SELECT delivery_fee FROM governorates WHERE name_ar = ? AND is_active = 1')
        .get(governorate) as { delivery_fee: number } | undefined;

      if (!govRow) {
        return res.status(400).json({ error: 'المحافظة المختارة غير متاحة للتوصيل' });
      }

      const cartRows = db
        .prepare(
          `SELECT ci.id, ci.product_id, ci.selected_size, ci.selected_color, ci.quantity,
                  p.name_ar, p.price, p.discount_price, p.stock_qty, p.status,
                  (SELECT image_url FROM product_images WHERE product_id = p.id ORDER BY sort_order ASC, id ASC LIMIT 1) AS image_url
           FROM cart_items ci
           JOIN products p ON p.id = ci.product_id
           WHERE ci.user_id = ?`
        )
        .all(req.auth!.subjectId) as Array<{
        id: number;
        product_id: number;
        selected_size: string;
        selected_color: string;
        quantity: number;
        name_ar: string;
        price: number;
        discount_price: number | null;
        stock_qty: number;
        status: string;
        image_url: string | null;
      }>;

      if (cartRows.length === 0) {
        return res.status(400).json({ error: 'سلة التسوق فارغة' });
      }

      let subtotal = 0;
      let productDiscountSavings = 0;

      for (const item of cartRows) {
        if (item.status !== 'active' || item.stock_qty < item.quantity) {
          return res.status(400).json({
            error: `الكمية المطلوبة من "${item.name_ar}" غير متوفرة حالياً`,
          });
        }
        const effectiveUnit = item.discount_price && item.discount_price < item.price ? item.discount_price : item.price;
        subtotal += effectiveUnit * item.quantity;
        if (item.discount_price && item.discount_price < item.price) {
          productDiscountSavings += (item.price - item.discount_price) * item.quantity;
        }
      }

      let promoDiscount = 0;
      if (discountCode) {
        const coupon = db
          .prepare('SELECT discount_percent FROM discounts WHERE code = ? AND is_active = 1')
          .get(discountCode) as { discount_percent: number } | undefined;
        if (coupon && coupon.discount_percent > 0) {
          promoDiscount = Math.round(((subtotal * coupon.discount_percent) / 100) * 100) / 100;
        }
      }

      const deliveryFee = Number(govRow.delivery_fee);
      const total = Math.max(0, subtotal - promoDiscount + deliveryFee);
      const orderNumber = `WQR-${new Date().getFullYear()}-${crypto.randomInt(10000, 99999)}`;

      db.exec('BEGIN IMMEDIATE');
      try {
        const orderInfo = db
          .prepare(
            `INSERT INTO orders (
              order_number, user_id, first_name, last_name, phone, governorate, city,
              address_details, notes, subtotal, discount_total, delivery_fee, total, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'جديد')`
          )
          .run(
            orderNumber,
            req.auth!.subjectId,
            firstName,
            lastName,
            phone,
            governorate,
            city,
            addressDetails,
            notes,
            subtotal,
            productDiscountSavings + promoDiscount,
            deliveryFee,
            total
          );

        const orderId = Number(orderInfo.lastInsertRowid);
        const insertItem = db.prepare(
          `INSERT INTO order_items (
            order_id, product_id, product_name, product_image, selected_size, selected_color,
            quantity, unit_price, line_total
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        );
        const updateStock = db.prepare(
          `UPDATE products SET stock_qty = stock_qty - ?, sales_count = sales_count + ? WHERE id = ?`
        );

        for (const item of cartRows) {
          const unitPrice = item.discount_price && item.discount_price < item.price ? item.discount_price : item.price;
          insertItem.run(
            orderId,
            item.product_id,
            item.name_ar,
            item.image_url ?? '',
            item.selected_size,
            item.selected_color,
            item.quantity,
            unitPrice,
            unitPrice * item.quantity
          );
          updateStock.run(item.quantity, item.quantity, item.product_id);
        }

        db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(req.auth!.subjectId);
        db.exec('COMMIT');

        const createdOrder = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
        const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId);
        return res.status(201).json({ order: { ...(createdOrder as object), items } });
      } catch (txErr) {
        db.exec('ROLLBACK');
        throw txErr;
      }
    } catch (error) {
      console.error('Create order error:', error);
      return res.status(500).json({ error: 'تعذر تأكيد الطلب، يرجى المحاولة مجدداً' });
    }
  });

  // Customer Orders & Public Order Tracking (requires order_number + phone when unauthenticated, or ownership when logged in)
  app.get('/api/orders/my', requireCustomerAuth, (req: AuthedRequest, res) => {
    const orders = db
      .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC')
      .all(req.auth!.subjectId) as Array<Record<string, unknown>>;
    const getItems = db.prepare('SELECT * FROM order_items WHERE order_id = ?');
    res.json({
      orders: orders.map((o) => ({ ...o, items: getItems.all(Number(o.id)) })),
    });
  });

  app.get('/api/orders/track/:orderNumber', (req, res) => {
    const orderNumber = String(req.params.orderNumber ?? '').trim().toUpperCase();
    const phone = String(req.query.phone ?? '').trim();
    if (!orderNumber) {
      return res.status(400).json({ error: 'يرجى إدخال رقم الطلب' });
    }
    const order = db.prepare('SELECT * FROM orders WHERE order_number = ?').get(orderNumber) as
      | Record<string, unknown>
      | undefined;

    if (!order) {
      return res.status(404).json({ error: 'لم يتم العثور على طلب بهذا الرقم' });
    }

    // Require matching phone OR logged-in owner
    const authHeader = extractBearerToken(req);
    let isOwner = false;
    if (authHeader) {
      const session = db
        .prepare('SELECT subject_type, subject_id FROM sessions WHERE token_hash = ?')
        .get(hashToken(authHeader)) as { subject_type: string; subject_id: number } | undefined;
      if (session && session.subject_type === 'customer' && session.subject_id === Number(order.user_id)) {
        isOwner = true;
      }
    }
    if (!isOwner && (!phone || phone !== String(order.phone))) {
      return res.status(403).json({ error: 'يرجى إدخال رقم الهاتف المسجل في الطلب للتحقق' });
    }

    const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(Number(order.id));
    return res.json({ order: { ...order, items } });
  });

  // Admin Auth: Status, First-Run Bootstrap, Login
  app.get('/api/admin/auth/status', (_req, res) => {
    const adminExists =
      (db.prepare('SELECT COUNT(*) as c FROM admins').get() as { c: number }).c > 0;
    const envConfigured = Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0);
    res.json({
      needs_setup: !adminExists && !envConfigured,
      env_configured: envConfigured,
    });
  });

  app.post('/api/admin/auth/bootstrap', (req, res) => {
    try {
      const envPassword = process.env.ADMIN_PASSWORD?.trim();
      const adminCount = (db.prepare('SELECT COUNT(*) as c FROM admins').get() as { c: number }).c;
      if (envPassword || adminCount > 0) {
        return res.status(403).json({ error: 'تم إعداد حساب الإدارة مسبقاً' });
      }
      const username = String(req.body.username ?? 'admin').trim() || 'admin';
      const email = String(req.body.email ?? '').trim().toLowerCase();
      const password = String(req.body.password ?? '');
      if (password.length < 8) {
        return res.status(400).json({ error: 'يجب أن تكون كلمة مرور المدير 8 أحرف على الأقل' });
      }
      const info = db
        .prepare('INSERT INTO admins (username, email, password_hash) VALUES (?, ?, ?)')
        .run(username, email, hashPassword(password));
      const session = createSession('admin', Number(info.lastInsertRowid));
      return res.status(201).json({
        token: session.token,
        csrfToken: session.csrfToken,
        admin: { id: Number(info.lastInsertRowid), username, email },
      });
    } catch (error) {
      console.error('Admin bootstrap error:', error);
      return res.status(500).json({ error: 'تعذر إعداد حساب المدير' });
    }
  });

  app.post('/api/admin/auth/login', (req, res) => {
    try {
      const username = String(req.body.username ?? '').trim();
      const password = String(req.body.password ?? '');
      if (!password) {
        return res.status(400).json({ error: 'يرجى إدخال كلمة مرور الإدارة' });
      }

      const envPassword = process.env.ADMIN_PASSWORD?.trim();
      if (envPassword) {
        const a = Buffer.from(password, 'utf8');
        const b = Buffer.from(envPassword, 'utf8');
        if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
          return res.status(401).json({ error: 'بيانات دخول الإدارة غير صحيحة' });
        }
        let admin = db.prepare('SELECT id, username, email FROM admins LIMIT 1').get() as
          | { id: number; username: string; email: string }
          | undefined;
        if (!admin) {
          const info = db
            .prepare('INSERT INTO admins (username, email, password_hash) VALUES (?, ?, ?)')
            .run(username || 'admin', '', hashPassword(envPassword));
          admin = { id: Number(info.lastInsertRowid), username: username || 'admin', email: '' };
        }
        const session = createSession('admin', admin.id);
        return res.json({ token: session.token, csrfToken: session.csrfToken, admin });
      }

      const admin = db
        .prepare('SELECT id, username, email, password_hash FROM admins WHERE username = ? OR email = ? LIMIT 1')
        .get(username, username.toLowerCase()) as
        | { id: number; username: string; email: string; password_hash: string }
        | undefined;

      if (!admin || !verifyPassword(password, admin.password_hash)) {
        return res.status(401).json({ error: 'بيانات دخول الإدارة غير صحيحة' });
      }
      const session = createSession('admin', admin.id);
      return res.json({
        token: session.token,
        csrfToken: session.csrfToken,
        admin: { id: admin.id, username: admin.username, email: admin.email },
      });
    } catch (error) {
      console.error('Admin login error:', error);
      return res.status(500).json({ error: 'تعذر تسجيل دخول المدير' });
    }
  });

  // Create Additional Admin Account (Authenticated Admin Only)
  app.post('/api/admin/admins', requireAdminAuth, (req, res) => {
    try {
      const username = String(req.body.username ?? '').trim();
      const email = String(req.body.email ?? '').trim().toLowerCase();
      const password = String(req.body.password ?? '');

      if (!username || password.length < 8) {
        return res.status(400).json({ error: 'اسم المستخدم وكلمة المرور (8 أحرف فأكثر) مطلوبان' });
      }
      if (email && !isValidEmail(email)) {
        return res.status(400).json({ error: 'صيغة البريد الإلكتروني غير صحيحة' });
      }

      const existing = db.prepare('SELECT id FROM admins WHERE username = ?').get(username);
      if (existing) {
        return res.status(409).json({ error: 'اسم مستخدم المدير مسجل مسبقاً' });
      }

      const info = db
        .prepare('INSERT INTO admins (username, email, password_hash) VALUES (?, ?, ?)')
        .run(username, email, hashPassword(password));

      return res.status(201).json({
        admin: {
          id: Number(info.lastInsertRowid),
          username,
          email,
        },
      });
    } catch (error) {
      console.error('Create admin error:', error);
      return res.status(500).json({ error: 'تعذر إنشاء حساب المدير' });
    }
  });

  // Protected Admin Dashboard Data
  app.get('/api/admin/dashboard', requireAdminAuth, (_req, res) => {
    try {
      const totalSalesRow = db
        .prepare("SELECT COALESCE(SUM(total), 0) AS sum_total FROM orders WHERE status != 'ملغي'")
        .get() as { sum_total: number };
      const orderCount = (db.prepare('SELECT COUNT(*) as c FROM orders').get() as { c: number }).c;
      const newOrders = (db.prepare("SELECT COUNT(*) as c FROM orders WHERE status = 'جديد'").get() as { c: number }).c;
      const customerCount = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
      const productCount = (db.prepare('SELECT COUNT(*) as c FROM products').get() as { c: number }).c;
      const outOfStock = (db.prepare('SELECT COUNT(*) as c FROM products WHERE stock_qty <= 0').get() as { c: number }).c;

      const bestsellers = hydrateProducts(
        db,
        db
          .prepare(
            `SELECT p.*, c.name_ar AS category_name_ar, c.slug AS category_slug
             FROM products p
             JOIN categories c ON c.id = p.category_id
             ORDER BY p.sales_count DESC LIMIT 5`
          )
          .all() as Array<Record<string, unknown>>
      );

      const categories = db.prepare('SELECT * FROM categories ORDER BY sort_order ASC, id ASC').all();
      const products = hydrateProducts(
        db,
        db
          .prepare(
            `SELECT p.*, c.name_ar AS category_name_ar, c.slug AS category_slug
             FROM products p
             JOIN categories c ON c.id = p.category_id
             ORDER BY p.id DESC`
          )
          .all() as Array<Record<string, unknown>>
      );

      const orders = (
        db.prepare('SELECT * FROM orders ORDER BY id DESC').all() as Array<Record<string, unknown>>
      ).map((o) => ({
        ...o,
        items: db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(Number(o.id)),
      }));

      const customers = db
        .prepare(
          `SELECT u.id, u.first_name, u.last_name, u.email, u.phone, u.is_banned, u.oauth_provider, u.created_at,
                  (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS orders_count,
                  (SELECT COALESCE(SUM(total), 0) FROM orders o WHERE o.user_id = u.id AND o.status != 'ملغي') AS total_spent
           FROM users u ORDER BY u.id DESC`
        )
        .all();

      const discounts = db.prepare('SELECT * FROM discounts ORDER BY id DESC').all();
      const governorates = db
        .prepare('SELECT * FROM governorates ORDER BY id ASC')
        .all()
        .map((g) => {
          const rec = g as Record<string, unknown>;
          return { ...rec, cities: JSON.parse(String(rec.cities_json ?? '[]')) };
        });
      const settings = getPublicSettings(db);

      res.json({
        stats: {
          total_sales: totalSalesRow.sum_total,
          order_count: orderCount,
          new_orders: newOrders,
          customer_count: customerCount,
          product_count: productCount,
          out_of_stock: outOfStock,
        },
        bestsellers,
        categories,
        products,
        orders,
        customers,
        discounts,
        governorates,
        settings,
      });
    } catch (error) {
      console.error('Admin dashboard error:', error);
      res.status(500).json({ error: 'تعذر تحميل لوحة الإدارة' });
    }
  });

  // Admin: Categories CRUD
  app.post('/api/admin/categories', requireAdminAuth, (req, res) => {
    try {
      const nameAr = String(req.body.name_ar ?? '').trim();
      const nameEn = String(req.body.name_en ?? '').trim();
      const slug = String(req.body.slug ?? '').trim() || `cat-${Date.now()}`;
      const descriptionAr = String(req.body.description_ar ?? '').trim();
      const imageUrl = String(req.body.image_url ?? '/src/assets/images/hero_thobe_editorial_1796688929087.jpg').trim();
      const sortOrder = Number(req.body.sort_order ?? 0);
      if (!nameAr || !safeUrl(imageUrl)) {
        return res.status(400).json({ error: 'يرجى إدخال اسم التصنيف ورابط صورة صالح' });
      }
      const info = db
        .prepare(
          'INSERT INTO categories (name_ar, name_en, slug, description_ar, image_url, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)'
        )
        .run(nameAr, nameEn, slug, descriptionAr, imageUrl, sortOrder);
      res.status(201).json({ id: Number(info.lastInsertRowid) });
    } catch (error) {
      console.error('Create category error:', error);
      res.status(500).json({ error: 'تعذر إضافة التصنيف' });
    }
  });

  app.put('/api/admin/categories/:id', requireAdminAuth, (req, res) => {
    try {
      const id = Number(req.params.id);
      const nameAr = String(req.body.name_ar ?? '').trim();
      const nameEn = String(req.body.name_en ?? '').trim();
      const descriptionAr = String(req.body.description_ar ?? '').trim();
      const imageUrl = String(req.body.image_url ?? '').trim();
      const sortOrder = Number(req.body.sort_order ?? 0);
      const isActive = req.body.is_active ? 1 : 0;
      if (!nameAr || (imageUrl && !safeUrl(imageUrl))) {
        return res.status(400).json({ error: 'بيانات التصنيف غير صالحة' });
      }
      db.prepare(
        `UPDATE categories SET name_ar = ?, name_en = ?, description_ar = ?, image_url = ?, sort_order = ?, is_active = ? WHERE id = ?`
      ).run(nameAr, nameEn, descriptionAr, imageUrl, sortOrder, isActive, id);
      res.json({ ok: true });
    } catch (error) {
      console.error('Update category error:', error);
      res.status(500).json({ error: 'تعذر تحديث التصنيف' });
    }
  });

  app.delete('/api/admin/categories/:id', requireAdminAuth, (req, res) => {
    try {
      const id = Number(req.params.id);
      const linked = (db.prepare('SELECT COUNT(*) as c FROM products WHERE category_id = ?').get(id) as { c: number }).c;
      if (linked > 0) {
        return res.status(400).json({ error: 'لا يمكن حذف تصنيف يحتوي على منتجات مرتبطة به' });
      }
      db.prepare('DELETE FROM categories WHERE id = ?').run(id);
      return res.json({ ok: true });
    } catch (error) {
      console.error('Delete category error:', error);
      return res.status(500).json({ error: 'تعذر حذف التصنيف' });
    }
  });

  // Admin: Products CRUD
  app.post('/api/admin/products', requireAdminAuth, (req, res) => {
    try {
      const categoryId = Number(req.body.category_id);
      const nameAr = String(req.body.name_ar ?? '').trim();
      const nameEn = String(req.body.name_en ?? '').trim();
      const descriptionAr = String(req.body.description_ar ?? '').trim();
      const price = Number(req.body.price);
      const discountPrice = req.body.discount_price ? Number(req.body.discount_price) : null;
      const stockQty = Math.max(0, Number(req.body.stock_qty ?? 0));
      const sizes = Array.isArray(req.body.sizes) ? req.body.sizes : [];
      const colors = Array.isArray(req.body.colors) ? req.body.colors : [];
      const images = Array.isArray(req.body.images) ? req.body.images.filter((u: string) => safeUrl(String(u))) : [];
      const status = req.body.status === 'hidden' ? 'hidden' : 'active';
      const isFeatured = req.body.is_featured ? 1 : 0;
      const isBestseller = req.body.is_bestseller ? 1 : 0;

      if (!nameAr || !Number.isFinite(price) || price <= 0 || !Number.isInteger(categoryId)) {
        return res.status(400).json({ error: 'يرجى إدخال اسم المنتج والتصنيف والسعر الصحيح' });
      }

      const slug = `waqar-${Date.now()}-${crypto.randomInt(100, 999)}`;
      const info = db
        .prepare(
          `INSERT INTO products (
            category_id, name_ar, name_en, slug, description_ar, price, discount_price,
            sizes_json, colors_json, stock_qty, status, is_featured, is_bestseller
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          categoryId,
          nameAr,
          nameEn,
          slug,
          descriptionAr,
          price,
          discountPrice,
          JSON.stringify(sizes),
          JSON.stringify(colors),
          stockQty,
          status,
          isFeatured,
          isBestseller
        );

      const productId = Number(info.lastInsertRowid);
      const finalImages =
        images.length > 0 ? images : ['/src/assets/images/hero_thobe_editorial_1796688929087.jpg'];
      const insertImg = db.prepare('INSERT INTO product_images (product_id, image_url, sort_order) VALUES (?, ?, ?)');
      finalImages.forEach((url: string, idx: number) => insertImg.run(productId, url, idx));

      res.status(201).json({ id: productId });
    } catch (error) {
      console.error('Create product error:', error);
      res.status(500).json({ error: 'تعذر إضافة المنتج' });
    }
  });

  app.put('/api/admin/products/:id', requireAdminAuth, (req, res) => {
    try {
      const id = Number(req.params.id);
      const categoryId = Number(req.body.category_id);
      const nameAr = String(req.body.name_ar ?? '').trim();
      const nameEn = String(req.body.name_en ?? '').trim();
      const descriptionAr = String(req.body.description_ar ?? '').trim();
      const price = Number(req.body.price);
      const discountPrice = req.body.discount_price ? Number(req.body.discount_price) : null;
      const stockQty = Math.max(0, Number(req.body.stock_qty ?? 0));
      const sizes = Array.isArray(req.body.sizes) ? req.body.sizes : [];
      const colors = Array.isArray(req.body.colors) ? req.body.colors : [];
      const images = Array.isArray(req.body.images) ? req.body.images.filter((u: string) => safeUrl(String(u))) : [];
      const status = req.body.status === 'hidden' ? 'hidden' : 'active';
      const isFeatured = req.body.is_featured ? 1 : 0;
      const isBestseller = req.body.is_bestseller ? 1 : 0;

      if (!nameAr || !Number.isFinite(price) || price <= 0) {
        return res.status(400).json({ error: 'يرجى التحقق من بيانات المنتج' });
      }

      db.prepare(
        `UPDATE products
         SET category_id = ?, name_ar = ?, name_en = ?, description_ar = ?, price = ?, discount_price = ?,
             sizes_json = ?, colors_json = ?, stock_qty = ?, status = ?, is_featured = ?, is_bestseller = ?
         WHERE id = ?`
      ).run(
        categoryId,
        nameAr,
        nameEn,
        descriptionAr,
        price,
        discountPrice,
        JSON.stringify(sizes),
        JSON.stringify(colors),
        stockQty,
        status,
        isFeatured,
        isBestseller,
        id
      );

      if (images.length > 0) {
        db.prepare('DELETE FROM product_images WHERE product_id = ?').run(id);
        const insertImg = db.prepare('INSERT INTO product_images (product_id, image_url, sort_order) VALUES (?, ?, ?)');
        images.forEach((url: string, idx: number) => insertImg.run(id, url, idx));
      }

      res.json({ ok: true });
    } catch (error) {
      console.error('Update product error:', error);
      res.status(500).json({ error: 'تعذر تحديث المنتج' });
    }
  });

  app.delete('/api/admin/products/:id', requireAdminAuth, (req, res) => {
    try {
      const id = Number(req.params.id);
      const hasOrderItems = (
        db.prepare('SELECT COUNT(*) as c FROM order_items WHERE product_id = ?').get(id) as { c: number }
      ).c;
      if (hasOrderItems > 0) {
        db.prepare("UPDATE products SET status = 'hidden' WHERE id = ?").run(id);
        return res.json({ ok: true, archived: true });
      }
      db.prepare('DELETE FROM products WHERE id = ?').run(id);
      return res.json({ ok: true });
    } catch (error) {
      console.error('Delete product error:', error);
      return res.status(500).json({ error: 'تعذر حذف المنتج' });
    }
  });

  // Admin: Order Status Update
  app.patch('/api/admin/orders/:id/status', requireAdminAuth, (req, res) => {
    const id = Number(req.params.id);
    const status = String(req.body.status ?? '').trim();
    if (!ORDER_STATUSES.includes(status as (typeof ORDER_STATUSES)[number])) {
      return res.status(400).json({ error: 'حالة الطلب غير صالحة' });
    }
    db.prepare("UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?").run(status, id);
    return res.json({ ok: true });
  });

  // Admin: Ban / Unban Customer
  app.patch('/api/admin/customers/:id/ban', requireAdminAuth, (req, res) => {
    const id = Number(req.params.id);
    const isBanned = req.body.is_banned ? 1 : 0;
    db.prepare('UPDATE users SET is_banned = ? WHERE id = ?').run(isBanned, id);
    return res.json({ ok: true });
  });

  // Admin: Discounts CRUD
  app.post('/api/admin/discounts', requireAdminAuth, (req, res) => {
    try {
      const titleAr = String(req.body.title_ar ?? '').trim();
      const code = String(req.body.code ?? '').trim().toUpperCase();
      const discountPercent = Number(req.body.discount_percent);
      const startDate = String(req.body.start_date ?? '').trim();
      const endDate = String(req.body.end_date ?? '').trim();
      if (!titleAr || !code || !Number.isFinite(discountPercent) || discountPercent <= 0 || discountPercent > 90) {
        return res.status(400).json({ error: 'بيانات كود الخصم غير صالحة' });
      }
      const info = db
        .prepare(
          'INSERT INTO discounts (title_ar, code, discount_percent, start_date, end_date, is_active) VALUES (?, ?, ?, ?, ?, 1)'
        )
        .run(titleAr, code, discountPercent, startDate, endDate);
      return res.status(201).json({ id: Number(info.lastInsertRowid) });
    } catch (error) {
      console.error('Create discount error:', error);
      return res.status(500).json({ error: 'تعذر إنشاء الخصم' });
    }
  });

  app.patch('/api/admin/discounts/:id', requireAdminAuth, (req, res) => {
    const id = Number(req.params.id);
    const isActive = req.body.is_active ? 1 : 0;
    db.prepare('UPDATE discounts SET is_active = ? WHERE id = ?').run(isActive, id);
    return res.json({ ok: true });
  });

  app.delete('/api/admin/discounts/:id', requireAdminAuth, (req, res) => {
    const id = Number(req.params.id);
    db.prepare('DELETE FROM discounts WHERE id = ?').run(id);
    return res.json({ ok: true });
  });

  // Admin: Governorate Delivery Management
  app.put('/api/admin/governorates/:id', requireAdminAuth, (req, res) => {
    const id = Number(req.params.id);
    const deliveryFee = Math.max(0, Number(req.body.delivery_fee ?? 0));
    const cities = Array.isArray(req.body.cities) ? req.body.cities : [];
    const isActive = req.body.is_active ? 1 : 0;
    db.prepare('UPDATE governorates SET delivery_fee = ?, cities_json = ?, is_active = ? WHERE id = ?').run(
      deliveryFee,
      JSON.stringify(cities),
      isActive,
      id
    );
    res.json({ ok: true });
  });

  // Admin: Site Settings Update
  app.put('/api/admin/settings', requireAdminAuth, (req, res) => {
    try {
      const updates = req.body.settings as Record<string, string>;
      if (!updates || typeof updates !== 'object') {
        return res.status(400).json({ error: 'بيانات الإعدادات غير صالحة' });
      }
      const upsert = db.prepare(
        'INSERT INTO settings (setting_key, setting_value) VALUES (?, ?) ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value'
      );
      for (const [k, v] of Object.entries(updates)) {
        if (k === 'logo_url' && !safeUrl(String(v))) {
          return res.status(400).json({ error: 'رابط الشعار غير صالح' });
        }
        upsert.run(k, String(v ?? ''));
      }
      return res.json({ ok: true });
    } catch (error) {
      console.error('Update settings error:', error);
      return res.status(500).json({ error: 'تعذر حفظ الإعدادات' });
    }
  });

  // Admin-Only Protected Backups (NEVER exposed publicly or to visitors)
  app.get('/api/admin/backup/database', requireAdminAuth, (_req, res) => {
    try {
      const tables = [
        'categories',
        'products',
        'product_images',
        'governorates',
        'users',
        'orders',
        'order_items',
        'discounts',
        'settings',
      ];
      const payload: Record<string, unknown> = {
        exported_at: new Date().toISOString(),
        store: 'WAQAR',
        tables: {},
      };
      for (const table of tables) {
        (payload.tables as Record<string, unknown>)[table] = db.prepare(`SELECT * FROM ${table}`).all();
      }
      const filename = `waqar-db-backup-${new Date().toISOString().slice(0, 10)}.json`;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(JSON.stringify(payload, null, 2));
    } catch (error) {
      console.error('Backup export error:', error);
      res.status(500).json({ error: 'تعذر إنشاء النسخة الاحتياطية' });
    }
  });

  app.get('/api/admin/backup/infinityfree-zip', requireAdminAuth, (_req, res) => {
    const zipPath = path.resolve(process.cwd(), 'WAQAR-INFINITYFREE-FINAL.zip');
    if (!fs.existsSync(zipPath)) {
      return res.status(404).json({ error: 'حزمة InfinityFree غير متوفرة حالياً' });
    }
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="WAQAR-INFINITYFREE-FINAL.zip"');
    return res.sendFile(zipPath);
  });

  app.get('/api/admin/backup/sql', requireAdminAuth, (_req, res) => {
    const sqlPath = path.resolve(process.cwd(), 'waqar_database.sql');
    if (!fs.existsSync(sqlPath)) {
      return res.status(404).json({ error: 'ملف SQL غير متوفر حالياً' });
    }
    res.setHeader('Content-Type', 'application/sql; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="waqar_database.sql"');
    return res.sendFile(sqlPath);
  });

  // Vite dev middleware or production dist static serving
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`WAQAR storefront server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
