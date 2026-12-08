import type { Lang } from '../types.ts';

export const UI_COPY: Record<
  Lang,
  {
    navHome: string;
    navShop: string;
    navCategories: string;
    navTracking: string;
    navAbout: string;
    navContact: string;
    searchPlaceholder: string;
    browseCategories: string;
    categoriesKicker: string;
    categoriesTitle: string;
    viewAll: string;
    shopKicker: string;
    shopTitle: string;
    allFilter: string;
    offersFilter: string;
    emptyTitle: string;
    emptyDesc: string;
    bestsellersKicker: string;
    bestsellersTitle: string;
    offersKicker: string;
    offersTitle: string;
    aboutKicker: string;
    contactKicker: string;
    contactTitle: string;
    addToBag: string;
    checkoutNow: string;
    sizeLabel: string;
    colorLabel: string;
    qtyLabel: string;
    inStock: string;
    outOfStock: string;
    specialOffer: string;
    preview: string;
    registerRequiredToast: string;
    policies: string;
    trackTitle: string;
    trackKicker: string;
    trackDesc: string;
    trackBtn: string;
    bagTitle: string;
    bagEmpty: string;
    bagEmptyDesc: string;
    proceedCheckout: string;
  }
> = {
  ar: {
    navHome: 'الرئيسية',
    navShop: 'المتجر',
    navCategories: 'التصنيفات',
    navTracking: 'تتبع الطلب',
    navAbout: 'من نحن',
    navContact: 'تواصل معنا',
    searchPlaceholder: 'ابحث عن ثوب، بشت، شماغ...',
    browseCategories: 'استعراض التصنيفات',
    categoriesKicker: 'أقسام الأزياء الرجالية',
    categoriesTitle: 'تشكيلة متكاملة لإطلالة الرجل',
    viewAll: 'عرض جميع المنتجات',
    shopKicker: 'المعرض الكامل',
    shopTitle: 'أحدث المنتجات والتشكيلة المختارة',
    allFilter: 'الكل',
    offersFilter: 'العروض',
    emptyTitle: 'لا توجد منتجات مطابقة لخيارك الحالي',
    emptyDesc: 'جرّب مسح البحث أو اختيار تصنيف آخر لعرض كافة الأزياء الرجالية.',
    bestsellersKicker: 'الأكثر طلباً في اليمن',
    bestsellersTitle: 'المنتجات الأكثر مبيعاً',
    offersKicker: 'خصومات موسمية حقيقية',
    offersTitle: 'عروض وَقَــــار المميزة',
    aboutKicker: 'دار وَقَــــار للأزياء الرجالية',
    contactKicker: 'تواصل مباشر مع فرع تعز',
    contactTitle: 'نسعد بخدمتك في أي وقت',
    addToBag: 'أضف للسلة',
    checkoutNow: 'إتمام الشراء الآن',
    sizeLabel: 'المقاس',
    colorLabel: 'اللون المتاح',
    qtyLabel: 'الكمية',
    inStock: 'متوفر',
    outOfStock: 'نفذت الكمية',
    specialOffer: 'عرض خاص',
    preview: 'معاينة',
    registerRequiredToast: 'يجب إنشاء حساب جديد أو تسجيل الدخول أولاً قبل إضافة المنتجات أو الشراء',
    policies: 'السياسات',
    trackTitle: 'تتبع حالة طلبك',
    trackKicker: 'متابعة الشحنات والطلبات',
    trackDesc: 'أدخل رقم الطلب ورقم الهاتف المسجل لمعرفة المرحلة الحالية لطلبك وتفاصيل التوصيل.',
    trackBtn: 'تتبع الطلب',
    bagTitle: 'سلة التسوق',
    bagEmpty: 'سلتك فارغة حالياً',
    bagEmptyDesc: 'اختر ما يناسبك من تشكيلة وَقَــــار الرجالية لإضافته هنا.',
    proceedCheckout: 'إتمام الطلب والتوصيل',
  },
  en: {
    navHome: 'Home',
    navShop: 'Shop',
    navCategories: 'Categories',
    navTracking: 'Track Order',
    navAbout: 'About',
    navContact: 'Contact',
    searchPlaceholder: 'Search thobe, bisht, shemagh...',
    browseCategories: 'Browse Categories',
    categoriesKicker: 'Menswear Collections',
    categoriesTitle: 'Tailored Elegance for Men',
    viewAll: 'View All Products',
    shopKicker: 'Full Showroom',
    shopTitle: 'Latest Arrivals & Curated Pieces',
    allFilter: 'All',
    offersFilter: 'Offers',
    emptyTitle: 'No products match your selection',
    emptyDesc: 'Try clearing the search or choosing another category.',
    bestsellersKicker: 'Most Requested in Yemen',
    bestsellersTitle: 'Bestselling Menswear',
    offersKicker: 'Seasonal Offers',
    offersTitle: 'WAQAR Special Offers',
    aboutKicker: 'WAQAR Menswear House',
    contactKicker: 'Direct Contact · Taiz Showroom',
    contactTitle: 'At Your Service Anytime',
    addToBag: 'Add to Bag',
    checkoutNow: 'Checkout Now',
    sizeLabel: 'Size',
    colorLabel: 'Color',
    qtyLabel: 'Quantity',
    inStock: 'In Stock',
    outOfStock: 'Out of Stock',
    specialOffer: 'Special Offer',
    preview: 'Preview',
    registerRequiredToast: 'Please create an account or sign in first before adding items or purchasing',
    policies: 'Policies',
    trackTitle: 'Track Your Order',
    trackKicker: 'Shipment & Order Status',
    trackDesc: 'Enter your order number and registered phone number to view live status.',
    trackBtn: 'Track Order',
    bagTitle: 'Shopping Bag',
    bagEmpty: 'Your bag is currently empty',
    bagEmptyDesc: 'Explore WAQAR luxury menswear to add pieces here.',
    proceedCheckout: 'Proceed to Checkout',
  },
  fr: {
    navHome: 'Accueil',
    navShop: 'Boutique',
    navCategories: 'Catégories',
    navTracking: 'Suivi',
    navAbout: 'À propos',
    navContact: 'Contact',
    searchPlaceholder: 'Rechercher thobe, bisht, shemagh...',
    browseCategories: 'Parcourir les catégories',
    categoriesKicker: 'Collections Homme',
    categoriesTitle: 'Élégance Masculine Sur Mesure',
    viewAll: 'Voir tous les produits',
    shopKicker: 'Catalogue Complet',
    shopTitle: 'Nouveautés et Sélection',
    allFilter: 'Tout',
    offersFilter: 'Offres',
    emptyTitle: 'Aucun produit ne correspond à votre recherche',
    emptyDesc: 'Essayez de réinitialiser les filtres pour afficher toute la collection.',
    bestsellersKicker: 'Les Plus Demandés au Yémen',
    bestsellersTitle: 'Meilleures Ventes',
    offersKicker: 'Offres Saisonnières',
    offersTitle: 'Offres Spéciales WAQAR',
    aboutKicker: 'Maison WAQAR Homme',
    contactKicker: 'Contact Direct · Taïz',
    contactTitle: 'À Votre Service à Tout Moment',
    addToBag: 'Ajouter',
    checkoutNow: 'Commander',
    sizeLabel: 'Taille',
    colorLabel: 'Couleur',
    qtyLabel: 'Quantité',
    inStock: 'En Stock',
    outOfStock: 'Rupture',
    specialOffer: 'Offre Spéciale',
    preview: 'Aperçu',
    registerRequiredToast: 'Veuillez créer un compte ou vous connecter avant d’ajouter ou d’acheter',
    policies: 'Politiques',
    trackTitle: 'Suivre Votre Commande',
    trackKicker: 'Suivi des Expéditions',
    trackDesc: 'Saisissez votre numéro de commande et votre téléphone pour suivre la livraison.',
    trackBtn: 'Suivre',
    bagTitle: 'Panier',
    bagEmpty: 'Votre panier est vide',
    bagEmptyDesc: 'Découvrez la collection masculine WAQAR.',
    proceedCheckout: 'Passer la commande',
  },
};
