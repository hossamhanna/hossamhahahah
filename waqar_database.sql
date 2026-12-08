-- ============================================================================
-- WAQAR | وَقَــــار ⚜️ — MySQL / MariaDB Database Schema & Initial Data
-- Compatible with InfinityFree phpMyAdmin (UTF8MB4 / InnoDB)
-- Safe to run on existing databases (uses IF NOT EXISTS and INSERT IGNORE)
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS `users` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `first_name` VARCHAR(100) NOT NULL,
  `last_name` VARCHAR(100) NOT NULL,
  `email` VARCHAR(190) NOT NULL,
  `phone` VARCHAR(40) NOT NULL DEFAULT '',
  `password_hash` VARCHAR(255) NOT NULL DEFAULT '',
  `role` VARCHAR(30) NOT NULL DEFAULT 'customer',
  `is_banned` TINYINT(1) NOT NULL DEFAULT 0,
  `oauth_provider` VARCHAR(40) NOT NULL DEFAULT 'local',
  `oauth_subject` VARCHAR(190) NOT NULL DEFAULT '',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `social_auth` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL,
  `provider` VARCHAR(40) NOT NULL,
  `provider_uid` VARCHAR(190) NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_provider_uid` (`provider`, `provider_uid`),
  CONSTRAINT `fk_social_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `admins` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `username` VARCHAR(100) NOT NULL,
  `email` VARCHAR(190) NOT NULL DEFAULT '',
  `password_hash` VARCHAR(255) NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_admins_username` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `categories` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name_ar` VARCHAR(150) NOT NULL,
  `name_en` VARCHAR(150) NOT NULL DEFAULT '',
  `slug` VARCHAR(120) NOT NULL,
  `description_ar` TEXT NOT NULL,
  `image_url` VARCHAR(500) NOT NULL DEFAULT '',
  `sort_order` INT NOT NULL DEFAULT 0,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_categories_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `products` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `category_id` INT UNSIGNED NOT NULL,
  `name_ar` VARCHAR(200) NOT NULL,
  `name_en` VARCHAR(200) NOT NULL DEFAULT '',
  `slug` VARCHAR(160) NOT NULL,
  `description_ar` TEXT NOT NULL,
  `description_en` TEXT NOT NULL,
  `price` DECIMAL(12,2) NOT NULL,
  `discount_price` DECIMAL(12,2) NULL DEFAULT NULL,
  `sizes_json` LONGTEXT NOT NULL,
  `colors_json` LONGTEXT NOT NULL,
  `stock_qty` INT NOT NULL DEFAULT 0,
  `status` VARCHAR(20) NOT NULL DEFAULT 'active',
  `is_featured` TINYINT(1) NOT NULL DEFAULT 0,
  `is_bestseller` TINYINT(1) NOT NULL DEFAULT 0,
  `sales_count` INT NOT NULL DEFAULT 0,
  `views_count` INT NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_products_slug` (`slug`),
  KEY `idx_products_cat` (`category_id`),
  CONSTRAINT `fk_products_cat` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `product_images` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `product_id` INT UNSIGNED NOT NULL,
  `image_url` VARCHAR(500) NOT NULL,
  `sort_order` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_pi_product` (`product_id`),
  CONSTRAINT `fk_pi_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `governorates` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name_ar` VARCHAR(100) NOT NULL,
  `name_en` VARCHAR(100) NOT NULL DEFAULT '',
  `delivery_fee` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `cities_json` LONGTEXT NOT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_gov_name` (`name_ar`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cart_items` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL,
  `product_id` INT UNSIGNED NOT NULL,
  `selected_size` VARCHAR(60) NOT NULL DEFAULT '',
  `selected_color` VARCHAR(60) NOT NULL DEFAULT '',
  `quantity` INT NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_cart_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_cart_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `orders` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_number` VARCHAR(40) NOT NULL,
  `user_id` INT UNSIGNED NOT NULL,
  `first_name` VARCHAR(100) NOT NULL,
  `last_name` VARCHAR(100) NOT NULL,
  `phone` VARCHAR(40) NOT NULL,
  `governorate` VARCHAR(100) NOT NULL,
  `city` VARCHAR(100) NOT NULL,
  `address_details` VARCHAR(400) NOT NULL,
  `notes` TEXT NOT NULL,
  `subtotal` DECIMAL(12,2) NOT NULL,
  `discount_total` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `delivery_fee` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `total` DECIMAL(12,2) NOT NULL,
  `status` VARCHAR(40) NOT NULL DEFAULT 'جديد',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_order_number` (`order_number`),
  CONSTRAINT `fk_orders_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `order_items` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_id` INT UNSIGNED NOT NULL,
  `product_id` INT UNSIGNED NOT NULL,
  `product_name` VARCHAR(200) NOT NULL,
  `product_image` VARCHAR(500) NOT NULL DEFAULT '',
  `selected_size` VARCHAR(60) NOT NULL DEFAULT '',
  `selected_color` VARCHAR(60) NOT NULL DEFAULT '',
  `quantity` INT NOT NULL,
  `unit_price` DECIMAL(12,2) NOT NULL,
  `line_total` DECIMAL(12,2) NOT NULL,
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_oi_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_oi_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `discounts` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `title_ar` VARCHAR(150) NOT NULL,
  `code` VARCHAR(50) NOT NULL,
  `discount_percent` DECIMAL(5,2) NOT NULL,
  `start_date` VARCHAR(30) NOT NULL DEFAULT '',
  `end_date` VARCHAR(30) NOT NULL DEFAULT '',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_discount_code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `settings` (
  `setting_key` VARCHAR(120) NOT NULL,
  `setting_value` LONGTEXT NOT NULL,
  PRIMARY KEY (`setting_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `password_resets` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL,
  `email` VARCHAR(190) NOT NULL,
  `token_hash` VARCHAR(128) NOT NULL,
  `expires_at` DATETIME NOT NULL,
  `used_at` DATETIME NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_pr_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `sessions` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `token_hash` VARCHAR(128) NOT NULL,
  `subject_type` VARCHAR(20) NOT NULL,
  `subject_id` INT UNSIGNED NOT NULL,
  `csrf_token` VARCHAR(128) NOT NULL,
  `expires_at` DATETIME NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_session_token` (`token_hash`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed Settings
INSERT IGNORE INTO `settings` (`setting_key`, `setting_value`) VALUES
('store_name', 'وَقَــــار | WAQAR ⚜️'),
('store_tagline_ar', 'أناقة الرجل السعودي والأصالة اليمنية'),
('store_tagline_en', 'Luxury Saudi & Menswear Atelier'),
('logo_url', 'https://cdn.imagetourls.com/uploads/tyImg/1cF25rG74.jpg'),
('announcement_ar', 'تشكيلة الموسم الجديد من الثياب السعودية والبشوت الملكية — توصيل سريع من تعز إلى جميع محافظات اليمن'),
('announcement_en', 'New Season Saudi Thobes & Royal Bishts — Express Delivery Across All Yemeni Governorates'),
('phone_primary', '775959064'),
('phone_secondary', '734743771'),
('whatsapp_primary', 'https://wa.me/967775959064'),
('whatsapp_secondary', 'https://wa.me/967734743771'),
('whatsapp_group', 'https://chat.whatsapp.com/FaO4OuSg5VlEZXKzALo01u'),
('instagram_url', 'https://www.instagram.com/w.aqar_/'),
('facebook_url', 'https://www.facebook.com/profile.php?id=61586018011857'),
('location_ar', 'تعز – الجمهورية اليمنية'),
('location_en', 'Taiz – Republic of Yemen'),
('delivery_info_ar', 'توصيل موثوق وسريع من مقرنا في تعز إلى جميع محافظات الجمهورية اليمنية مع خيار الدفع عند الاستلام.'),
('delivery_info_en', 'Reliable delivery from our Taiz showroom to all Yemeni governorates with Cash on Delivery.'),
('currency_label', 'ر.س'),
('about_title_ar', 'حكاية وَقَــــار'),
('about_body_ar', 'انطلقت دار وَقَــــار من قلب مدينة تعز لتجمع بين رصانة الزي السعودي الأصيل ودقة الخياطة الرفيعة. ننتقي أقمشتنا من أعرق المصانع اليابانية والسويسرية، ونصمم الثياب والبشوت والغتر والشماغ لتمنح الرجل اليمني والخليجي حضوراً يليق بمكانته في كل مجلس ومناسبة.'),
('policies_ar', 'الاستبدال والاسترجاع متاح خلال 3 أيام من الاستلام بحالته الأصلية، مع ضمان مطابقة المقاسات وجودة القماش.'),
('hero_slides_json', '[{"image":"/src/assets/images/hero_thobe_editorial_1796688929087.jpg","title_ar":"فخامة الثوب السعودي الأصيل","subtitle_ar":"تفصيل متقن بأرقى الأقمشة اليابانية والسويسرية لإطلالة تليق بالمناسبات الرفيعة","cta_ar":"تصفح الثياب الرجالية","category_slug":"thobes"},{"image":"/src/assets/images/hero_bisht_majlis_1796688930373.jpg","title_ar":"البشوت الملكية المطرزة بالزري","subtitle_ar":"هيبة الحضور في المجالس والأفراح بخيوط الزري الذهبية الفاخرة","cta_ar":"اكتشف البشوت","category_slug":"bishts"},{"image":"/src/assets/images/hero_winter_farwa_1796688930115.jpg","title_ar":"تشكيلة الشتاء والفروات الفاخرة","subtitle_ar":"دفء الصوف الطبيعي والفراء الفاخر بتصميم يجمع الأصالة والوقار","cta_ar":"تسوق الشتوي","category_slug":"winter"},{"image":"/src/assets/images/hero_fabric_bolts_1796688929771.jpg","title_ar":"أقمشة رجالية مختارة بعناية","subtitle_ar":"طاقة أقمشة ناصعة البياض وكريمية وسوداء مقاومة للتجعد وملائمة لأجواء اليمن","cta_ar":"عرض الأقمشة","category_slug":"fabrics"},{"image":"/src/assets/images/hero_shemagh_display_1796688931005.jpg","title_ar":"الشماغ والغترة والعقال","subtitle_ar":"نسج قطني فاخر بثبات عالٍ وأناقة كلاسيكية تكتمل بها إطلالة الرجل","cta_ar":"تصفح الشماغ والغترة","category_slug":"shemagh"}]');

-- Seed Yemen Governorates
INSERT IGNORE INTO `governorates` (`name_ar`, `name_en`, `delivery_fee`, `cities_json`, `is_active`) VALUES
('تعز', 'Taiz', 15.00, '["مدينة تعز","الحوبان","التربة","المخا","الراهدة"]', 1),
('صنعاء', 'Sanaa', 25.00, '["أمانة العاصمة","السبعين","حدة","شملان","همدان"]', 1),
('عدن', 'Aden', 25.00, '["كريتر","المنصورة","الشيخ عثمان","خور مكسر","البريقة"]', 1),
('إب', 'Ibb', 20.00, '["مدينة إب","جبلة","يريم","القاعدة","العدين"]', 1),
('الحديدة', 'Al Hudaydah', 30.00, '["مدينة الحديدة","باجل","زبيد","بيت الفقيه"]', 1),
('حضرموت', 'Hadhramaut', 35.00, '["المكلا","سيئون","تريم","الشحر","شبام"]', 1),
('مأرب', 'Marib', 30.00, '["مدينة مأرب","الوادي","صرواح"]', 1),
('ذمار', 'Dhamar', 22.00, '["مدينة ذمار","معبر","عنس"]', 1),
('لحج', 'Lahij', 25.00, '["الحوطة","تبن","طور الباحة"]', 1),
('أبين', 'Abyan', 28.00, '["زنجبار","جعار","لودر"]', 1),
('شبوة', 'Shabwah', 32.00, '["عتق","بيحان","نصاب"]', 1),
('المهرة', 'Al Mahrah', 40.00, '["الغيضة","شحن","حصوين"]', 1),
('حجة', 'Hajjah', 30.00, '["مدينة حجة","عبس","حرض"]', 1),
('عمران', 'Amran', 28.00, '["مدينة عمران","خمر","ريدة"]', 1),
('البيضاء', 'Al Bayda', 28.00, '["مدينة البيضاء","رداع","مكيراس"]', 1),
('الجوف', 'Al Jawf', 35.00, '["الحزم","الغيل"]', 1),
('صعدة', 'Saada', 35.00, '["مدينة صعدة","سحار"]', 1),
('المحويت', 'Al Mahwit', 30.00, '["مدينة المحويت","شبام كوكبان"]', 1),
('ريمة', 'Raymah', 32.00, '["الجبين","كسمة"]', 1),
('الضالع', 'Al Dhale', 22.00, '["مدينة الضالع","قعطبة","دمت"]', 1),
('سقطرى', 'Socotra', 50.00, '["حديبو","قلنسية"]', 1);

-- Seed Men's Categories
INSERT IGNORE INTO `categories` (`id`, `name_ar`, `name_en`, `slug`, `description_ar`, `image_url`, `sort_order`, `is_active`) VALUES
(1, 'الثياب الرجالية', 'Mens Thobes', 'thobes', 'ثياب سعودية مفصلة بدقة عالية من القطن والكتان الفاخر', '/src/assets/images/hero_thobe_editorial_1796688929087.jpg', 1, 1),
(2, 'البشوت والمشالح', 'Royal Bishts', 'bishts', 'بشوت ملكية للمناسبات والأفراح بتطريز زري أصيل', '/src/assets/images/hero_bisht_majlis_1796688930373.jpg', 2, 1),
(3, 'الأقمشة الرجالية', 'Mens Fabrics', 'fabrics', 'طاقات أقمشة يابانية وسويسرية فاخرة للتفصيل', '/src/assets/images/hero_fabric_bolts_1796688929771.jpg', 3, 1),
(4, 'الشماغ والغترة', 'Shemagh & Ghutra', 'shemagh', 'شماغ قطني إنجليزي وغترة بيضاء ناعمة وعقال مرعز', '/src/assets/images/hero_shemagh_display_1796688931005.jpg', 4, 1),
(5, 'الملابس الشتوية', 'Winter Menswear', 'winter', 'فروات صوفية وثياب شتوية دافئة بخامات فاخرة', '/src/assets/images/hero_winter_farwa_1796688930115.jpg', 5, 1),
(6, 'الإكسسوارات الرجالية', 'Mens Accessories', 'accessories', 'أزرار أكمام ذهبية ونعال شرقية جلدية وأطقم عقال', '/src/assets/images/product_mens_accessories_1796688930863.jpg', 6, 1);

-- Seed Men's Products
INSERT IGNORE INTO `products` (`id`, `category_id`, `name_ar`, `name_en`, `slug`, `description_ar`, `description_en`, `price`, `discount_price`, `sizes_json`, `colors_json`, `stock_qty`, `status`, `is_featured`, `is_bestseller`, `sales_count`, `views_count`) VALUES
(1, 1, 'ثوب الديوان السعودي الأبيض الملكي', 'Al-Diwan Royal White Saudi Thobe', 'al-diwan-royal-white-thobe', 'ثوب رجالي سعودي فاخر مصنوع من قطن ياباني معالج مقاوم للتجعد، بقصة كلاسيكية متقنة وياقة ثابتة وأزرار مخفية لإطلالة مهيبة طوال اليوم.', 'Tailored Saudi thobe crafted from wrinkle-resistant Japanese cotton.', 260.00, 220.00, '["S","M","L","XL","XXL"]', '["أبيض ناصع","أبيض لؤلؤي"]', 28, 'active', 1, 1, 64, 274),
(2, 2, 'بشت الشيوخ الأسود بتطريز الزري الذهبي', 'Al-Shuyukh Black Gold Zari Bisht', 'al-shuyukh-black-gold-bisht', 'بشت احتفالي أسود داكن منسوج من وبر ناعم مع تطريز زري ذهبي يدوي متقن على الكتفين والصدر للمجالس الرسمية والأعراس.', 'Ceremonial charcoal black bisht woven from fine wool with hand-embroidered gold zari trim.', 920.00, 790.00, '["S","M","L","XL","XXL"]', '["أسود ملكي","كحلي ليلي"]', 12, 'active', 1, 1, 42, 186),
(3, 5, 'فروة السراة الشتوية بالصوف الطبيعي', 'Al-Sarawat Wool Winter Farwa', 'al-sarawat-wool-winter-farwa', 'فروة رجالية فاخرة بلون جملي وبني داكن مبطنة بفراء دافئ مع تطريز ذهبي هادئ على الأكمام، مثالية لأجواء الشتاء الباردة في المرتفعات اليمنية.', 'Camel and espresso wool winter farwa coat lined with plush dark fur.', 680.00, NULL, '["S","M","L","XL","XXL"]', '["جملي وبني","بني داكن"]', 16, 'active', 1, 1, 37, 166),
(4, 3, 'طاقة قماش ربع وقفة ياباني فاخر (3.5 متر)', 'Japanese Quarter-Stand Thobe Fabric (3.5m)', 'japanese-quarter-stand-fabric', 'قطعة قماش رجالي ياباني ربع وقفة بنسيج ناعم ومسامية عالية لا تلتصق بالجسم، تكفي لتفصيل ثوب كامل بمقاس مريح.', '3.5-meter cut of breathable quarter-stand Japanese suiting fabric.', 195.00, 165.00, '["S","M","L","XL","XXL"]', '["أبيض","عاجي","بيج صحراوي","أسود"]', 45, 'active', 1, 0, 51, 222),
(5, 4, 'شماغ وقار الكلاسيكي الأحمر والغترة البيضاء', 'Waqar Classic Red Shemagh & Ivory Ghutra', 'waqar-classic-red-shemagh', 'شماغ قطن مصري 100% بنسج إنجليزي متطابق الأطراف يمنح ثباتاً مثالياً على الرأس مع ملمس حريري ناعم.', '100% combed Egyptian cotton woven shemagh.', 140.00, 115.00, '["S","M","L","XL","XXL"]', '["أحمر كلاسيكي","أبيض سادة"]', 40, 'active', 0, 1, 89, 374),
(6, 6, 'طقم النعال الشرقي الجلدي مع كبك ذهبي وعقال', 'Handcrafted Leather Sandal & Gold Cufflink Set', 'leather-sandal-cufflink-agal-set', 'نعال رجالي عربي من الجلد الطبيعي البني المحبب مع زوج كبك معدني مطلي بالذهب المطفي وعقال حرير أسود مجدول يدوياً.', 'Full-grain dark brown leather Arabic dress sandals paired with brushed gold cufflinks.', 310.00, 275.00, '["S","M","L","XL","XXL"]', '["بني داكن","أسود"]', 20, 'active', 1, 0, 29, 134),
(7, 1, 'ثوب الحجاز العاجي بقصة رسمية', 'Al-Hijaz Ivory Tailored Thobe', 'al-hijaz-ivory-thobe', 'ثوب رجالي بلون عاجي دافئ وخياطة سحاب مخفي مع جيب جانبي متقن، يجمع بين الخفة والفخامة اليومية.', 'Warm ivory tailored mens thobe with concealed zipper placket.', 245.00, NULL, '["S","M","L","XL","XXL"]', '["عاجي","بيج فاتح"]', 22, 'active', 0, 1, 34, 154),
(8, 4, 'عقال المرعز الأسود الفاخر', 'Luxury Black Silk-Wool Agal', 'luxury-black-agal', 'عقال رجالي مصنوع من صوف المرعز والحرير الأسود الفاخر بثبات متوازن وتفاصيل جدل يدوية دقيقة.', 'Hand-braided black silk and merino wool agal.', 85.00, 70.00, '["S","M","L","XL","XXL"]', '["أسود"]', 35, 'active', 0, 0, 46, 202);

INSERT IGNORE INTO `product_images` (`id`, `product_id`, `image_url`, `sort_order`) VALUES
(1, 1, '/src/assets/images/hero_thobe_editorial_1796688929087.jpg', 0),
(2, 1, '/src/assets/images/hero_fabric_bolts_1796688929771.jpg', 1),
(3, 2, '/src/assets/images/hero_bisht_majlis_1796688930373.jpg', 0),
(4, 3, '/src/assets/images/hero_winter_farwa_1796688930115.jpg', 0),
(5, 4, '/src/assets/images/hero_fabric_bolts_1796688929771.jpg', 0),
(6, 5, '/src/assets/images/hero_shemagh_display_1796688931005.jpg', 0),
(7, 6, '/src/assets/images/product_mens_accessories_1796688930863.jpg', 0),
(8, 7, '/src/assets/images/hero_thobe_editorial_1796688929087.jpg', 0),
(9, 8, '/src/assets/images/hero_shemagh_display_1796688931005.jpg', 0),
(10, 8, '/src/assets/images/product_mens_accessories_1796688930863.jpg', 1);

INSERT IGNORE INTO `discounts` (`id`, `title_ar`, `code`, `discount_percent`, `start_date`, `end_date`, `is_active`) VALUES
(1, 'خصم التشكيلة الموسمية', 'WAQAR10', 10.00, '2026-01-01', '2027-12-31', 1);

SET FOREIGN_KEY_CHECKS = 1;
