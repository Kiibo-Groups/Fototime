export type Category = 'SPORTS' | 'RUNNING' | 'CYCLING' | 'WEDDING' | 'GRADUATION' | 'CORPORATE' | 'OTHER';

export interface Photographer {
  id: string;
  name: string;
  username: string;
  avatar: string;
  bio: string;
  instagram?: string;
  website?: string;
  watermarkMode?: 'ANTI_AI_SCAN' | 'CLASSIC';
  watermarkText?: string;
  watermarkOpacity?: number;
  rating: number;
  totalSales: number;
}

export interface Photo {
  id: string;
  eventId: string;
  url: string;
  highResUrl: string;
  dorsal?: string; // Bib number
  capturedAt: string; // ISO string or HH:mm
  faceIds?: string[];
  price: number; // in ARS / local
  width: number;
  height: number;
}

export interface WatermarkShieldSettings {
  policy: 'default' | 'force_all' | 'disabled';
  speedSec: number;
  blurPx: number;
  bandPct: number;
  darkenPct: number;
  privacyLock: boolean;
  driftTextEnabled: boolean;
}

export interface EventItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: Category;
  date: string;
  location: string;
  coverImage: string;
  photographer: Photographer;
  watermarkShield?: WatermarkShieldSettings;
  photoCount: number;
  pricePerPhoto: number;
  fullAlbumPrice: number;
  runnerPackPrice?: number;
  runnerPackMinPhotos?: number;
  galleryStatus?: 'COMING_SOON' | 'READY';
  whatsappAlertsEnabled?: boolean;
  fullAlbumDiscountPercent: number;
  tags: string[];
}

export interface RunnerPackSelection {
  eventId: string;
  eventTitle: string;
  matchType: 'DORSAL' | 'FACE';
  matchValue: string;
  photoIds: string[];
  fixedPrice: number;
  minPhotos: number;
}

export interface CartItem {
  photo: Photo;
  event: Pick<EventItem, 'id' | 'title' | 'slug' | 'pricePerPhoto'> & {
    fullAlbumPrice?: number;
    runnerPackPrice?: number;
    runnerPackMinPhotos?: number;
    photoCount?: number;
  };
}

export interface Order {
  id: string;
  customerName: string;
  customerEmail: string;
  items: CartItem[];
  subtotal: number;
  discount: number;
  total: number;
  paymentMethod: 'mercadopago' | 'stripe';
  status: 'completed' | 'pending';
  createdAt: string;
}
