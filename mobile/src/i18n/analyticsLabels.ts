import { Language } from './translations';

const ANALYTICS_LABEL_TR: Record<string, string> = {
  // YouTube
  'estimated minutes watched': 'Tahmini İzlenme (dk)',
  'average view duration': 'Ort. İzlenme Süresi',
  'average view percentage': 'Ort. İzlenme Oranı',
  'subscribers gained': 'Kazanılan Abone',
  'subscribers lost': 'Kaybedilen Abone',
  views: 'Görüntülenme',
  likes: 'Beğeni',
  comments: 'Yorum',
  favorites: 'Favori',

  // TikTok / TikTok Business
  followers: 'Takipçi',
  following: 'Takip Edilen',
  'total likes': 'Toplam Beğeni',
  videos: 'Video',
  'recent likes': 'Son Beğeniler',
  'recent comments': 'Son Yorumlar',
  'recent shares': 'Son Paylaşımlar',
  shares: 'Paylaşım',

  // Instagram / Threads
  reach: 'Erişim',
  'follower count': 'Takipçi Sayısı',
  saves: 'Kaydetme',
  replies: 'Yanıt',
  reposts: 'Yeniden Paylaşım',
  interactions: 'Etkileşim',
  'accounts engaged': 'Etkileşime Geçen Hesap',
  engagement: 'Etkileşim',
  follows: 'Takip',
  'profile visits': 'Profil Ziyareti',
  'profile views': 'Profil Görüntüleme',
  'story navigation': 'Hikaye Gezinmesi',
  'profile activity': 'Profil Aktivitesi',
  'average seconds watched': 'Ort. İzlenme (sn)',
  'minutes watched': 'İzlenme (dk)',
  'skip rate': 'Atlama Oranı',

  // Facebook
  'page impressions': 'Sayfa Gösterimi',
  'posts engagement': 'Gönderi Etkileşimi',
  'page followers': 'Sayfa Takipçisi',
  'media views': 'Medya Görüntüleme',
  impressions: 'Gösterim',
  clicks: 'Tıklama',
  'clicks by type': 'Türe Göre Tıklama',
  reactions: 'Tepki',
  plays: 'Oynatma',

  // LinkedIn
  'page views': 'Sayfa Görüntüleme',
  'organic followers': 'Organik Takipçi',
  'paid followers': 'Ücretli Takipçi',
  'unique impressions': 'Tekil Gösterim',

  // X (Twitter)
  impression: 'Gösterim',
  bookmark: 'Yer İmi',
  bookmarks: 'Yer İmi',
  like: 'Beğeni',
  quote: 'Alıntı',
  quotes: 'Alıntı',
  reply: 'Yanıt',
  retweet: 'Retweet',
  retweets: 'Retweet',

  // Pinterest
  'pin click rate': 'Pin Tıklama Oranı',
  'pin clicks': 'Pin Tıklaması',
  'outbound clicks': 'Dış Bağlantı Tıklaması',

  // Google Business Profile (GMB)
  'website clicks': 'Web Sitesi Tıklaması',
  'phone calls': 'Telefon Araması',
  'direction requests': 'Yol Tarifi İsteği',
  'desktop map views': 'Masaüstü Harita Görüntüleme',
  'mobile map views': 'Mobil Harita Görüntüleme',

  // Other providers (Bluesky, Reddit, Dev.to, Hashnode, Mastodon, Farcaster, Lemmy, Listmonk, Tumblr, VK)
  recasts: 'Yeniden Paylaşım',
  score: 'Puan',
  upvotes: 'Yukarı Oy',
  downvotes: 'Aşağı Oy',
  'upvote ratio': 'Olumlu Oy Oranı',
  sent: 'Gönderilen',
  bounces: 'Geri Dönen',
  boosts: 'Öne Çıkarma',
  notes: 'Not',
  reblogs: 'Yeniden Blog',

  // Breakdown dimensions & common items
  'content type': 'İçerik Türü',
  audience: 'Kitle',
  action: 'Eylem',
  'click type': 'Tıklama Türü',
  reaction: 'Tepki',
  posts: 'Gönderiler',
  carousels: 'Karuseller',
  reels: 'Reels',
  stories: 'Hikayeler',
  ads: 'Reklamlar',
  'non followers': 'Takip Etmeyenler',
  'tap forward': 'İleri Dokunma',
  'tap back': 'Geri Dokunma',
  exit: 'Çıkış',
  'swipe forward': 'İleri Kaydırma',
  'bio link': 'Biyografi Bağlantısı',
  call: 'Arama',
  email: 'E-posta',
  text: 'Mesaj',
  directions: 'Yol Tarifi',
  other: 'Diğer',
  love: 'Muhteşem',
  haha: 'Haha',
  wow: 'İnanılmaz',
  sad: 'Üzgün',
  angry: 'Kızgın',
  'link clicks': 'Bağlantı Tıklamaları',
  'photo views': 'Fotoğraf Görüntüleme',
  'video plays': 'Video Oynatma',
  'other clicks': 'Diğer Tıklamalar',
};

export function localizeAnalyticsLabel(
  rawLabel: string,
  language: Language
): string {
  const trimmed = (rawLabel || '').trim();
  if (!trimmed) return '';
  if (language !== 'tr') return trimmed;

  const normalized = trimmed
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ');

  return ANALYTICS_LABEL_TR[normalized] || trimmed;
}
