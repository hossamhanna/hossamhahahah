export type Lang = 'ar' | 'en' | 'fr';
export type ThemeMode = 'light' | 'dark';

export interface HeroSlide {
  image: string;
  title_ar: string;
  subtitle_ar: string;
  cta_ar: string;
  category_slug: string;
}

export interface Category {
  id: number;
  name_ar: string;
  name_en: string;
  slug: string;
  description_ar: string;
  image_url: string;
  sort_order: number;
  is_active: number;
}

export interface Product {
  id: number;
  category_id: number;
  category_name_ar: string;
  category_name_en?: string;
  category_slug: string;
  name_ar: string;
  name_en: string;
  slug: string;
  description_ar: string;
  description_en: string;
  price: number;
  discount_price: number | null;
  sizes: string[];
  colors: string[];
  stock_qty: number;
  status: 'active' | 'hidden';
  is_featured: number;
  is_bestseller: number;
  sales_count: number;
  views_count: number;
  images: string[];
  created_at: string;
}

export interface Governorate {
  id: number;
  name_ar: string;
  name_en: string;
  delivery_fee: number;
  cities: string[];
  is_active?: number;
}

export interface Discount {
  id: number;
  title_ar: string;
  code: string;
  discount_percent: number;
  start_date: string;
  end_date: string;
  is_active?: number;
}

export interface CustomerUser {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  oauth_provider: string;
  created_at: string;
}

export interface CartItem {
  id: number;
  product_id: number;
  selected_size: string;
  selected_color: string;
  quantity: number;
  name_ar: string;
  name_en: string;
  price: number;
  discount_price: number | null;
  stock_qty: number;
  image_url: string | null;
}

export interface OrderItem {
  id: number;
  product_id: number;
  product_name: string;
  product_image: string;
  selected_size: string;
  selected_color: string;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export interface OrderRecord {
  id: number;
  order_number: string;
  user_id: number;
  first_name: string;
  last_name: string;
  phone: string;
  governorate: string;
  city: string;
  address_details: string;
  notes: string;
  subtotal: number;
  discount_total: number;
  delivery_fee: number;
  total: number;
  status: string;
  created_at: string;
  updated_at: string;
  items: OrderItem[];
}

export interface OAuthAvailability {
  google: boolean;
  facebook: boolean;
  apple: boolean;
}

export interface StorefrontPayload {
  settings: Record<string, string>;
  categories: Category[];
  products: Product[];
  governorates: Governorate[];
  discounts: Discount[];
  oauth: OAuthAvailability;
}
