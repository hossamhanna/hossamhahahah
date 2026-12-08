import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

let dbInstance: DatabaseSync | null = null;

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'waqar.sqlite');

export const HERO_DEFAULT_SLIDES = [
  {
    image: '/src/assets/images/hero_thobe_editorial_1796688929087.jpg',
    title_ar: 'فخامة الثوب السعودي الأصيل',
    subtitle_ar: 'تفصيل متقن بأرقى الأقمشة اليابانية والسويسرية لإطلالة تليق بالمناسبات الرفيعة',
    cta_ar: 'تصفح الثياب الرجالية',
    category_slug: 'thobes',
  },
  {
    image: '/src/assets/images/hero_bisht_majlis_1796688930373.jpg',
    title_ar: 'البشوت الملكية المطرزة بالزري',
    subtitle_ar: 'هيبة الحضور في المجالس والأفراح بخيوط الزري الذهبية الفاخرة',
    cta_ar: 'اكتشف البشوت',
    category_slug: 'bishts',
  },
  {
    image: '/src/assets/images/hero_winter_farwa_1796688930115.jpg',
    title_ar: 'تشكيلة الشتاء والفروات الفاخرة',
    subtitle_ar: 'دفء الصوف الطبيعي والفراء الفاخر بتصميم يجمع الأصالة والوقار',
    cta_ar: 'تسوق الشتوي',
    category_slug: 'winter',
  },
  {
    image: '/src/assets/images/hero_fabric_bolts_1796688929771.jpg',
    title_ar: 'أقمشة رجالية مختارة بعناية',
    subtitle_ar: 'طاقة أقمشة ناصعة البياض وكريمية وسوداء مقاومة للتجعد وملائمة لأجواء اليمن',
    cta_ar: 'عرض الأقمشة',
    category_slug: 'fabrics',
  },
  {
    image: '/src/assets/images/hero_shemagh_display_1796688931005.jpg',
    title_ar: 'الشماغ والغترة والعقال',
    subtitle_ar: 'نسج قطني فاخر بثبات عالٍ وأناقة كلاسيكية تكتمل بها إطلالة الرجل',
    cta_ar: 'تصفح الشماغ والغترة',
    category_slug: 'shemagh',
  },
];

export const YEMEN_GOVERNORATES = [
  { name_ar: 'تعز', name_en: 'Taiz', delivery_fee: 15, cities: ['مدينة تعز', 'الحوبان', 'التربة', 'المخا', 'الراهدة'] },
  { name_ar: 'صنعاء', name_en: 'Sanaa', delivery_fee: 25, cities: ['أمانة العاصمة', 'السبعين', 'حدة', 'شملان', 'همدان'] },
  { name_ar: 'عدن', name_en: 'Aden', delivery_fee: 25, cities: ['كريتر', 'المنصورة', 'الشيخ عثمان', 'خور مكسر', 'البريقة'] },
  { name_ar: 'إب', name_en: 'Ibb', delivery_fee: 20, cities: ['مدينة إب', 'جبلة', 'يريم', 'القاعدة', 'العدين'] },
  { name_ar: 'الحديدة', name_en: 'Al Hudaydah', delivery_fee: 30, cities: ['مدينة الحديدة', 'باجل', 'زبيد', 'بيت الفقيه'] },
  { name_ar: 'حضرموت', name_en: 'Hadhramaut', delivery_fee: 35, cities: ['المكلا', 'سيئون', 'تريم', 'الشحر', 'شبام'] },
  { name_ar: 'مأرب', name_en: 'Marib', delivery_fee: 30, cities: ['مدينة مأرب', 'الوادي', 'صرواح'] },
  { name_ar: 'ذمار', name_en: 'Dhamar', delivery_fee: 22, cities: ['مدينة ذمار', 'معبر', 'عنس'] },
  { name_ar: 'لحج', name_en: 'Lahij', delivery_fee: 25, cities: ['الحوطة', 'تبن', 'طور الباحة'] },
  { name_ar: 'أبين', name_en: 'Abyan', delivery_fee: 28, cities: ['زنجبار', 'جعار', 'لودر'] },
  { name_ar: 'شبوة', name_en: 'Shabwah', delivery_fee: 32, cities: ['عتق', 'بيحان', 'نصاب'] },
  { name_ar: 'المهرة', name_en: 'Al Mahrah', delivery_fee: 40, cities: ['الغيضة', 'شحن', 'حصوين'] },
  { name_ar: 'حجة', name_en: 'Hajjah', delivery_fee: 30, cities: ['مدينة حجة', 'عبس', 'حرض'] },
  { name_ar: 'عمران', name_en: 'Amran', delivery_fee: 28, cities: ['مدينة عمران', 'خمر', 'ريدة'] },
  { name_ar: 'البيضاء', name_en: 'Al Bayda', delivery_fee: 28, cities: ['مدينة البيضاء', 'رداع', 'مكيراس'] },
  { name_ar: 'الجوف', name_en: 'Al Jawf', delivery_fee: 35, cities: ['الحزم', 'الغيل'] },
  { name_ar: 'صعدة', name_en: 'Saada', delivery_fee: 35, cities: ['مدينة صعدة', 'سحار'] },
  { name_ar: 'المحويت', name_en: 'Al Mahwit', delivery_fee: 30, cities: ['مدينة المحويت', 'شبام كوكبان'] },
  { name_ar: 'ريمة', name_en: 'Raymah', delivery_fee: 32, cities: ['الجبين', 'كسمة'] },
  { name_ar: 'الضالع', name_en: 'Al Dhale', delivery_fee: 22, cities: ['مدينة الضالع', 'قعطبة', 'دمت'] },
  { name_ar: 'سقطرى', name_en: 'Socotra', delivery_fee: 50, cities: ['حديبو', 'قلنسية'] },
];

export function getDb(): DatabaseSync {
  if (dbInstance) {
    return dbInstance;
  }

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT 'customer',
      is_banned INTEGER NOT NULL DEFAULT 0,
      oauth_provider TEXT NOT NULL DEFAULT 'local',
      oauth_subject TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL DEFAULT '',
      slug TEXT NOT NULL UNIQUE,
      description_ar TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL DEFAULT '',
      slug TEXT NOT NULL UNIQUE,
      description_ar TEXT NOT NULL DEFAULT '',
      description_en TEXT NOT NULL DEFAULT '',
      price REAL NOT NULL,
      discount_price REAL,
      sizes_json TEXT NOT NULL DEFAULT '[]',
      colors_json TEXT NOT NULL DEFAULT '[]',
      stock_qty INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active',
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_bestseller INTEGER NOT NULL DEFAULT 0,
      sales_count INTEGER NOT NULL DEFAULT 0,
      views_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS product_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      image_url TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS governorates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name_ar TEXT NOT NULL UNIQUE,
      name_en TEXT NOT NULL DEFAULT '',
      delivery_fee REAL NOT NULL DEFAULT 0,
      cities_json TEXT NOT NULL DEFAULT '[]',
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS cart_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      selected_size TEXT NOT NULL DEFAULT '',
      selected_color TEXT NOT NULL DEFAULT '',
      quantity INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      governorate TEXT NOT NULL,
      city TEXT NOT NULL,
      address_details TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      subtotal REAL NOT NULL,
      discount_total REAL NOT NULL DEFAULT 0,
      delivery_fee REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'جديد',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
      product_name TEXT NOT NULL,
      product_image TEXT NOT NULL DEFAULT '',
      selected_size TEXT NOT NULL DEFAULT '',
      selected_color TEXT NOT NULL DEFAULT '',
      quantity INTEGER NOT NULL,
      unit_price REAL NOT NULL,
      line_total REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS discounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title_ar TEXT NOT NULL,
      code TEXT NOT NULL UNIQUE,
      discount_percent REAL NOT NULL,
      start_date TEXT NOT NULL DEFAULT '',
      end_date TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      setting_key TEXT PRIMARY KEY,
      setting_value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      email TEXT NOT NULL,
      token_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token_hash TEXT NOT NULL UNIQUE,
      subject_type TEXT NOT NULL,
      subject_id INTEGER NOT NULL,
      csrf_token TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  seedInitialData(db);
  dbInstance = db;
  return db;
}

function seedInitialData(db: DatabaseSync): void {
  const settingsCount = (db.prepare('SELECT COUNT(*) as c FROM settings').get() as { c: number }).c;
  if (settingsCount === 0) {
    const defaultSettings: Record<string, string> = {
      store_name: 'وَقَــــار | WAQAR ⚜️',
      store_tagline_ar: 'أناقة الرجل السعودي والأصالة اليمنية',
      store_tagline_en: 'Luxury Saudi & Menswear Atelier',
      logo_url: 'https://cdn.imagetourls.com/uploads/tyImg/1cF25rG74.jpg',
      announcement_ar: 'تشكيلة الموسم الجديد من الثياب السعودية والبشوت الملكية — توصيل سريع من تعز إلى جميع محافظات اليمن',
      announcement_en: 'New Season Saudi Thobes & Royal Bishts — Express Delivery Across All Yemeni Governorates',
      phone_primary: '775959064',
      phone_secondary: '734743771',
      whatsapp_primary: 'https://wa.me/967775959064',
      whatsapp_secondary: 'https://wa.me/967734743771',
      whatsapp_group: 'https://chat.whatsapp.com/FaO4OuSg5VlEZXKzALo01u',
      instagram_url: 'https://www.instagram.com/w.aqar_/',
      facebook_url: 'https://www.facebook.com/profile.php?id=61586018011857',
      location_ar: 'تعز – الجمهورية اليمنية',
      location_en: 'Taiz – Republic of Yemen',
      delivery_info_ar: 'توصيل موثوق وسريع من مقرنا في تعز إلى جميع محافظات الجمهورية اليمنية مع خيار الدفع عند الاستلام.',
      delivery_info_en: 'Reliable delivery from our Taiz showroom to all Yemeni governorates with Cash on Delivery.',
      currency_label: 'ر.س',
      about_title_ar: 'حكاية وَقَــــار',
      about_body_ar: 'انطلقت دار وَقَــــار من قلب مدينة تعز لتجمع بين رصانة الزي السعودي الأصيل ودقة الخياطة الرفيعة. ننتقي أقمشتنا من أعرق المصانع اليابانية والسويسرية، ونصمم الثياب والبشوت والغتر والشماغ لتمنح الرجل اليمني والخليجي حضوراً يليق بمكانته في كل مجلس ومناسبة.',
      policies_ar: 'الاستبدال والاسترجاع متاح خلال 3 أيام من الاستلام بحالته الأصلية، مع ضمان مطابقة المقاسات وجودة القماش.',
      hero_slides_json: JSON.stringify(HERO_DEFAULT_SLIDES),
    };

    const insertSetting = db.prepare('INSERT INTO settings (setting_key, setting_value) VALUES (?, ?)');
    for (const [k, v] of Object.entries(defaultSettings)) {
      insertSetting.run(k, v);
    }
  }

  const govCount = (db.prepare('SELECT COUNT(*) as c FROM governorates').get() as { c: number }).c;
  if (govCount === 0) {
    const insertGov = db.prepare(
      'INSERT INTO governorates (name_ar, name_en, delivery_fee, cities_json, is_active) VALUES (?, ?, ?, ?, 1)'
    );
    for (const g of YEMEN_GOVERNORATES) {
      insertGov.run(g.name_ar, g.name_en, g.delivery_fee, JSON.stringify(g.cities));
    }
  }

  const catCount = (db.prepare('SELECT COUNT(*) as c FROM categories').get() as { c: number }).c;
  if (catCount === 0) {
    const categories = [
      {
        name_ar: 'الثياب الرجالية',
        name_en: 'Mens Thobes',
        slug: 'thobes',
        description_ar: 'ثياب سعودية مفصلة بدقة عالية من القطن والكتان الفاخر',
        image_url: '/src/assets/images/hero_thobe_editorial_1796688929087.jpg',
        sort_order: 1,
      },
      {
        name_ar: 'البشوت والمشالح',
        name_en: 'Royal Bishts',
        slug: 'bishts',
        description_ar: 'بشوت ملكية للمناسبات والأفراح بتطريز زري أصيل',
        image_url: '/src/assets/images/hero_bisht_majlis_1796688930373.jpg',
        sort_order: 2,
      },
      {
        name_ar: 'الأقمشة الرجالية',
        name_en: 'Mens Fabrics',
        slug: 'fabrics',
        description_ar: 'طاقات أقمشة يابانية وسويسرية فاخرة للتفصيل',
        image_url: '/src/assets/images/hero_fabric_bolts_1796688929771.jpg',
        sort_order: 3,
      },
      {
        name_ar: 'الشماغ والغترة',
        name_en: 'Shemagh & Ghutra',
        slug: 'shemagh',
        description_ar: 'شماغ قطني إنجليزي وغترة بيضاء ناعمة وعقال مرعز',
        image_url: '/src/assets/images/hero_shemagh_display_1796688931005.jpg',
        sort_order: 4,
      },
      {
        name_ar: 'الملابس الشتوية',
        name_en: 'Winter Menswear',
        slug: 'winter',
        description_ar: 'فروات صوفية وثياب شتوية دافئة بخامات فاخرة',
        image_url: '/src/assets/images/hero_winter_farwa_1796688930115.jpg',
        sort_order: 5,
      },
      {
        name_ar: 'الإكسسوارات الرجالية',
        name_en: 'Mens Accessories',
        slug: 'accessories',
        description_ar: 'أزرار أكمام ذهبية ونعال شرقية جلدية وأطقم عقال',
        image_url: '/src/assets/images/product_mens_accessories_1796688930863.jpg',
        sort_order: 6,
      },
    ];

    const insertCat = db.prepare(
      `INSERT INTO categories (name_ar, name_en, slug, description_ar, image_url, sort_order, is_active)
       VALUES (?, ?, ?, ?, ?, ?, 1)`
    );
    for (const c of categories) {
      insertCat.run(c.name_ar, c.name_en, c.slug, c.description_ar, c.image_url, c.sort_order);
    }
  }

  const prodCount = (db.prepare('SELECT COUNT(*) as c FROM products').get() as { c: number }).c;
  if (prodCount === 0) {
    const getCatId = (slug: string) =>
      (db.prepare('SELECT id FROM categories WHERE slug = ?').get(slug) as { id: number }).id;

    const products = [
      {
        category_id: getCatId('thobes'),
        name_ar: 'ثوب الديوان السعودي الأبيض الملكي',
        name_en: 'Al-Diwan Royal White Saudi Thobe',
        slug: 'al-diwan-royal-white-thobe',
        description_ar: 'ثوب رجالي سعودي فاخر مصنوع من قطن ياباني معالج مقاوم للتجعد، بقصة كلاسيكية متقنة وياقة ثابتة وأزرار مخفية لإطلالة مهيبة طوال اليوم.',
        description_en: 'Tailored Saudi thobe crafted from wrinkle-resistant Japanese cotton with structured collar and concealed placket.',
        price: 260,
        discount_price: 220,
        sizes: ['S', 'M', 'L', 'XL', 'XXL'],
        colors: ['أبيض ناصع', 'أبيض لؤلؤي'],
        stock_qty: 28,
        is_featured: 1,
        is_bestseller: 1,
        sales_count: 64,
        images: [
          '/src/assets/images/hero_thobe_editorial_1796688929087.jpg',
          '/src/assets/images/hero_fabric_bolts_1796688929771.jpg',
        ],
      },
      {
        category_id: getCatId('bishts'),
        name_ar: 'بشت الشيوخ الأسود بتطريز الزري الذهبي',
        name_en: 'Al-Shuyukh Black Gold Zari Bisht',
        slug: 'al-shuyukh-black-gold-bisht',
        description_ar: 'بشت احتفالي أسود داكن منسوج من وبر ناعم مع تطريز زري ذهبي يدوي متقن على الكتفين والصدر للمجالس الرسمية والأعراس.',
        description_en: 'Ceremonial charcoal black bisht woven from fine wool with hand-embroidered gold zari trim.',
        price: 920,
        discount_price: 790,
        sizes: ['S', 'M', 'L', 'XL', 'XXL'],
        colors: ['أسود ملكي', 'كحلي ليلي'],
        stock_qty: 12,
        is_featured: 1,
        is_bestseller: 1,
        sales_count: 42,
        images: ['/src/assets/images/hero_bisht_majlis_1796688930373.jpg'],
      },
      {
        category_id: getCatId('winter'),
        name_ar: 'فروة السراة الشتوية بالصوف الطبيعي',
        name_en: 'Al-Sarawat Wool Winter Farwa',
        slug: 'al-sarawat-wool-winter-farwa',
        description_ar: 'فروة رجالية فاخرة بلون جملي وبني داكن مبطنة بفراء دافئ مع تطريز ذهبي هادئ على الأكمام، مثالية لأجواء الشتاء الباردة في المرتفعات اليمنية.',
        description_en: 'Camel and espresso wool winter farwa coat lined with plush dark fur and subtle gold trim.',
        price: 680,
        discount_price: null,
        sizes: ['S', 'M', 'L', 'XL', 'XXL'],
        colors: ['جملي وبني', 'بني داكن'],
        stock_qty: 16,
        is_featured: 1,
        is_bestseller: 1,
        sales_count: 37,
        images: ['/src/assets/images/hero_winter_farwa_1796688930115.jpg'],
      },
      {
        category_id: getCatId('fabrics'),
        name_ar: 'طاقة قماش ربع وقفة ياباني فاخر (3.5 متر)',
        name_en: 'Japanese Quarter-Stand Thobe Fabric (3.5m)',
        slug: 'japanese-quarter-stand-fabric',
        description_ar: 'قطعة قماش رجالي ياباني ربع وقفة بنسيج ناعم ومسامية عالية لا تلتصق بالجسم، تكفي لتفصيل ثوب كامل بمقاس مريح.',
        description_en: '3.5-meter cut of breathable quarter-stand Japanese suiting fabric in pure white, ivory, desert beige, or obsidian.',
        price: 195,
        discount_price: 165,
        sizes: ['S', 'M', 'L', 'XL', 'XXL'],
        colors: ['أبيض', 'عاجي', 'بيج صحراوي', 'أسود'],
        stock_qty: 45,
        is_featured: 1,
        is_bestseller: 0,
        sales_count: 51,
        images: ['/src/assets/images/hero_fabric_bolts_1796688929771.jpg'],
      },
      {
        category_id: getCatId('shemagh'),
        name_ar: 'شماغ وقار الكلاسيكي الأحمر والغترة البيضاء',
        name_en: 'Waqar Classic Red Shemagh & Ivory Ghutra',
        slug: 'waqar-classic-red-shemagh',
        description_ar: 'شماغ قطن مصري 100% بنسج إنجليزي متطابق الأطراف يمنح ثباتاً مثالياً على الرأس مع ملمس حريري ناعم.',
        description_en: '100% combed Egyptian cotton woven shemagh with balanced edge alignment and crisp drape.',
        price: 140,
        discount_price: 115,
        sizes: ['S', 'M', 'L', 'XL', 'XXL'],
        colors: ['أحمر كلاسيكي', 'أبيض سادة'],
        stock_qty: 40,
        is_featured: 0,
        is_bestseller: 1,
        sales_count: 89,
        images: ['/src/assets/images/hero_shemagh_display_1796688931005.jpg'],
      },
      {
        category_id: getCatId('accessories'),
        name_ar: 'طقم النعال الشرقي الجلدي مع كبك ذهبي وعقال',
        name_en: 'Handcrafted Leather Sandal & Gold Cufflink Set',
        slug: 'leather-sandal-cufflink-agal-set',
        description_ar: 'نعال رجالي عربي من الجلد الطبيعي البني المحبب مع زوج كبك معدني مطلي بالذهب المطفي وعقال حرير أسود مجدول يدوياً.',
        description_en: 'Full-grain dark brown leather Arabic dress sandals paired with brushed gold cufflinks and silk-braided agal.',
        price: 310,
        discount_price: 275,
        sizes: ['S', 'M', 'L', 'XL', 'XXL'],
        colors: ['بني داكن', 'أسود'],
        stock_qty: 20,
        is_featured: 1,
        is_bestseller: 0,
        sales_count: 29,
        images: ['/src/assets/images/product_mens_accessories_1796688930863.jpg'],
      },
      {
        category_id: getCatId('thobes'),
        name_ar: 'ثوب الحجاز العاجي بقصة رسمية',
        name_en: 'Al-Hijaz Ivory Tailored Thobe',
        slug: 'al-hijaz-ivory-thobe',
        description_ar: 'ثوب رجالي بلون عاجي دافئ وخياطة سحاب مخفي مع جيب جانبي متقن، يجمع بين الخفة والفخامة اليومية.',
        description_en: 'Warm ivory tailored men’s thobe with concealed zipper placket and fine side seam pockets.',
        price: 245,
        discount_price: null,
        sizes: ['S', 'M', 'L', 'XL', 'XXL'],
        colors: ['عاجي', 'بيج فاتح'],
        stock_qty: 22,
        is_featured: 0,
        is_bestseller: 1,
        sales_count: 34,
        images: ['/src/assets/images/hero_thobe_editorial_1796688929087.jpg'],
      },
      {
        category_id: getCatId('shemagh'),
        name_ar: 'عقال المرعز الأسود الفاخر',
        name_en: 'Luxury Black Silk-Wool Agal',
        slug: 'luxury-black-agal',
        description_ar: 'عقال رجالي مصنوع من صوف المرعز والحرير الأسود الفاخر بثبات متوازن وتفاصيل جدل يدوية دقيقة.',
        description_en: 'Hand-braided black silk and merino wool agal with balanced crown structure.',
        price: 85,
        discount_price: 70,
        sizes: ['S', 'M', 'L', 'XL', 'XXL'],
        colors: ['أسود'],
        stock_qty: 35,
        is_featured: 0,
        is_bestseller: 0,
        sales_count: 46,
        images: [
          '/src/assets/images/hero_shemagh_display_1796688931005.jpg',
          '/src/assets/images/product_mens_accessories_1796688930863.jpg',
        ],
      },
    ];

    const insertProd = db.prepare(
      `INSERT INTO products (
        category_id, name_ar, name_en, slug, description_ar, description_en,
        price, discount_price, sizes_json, colors_json, stock_qty,
        status, is_featured, is_bestseller, sales_count, views_count
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?)`
    );
    const insertImg = db.prepare(
      `INSERT INTO product_images (product_id, image_url, sort_order) VALUES (?, ?, ?)`
    );

    for (const p of products) {
      const info = insertProd.run(
        p.category_id,
        p.name_ar,
        p.name_en,
        p.slug,
        p.description_ar,
        p.description_en,
        p.price,
        p.discount_price,
        JSON.stringify(p.sizes),
        JSON.stringify(p.colors),
        p.stock_qty,
        p.is_featured,
        p.is_bestseller,
        p.sales_count,
        p.sales_count * 4 + 18
      );
      const productId = Number(info.lastInsertRowid);
      p.images.forEach((img, idx) => insertImg.run(productId, img, idx));
    }
  } else {
    db.prepare(
      `UPDATE products
       SET sizes_json = '["S","M","L","XL","XXL"]'
       WHERE sizes_json IN (
         '["54","56","58","60","62"]',
         '["وسط (28)","كبير (30)","ملكي (32)"]',
         '["M","L","XL","XXL"]',
         '["3.5 متر (قطعة ثوب)"]',
         '["55","58","60"]',
         '["41","42","43","44","45"]',
         '["54","56","58","60"]',
         '["مقاس قياسي"]'
       )`
    ).run();
  }

  const discountCount = (db.prepare('SELECT COUNT(*) as c FROM discounts').get() as { c: number }).c;
  if (discountCount === 0) {
    db.prepare(
      `INSERT INTO discounts (title_ar, code, discount_percent, start_date, end_date, is_active)
       VALUES (?, ?, ?, ?, ?, 1)`
    ).run('خصم التشكيلة الموسمية', 'WAQAR10', 10, '2026-01-01', '2027-12-31');
  }
}
