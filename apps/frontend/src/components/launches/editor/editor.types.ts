export type CanvasBackground =
  | { type: 'solid'; color: string }
  | { type: 'gradient'; from: string; to: string; angle: number }
  | { type: 'image'; src: string; overlayOpacity?: number };

export interface BaseElement {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  hidden?: boolean;
  locked?: boolean;
}

export interface TextElement extends BaseElement {
  kind: 'text';
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: '400' | '600' | '700' | '800';
  fontStyle: 'normal' | 'italic';
  align: 'left' | 'center' | 'right';
  color: string;
  lineHeight: number;
  backgroundColor?: string;
  padding?: number;
  borderRadius?: number;
  shadow?: boolean;
}

export type ShapeKind =
  | 'rect'
  | 'rounded'
  | 'circle'
  | 'pill'
  | 'line'
  | 'triangle'
  | 'star';

export interface ShapeElement extends BaseElement {
  kind: 'shape';
  shape: ShapeKind;
  fill: string;
  stroke: string;
  strokeWidth: number;
  borderRadius: number;
  shadow?: boolean;
}

export interface ImageFilters {
  brightness: number;
  contrast: number;
  saturate: number;
  blur: number;
  grayscale: number;
}

export interface ImageElement extends BaseElement {
  kind: 'image';
  src: string;
  fit: 'cover' | 'contain';
  borderRadius: number;
  creditId?: string;
  filters: ImageFilters;
}

export type EditorElement = TextElement | ShapeElement | ImageElement;

export interface EditorState {
  width: number;
  height: number;
  background: CanvasBackground;
  elements: EditorElement[];
}

export const DEFAULT_IMAGE_FILTERS: ImageFilters = {
  brightness: 100,
  contrast: 100,
  saturate: 100,
  blur: 0,
  grayscale: 0,
};

export interface CanvasPreset {
  id: string;
  label: string;
  width: number;
  height: number;
}

export const CANVAS_PRESETS: CanvasPreset[] = [
  { id: 'ig-portrait', label: 'Instagram 4:5 (1080×1350)', width: 1080, height: 1350 },
  { id: 'ig-square', label: 'Instagram 1:1 (1080×1080)', width: 1080, height: 1080 },
  { id: 'story-9-16', label: 'Story / Reels 9:16 (1080×1920)', width: 1080, height: 1920 },
  { id: 'social-16-9', label: 'X / LinkedIn 16:9 (1200×675)', width: 1200, height: 675 },
  { id: 'yt-16-9', label: 'YouTube 16:9 (1280×720)', width: 1280, height: 720 },
];

export const SOLID_COLORS: string[] = [
  '#0f172a',
  '#111827',
  '#09090b',
  '#ffffff',
  '#f8fafc',
  '#0d9488',
  '#10b981',
  '#6366f1',
  '#8b5cf6',
  '#ec4899',
  '#f97316',
  '#eab308',
];

export interface GradientPreset {
  id: string;
  label: string;
  from: string;
  to: string;
  angle: number;
}

export const GRADIENT_PRESETS: GradientPreset[] = [
  { id: 'postla', label: 'Postla Emerald', from: '#0f172a', to: '#0d9488', angle: 135 },
  { id: 'midnight', label: 'Midnight Teal', from: '#020617', to: '#115e59', angle: 160 },
  { id: 'violet', label: 'Royal Violet', from: '#312e81', to: '#7c3aed', angle: 135 },
  { id: 'sunset', label: 'Sunset Coral', from: '#f97316', to: '#ec4899', angle: 135 },
  { id: 'ocean', label: 'Deep Ocean', from: '#0ea5e9', to: '#1d4ed8', angle: 135 },
  { id: 'forest', label: 'Mint Glow', from: '#064e3b', to: '#10b981', angle: 145 },
  { id: 'rose', label: 'Warm Rose', from: '#be185d', to: '#fb7185', angle: 135 },
  { id: 'gold', label: 'Amber Gold', from: '#b45309', to: '#facc15', angle: 135 },
  { id: 'slate', label: 'Minimal Slate', from: '#1e293b', to: '#334155', angle: 180 },
  { id: 'cloud', label: 'Clean Pearl', from: '#f8fafc', to: '#e2e8f0', angle: 180 },
  { id: 'aurora', label: 'Aurora Mix', from: '#0f766e', to: '#6366f1', angle: 120 },
  { id: 'noir', label: 'Carbon Dark', from: '#09090b', to: '#27272a', angle: 135 },
];

export const FONT_FAMILIES: string[] = [
  'Inter',
  'Plus Jakarta Sans',
  'Georgia',
  'Trebuchet MS',
  'Impact',
  'Courier New',
  'Verdana',
];

export interface ImageFilterPreset {
  id: string;
  label: string;
  filters: ImageFilters;
}

export const IMAGE_FILTER_PRESETS: ImageFilterPreset[] = [
  { id: 'normal', label: 'Normal', filters: { brightness: 100, contrast: 100, saturate: 100, blur: 0, grayscale: 0 } },
  { id: 'vivid', label: 'Vivid', filters: { brightness: 105, contrast: 115, saturate: 135, blur: 0, grayscale: 0 } },
  { id: 'bw', label: 'B&W', filters: { brightness: 102, contrast: 118, saturate: 100, blur: 0, grayscale: 100 } },
  { id: 'warm', label: 'Warm', filters: { brightness: 104, contrast: 105, saturate: 122, blur: 0, grayscale: 0 } },
  { id: 'cool', label: 'Cool', filters: { brightness: 100, contrast: 108, saturate: 88, blur: 0, grayscale: 0 } },
  { id: 'moody', label: 'Moody', filters: { brightness: 86, contrast: 125, saturate: 82, blur: 0, grayscale: 0 } },
];

export interface TemplateMeta {
  id: string;
  titleKey: string;
  defaultTitle: string;
  previewBg: string;
  accent: string;
}

export const TEMPLATE_LIST: TemplateMeta[] = [
  {
    id: 'announcement',
    titleKey: 'editor_tpl_announcement',
    defaultTitle: 'Duyuru Kartı',
    previewBg: 'linear-gradient(135deg, #0f172a 0%, #0d9488 100%)',
    accent: '#34d399',
  },
  {
    id: 'quote',
    titleKey: 'editor_tpl_quote',
    defaultTitle: 'Minimal Söz',
    previewBg: 'linear-gradient(180deg, #f8fafc 0%, #e2e8f0 100%)',
    accent: '#0f172a',
  },
  {
    id: 'launch',
    titleKey: 'editor_tpl_launch',
    defaultTitle: 'Ürün Lansmanı',
    previewBg: 'linear-gradient(135deg, #312e81 0%, #7c3aed 100%)',
    accent: '#c4b5fd',
  },
  {
    id: 'carousel',
    titleKey: 'editor_tpl_carousel',
    defaultTitle: 'İpucu / Carousel',
    previewBg: 'linear-gradient(135deg, #020617 0%, #115e59 100%)',
    accent: '#2dd4bf',
  },
  {
    id: 'promo',
    titleKey: 'editor_tpl_promo',
    defaultTitle: 'Kampanya / Fırsat',
    previewBg: 'linear-gradient(135deg, #f97316 0%, #ec4899 100%)',
    accent: '#fef08a',
  },
  {
    id: 'brand',
    titleKey: 'editor_tpl_brand',
    defaultTitle: 'Koyu Marka Kartı',
    previewBg: 'linear-gradient(135deg, #09090b 0%, #27272a 100%)',
    accent: '#10b981',
  },
];

let uidCounter = 1;
export const nextElementId = (prefix = 'el'): string =>
  `${prefix}_${Date.now().toString(36)}_${(uidCounter++).toString(36)}`;

export const buildTemplateState = (
  templateId: string,
  width: number,
  height: number
): EditorState => {
  const s = Math.min(width, height);
  const pad = Math.round(width * 0.08);
  const innerW = width - pad * 2;

  switch (templateId) {
    case 'quote':
      return {
        width,
        height,
        background: { type: 'gradient', from: '#f8fafc', to: '#e2e8f0', angle: 180 },
        elements: [
          {
            id: nextElementId('shape'),
            name: 'Badge',
            kind: 'shape',
            shape: 'pill',
            x: pad,
            y: Math.round(height * 0.14),
            width: Math.round(s * 0.24),
            height: Math.round(s * 0.055),
            rotation: 0,
            opacity: 1,
            fill: '#0f172a',
            stroke: '',
            strokeWidth: 0,
            borderRadius: 999,
          },
          {
            id: nextElementId('text'),
            name: 'Tag',
            kind: 'text',
            text: 'GÜNÜN NOTU',
            x: pad,
            y: Math.round(height * 0.14),
            width: Math.round(s * 0.24),
            height: Math.round(s * 0.055),
            rotation: 0,
            opacity: 1,
            fontFamily: 'Inter',
            fontSize: Math.round(s * 0.024),
            fontWeight: '700',
            fontStyle: 'normal',
            align: 'center',
            color: '#ffffff',
            lineHeight: 1.2,
          },
          {
            id: nextElementId('text'),
            name: 'Quote',
            kind: 'text',
            text: 'Tutarlı paylaşım, algoritmadan daha güçlüdür.',
            x: pad,
            y: Math.round(height * 0.28),
            width: innerW,
            height: Math.round(height * 0.36),
            rotation: 0,
            opacity: 1,
            fontFamily: 'Georgia',
            fontSize: Math.round(s * 0.068),
            fontWeight: '700',
            fontStyle: 'normal',
            align: 'left',
            color: '#0f172a',
            lineHeight: 1.25,
          },
          {
            id: nextElementId('shape'),
            name: 'Divider',
            kind: 'shape',
            shape: 'line',
            x: pad,
            y: Math.round(height * 0.72),
            width: Math.round(width * 0.22),
            height: 6,
            rotation: 0,
            opacity: 1,
            fill: '#0d9488',
            stroke: '',
            strokeWidth: 0,
            borderRadius: 4,
          },
          {
            id: nextElementId('text'),
            name: 'Author',
            kind: 'text',
            text: '@hesabiniz',
            x: pad,
            y: Math.round(height * 0.77),
            width: innerW,
            height: Math.round(s * 0.07),
            rotation: 0,
            opacity: 0.75,
            fontFamily: 'Inter',
            fontSize: Math.round(s * 0.032),
            fontWeight: '600',
            fontStyle: 'normal',
            align: 'left',
            color: '#334155',
            lineHeight: 1.3,
          },
        ],
      };

    case 'launch':
      return {
        width,
        height,
        background: { type: 'gradient', from: '#312e81', to: '#7c3aed', angle: 135 },
        elements: [
          {
            id: nextElementId('shape'),
            name: 'Glow Circle',
            kind: 'shape',
            shape: 'circle',
            x: Math.round(width * 0.62),
            y: Math.round(-height * 0.08),
            width: Math.round(s * 0.62),
            height: Math.round(s * 0.62),
            rotation: 0,
            opacity: 0.16,
            fill: '#ffffff',
            stroke: '',
            strokeWidth: 0,
            borderRadius: 0,
          },
          {
            id: nextElementId('text'),
            name: 'Kicker',
            kind: 'text',
            text: 'YENİ ÖZELLİK',
            x: pad,
            y: Math.round(height * 0.14),
            width: Math.round(s * 0.34),
            height: Math.round(s * 0.065),
            rotation: 0,
            opacity: 1,
            fontFamily: 'Inter',
            fontSize: Math.round(s * 0.025),
            fontWeight: '800',
            fontStyle: 'normal',
            align: 'center',
            color: '#312e81',
            lineHeight: 1.2,
            backgroundColor: '#c4b5fd',
            padding: Math.round(s * 0.015),
            borderRadius: 999,
          },
          {
            id: nextElementId('text'),
            name: 'Title',
            kind: 'text',
            text: 'İş Akışını 10x Hızlandır',
            x: pad,
            y: Math.round(height * 0.28),
            width: innerW,
            height: Math.round(height * 0.28),
            rotation: 0,
            opacity: 1,
            fontFamily: 'Inter',
            fontSize: Math.round(s * 0.082),
            fontWeight: '800',
            fontStyle: 'normal',
            align: 'left',
            color: '#ffffff',
            lineHeight: 1.15,
            shadow: true,
          },
          {
            id: nextElementId('text'),
            name: 'Subtitle',
            kind: 'text',
            text: 'Tüm kanallarını tek panelden planla, analiz et ve otomatikleştir.',
            x: pad,
            y: Math.round(height * 0.58),
            width: innerW,
            height: Math.round(height * 0.16),
            rotation: 0,
            opacity: 0.9,
            fontFamily: 'Inter',
            fontSize: Math.round(s * 0.036),
            fontWeight: '400',
            fontStyle: 'normal',
            align: 'left',
            color: '#ede9fe',
            lineHeight: 1.4,
          },
          {
            id: nextElementId('text'),
            name: 'CTA',
            kind: 'text',
            text: 'Şimdi Deneyin →',
            x: pad,
            y: Math.round(height * 0.8),
            width: Math.round(s * 0.42),
            height: Math.round(s * 0.085),
            rotation: 0,
            opacity: 1,
            fontFamily: 'Inter',
            fontSize: Math.round(s * 0.034),
            fontWeight: '700',
            fontStyle: 'normal',
            align: 'center',
            color: '#1e1b4b',
            lineHeight: 1.2,
            backgroundColor: '#ffffff',
            padding: Math.round(s * 0.02),
            borderRadius: 16,
          },
        ],
      };

    case 'carousel':
      return {
        width,
        height,
        background: { type: 'gradient', from: '#020617', to: '#115e59', angle: 160 },
        elements: [
          {
            id: nextElementId('shape'),
            name: 'Card',
            kind: 'shape',
            shape: 'rounded',
            x: pad,
            y: Math.round(height * 0.12),
            width: innerW,
            height: Math.round(height * 0.76),
            rotation: 0,
            opacity: 0.25,
            fill: '#0f172a',
            stroke: '#2dd4bf',
            strokeWidth: 3,
            borderRadius: 32,
          },
          {
            id: nextElementId('text'),
            name: 'Step',
            kind: 'text',
            text: '01 / 05 İPUCU',
            x: Math.round(width * 0.14),
            y: Math.round(height * 0.18),
            width: Math.round(width * 0.72),
            height: Math.round(s * 0.06),
            rotation: 0,
            opacity: 1,
            fontFamily: 'Inter',
            fontSize: Math.round(s * 0.028),
            fontWeight: '700',
            fontStyle: 'normal',
            align: 'left',
            color: '#2dd4bf',
            lineHeight: 1.2,
          },
          {
            id: nextElementId('text'),
            name: 'Headline',
            kind: 'text',
            text: 'Etkileşimi Artıran 5 İçerik Kuralı',
            x: Math.round(width * 0.14),
            y: Math.round(height * 0.29),
            width: Math.round(width * 0.72),
            height: Math.round(height * 0.34),
            rotation: 0,
            opacity: 1,
            fontFamily: 'Inter',
            fontSize: Math.round(s * 0.072),
            fontWeight: '800',
            fontStyle: 'normal',
            align: 'left',
            color: '#ffffff',
            lineHeight: 1.2,
          },
          {
            id: nextElementId('text'),
            name: 'Swipe',
            kind: 'text',
            text: 'Kaydırarak incele →',
            x: Math.round(width * 0.14),
            y: Math.round(height * 0.74),
            width: Math.round(width * 0.72),
            height: Math.round(s * 0.06),
            rotation: 0,
            opacity: 0.85,
            fontFamily: 'Inter',
            fontSize: Math.round(s * 0.032),
            fontWeight: '600',
            fontStyle: 'normal',
            align: 'left',
            color: '#cbd5e1',
            lineHeight: 1.3,
          },
        ],
      };

    case 'promo':
      return {
        width,
        height,
        background: { type: 'gradient', from: '#f97316', to: '#ec4899', angle: 135 },
        elements: [
          {
            id: nextElementId('shape'),
            name: 'Star',
            kind: 'shape',
            shape: 'star',
            x: Math.round(width * 0.72),
            y: Math.round(height * 0.08),
            width: Math.round(s * 0.18),
            height: Math.round(s * 0.18),
            rotation: 12,
            opacity: 0.9,
            fill: '#fef08a',
            stroke: '',
            strokeWidth: 0,
            borderRadius: 0,
          },
          {
            id: nextElementId('text'),
            name: 'Discount',
            kind: 'text',
            text: '%40 İNDİRİM',
            x: pad,
            y: Math.round(height * 0.22),
            width: innerW,
            height: Math.round(height * 0.2),
            rotation: 0,
            opacity: 1,
            fontFamily: 'Impact',
            fontSize: Math.round(s * 0.11),
            fontWeight: '800',
            fontStyle: 'normal',
            align: 'center',
            color: '#ffffff',
            lineHeight: 1.1,
            shadow: true,
          },
          {
            id: nextElementId('text'),
            name: 'Subtitle',
            kind: 'text',
            text: 'Sadece bu hafta sonuna özel erken erişim fırsatı',
            x: pad,
            y: Math.round(height * 0.46),
            width: innerW,
            height: Math.round(height * 0.18),
            rotation: 0,
            opacity: 0.95,
            fontFamily: 'Inter',
            fontSize: Math.round(s * 0.042),
            fontWeight: '600',
            fontStyle: 'normal',
            align: 'center',
            color: '#fff7ed',
            lineHeight: 1.35,
          },
          {
            id: nextElementId('text'),
            name: 'CTA',
            kind: 'text',
            text: 'KOD: POSTLA40',
            x: Math.round(width * 0.22),
            y: Math.round(height * 0.72),
            width: Math.round(width * 0.56),
            height: Math.round(s * 0.095),
            rotation: 0,
            opacity: 1,
            fontFamily: 'Inter',
            fontSize: Math.round(s * 0.036),
            fontWeight: '800',
            fontStyle: 'normal',
            align: 'center',
            color: '#9a3412',
            lineHeight: 1.2,
            backgroundColor: '#fef08a',
            padding: Math.round(s * 0.02),
            borderRadius: 999,
          },
        ],
      };

    case 'brand':
      return {
        width,
        height,
        background: { type: 'gradient', from: '#09090b', to: '#27272a', angle: 135 },
        elements: [
          {
            id: nextElementId('shape'),
            name: 'Accent Bar',
            kind: 'shape',
            shape: 'rounded',
            x: pad,
            y: Math.round(height * 0.16),
            width: Math.round(s * 0.09),
            height: Math.round(s * 0.015),
            rotation: 0,
            opacity: 1,
            fill: '#10b981',
            stroke: '',
            strokeWidth: 0,
            borderRadius: 8,
          },
          {
            id: nextElementId('text'),
            name: 'Heading',
            kind: 'text',
            text: 'Sosyal Medyanı Otomatiğe Bağla',
            x: pad,
            y: Math.round(height * 0.24),
            width: innerW,
            height: Math.round(height * 0.3),
            rotation: 0,
            opacity: 1,
            fontFamily: 'Inter',
            fontSize: Math.round(s * 0.075),
            fontWeight: '800',
            fontStyle: 'normal',
            align: 'left',
            color: '#ffffff',
            lineHeight: 1.18,
          },
          {
            id: nextElementId('text'),
            name: 'Footer',
            kind: 'text',
            text: 'usepostla.com',
            x: pad,
            y: Math.round(height * 0.78),
            width: innerW,
            height: Math.round(s * 0.07),
            rotation: 0,
            opacity: 1,
            fontFamily: 'Inter',
            fontSize: Math.round(s * 0.032),
            fontWeight: '600',
            fontStyle: 'normal',
            align: 'left',
            color: '#34d399',
            lineHeight: 1.2,
          },
        ],
      };

    case 'announcement':
    default:
      return {
        width,
        height,
        background: { type: 'gradient', from: '#0f172a', to: '#0d9488', angle: 135 },
        elements: [
          {
            id: nextElementId('shape'),
            name: 'Decor Circle',
            kind: 'shape',
            shape: 'circle',
            x: Math.round(width * 0.65),
            y: Math.round(height * 0.68),
            width: Math.round(s * 0.52),
            height: Math.round(s * 0.52),
            rotation: 0,
            opacity: 0.14,
            fill: '#34d399',
            stroke: '',
            strokeWidth: 0,
            borderRadius: 0,
          },
          {
            id: nextElementId('text'),
            name: 'Badge',
            kind: 'text',
            text: 'DUYURU',
            x: pad,
            y: Math.round(height * 0.15),
            width: Math.round(s * 0.24),
            height: Math.round(s * 0.06),
            rotation: 0,
            opacity: 1,
            fontFamily: 'Inter',
            fontSize: Math.round(s * 0.025),
            fontWeight: '800',
            fontStyle: 'normal',
            align: 'center',
            color: '#042f2e',
            lineHeight: 1.2,
            backgroundColor: '#34d399',
            padding: Math.round(s * 0.015),
            borderRadius: 999,
          },
          {
            id: nextElementId('text'),
            name: 'Title',
            kind: 'text',
            text: 'Başlığını Buraya Yaz',
            x: pad,
            y: Math.round(height * 0.28),
            width: innerW,
            height: Math.round(height * 0.26),
            rotation: 0,
            opacity: 1,
            fontFamily: 'Inter',
            fontSize: Math.round(s * 0.078),
            fontWeight: '800',
            fontStyle: 'normal',
            align: 'left',
            color: '#ffffff',
            lineHeight: 1.18,
            shadow: true,
          },
          {
            id: nextElementId('text'),
            name: 'Body',
            kind: 'text',
            text: 'Çift tıklayarak metni düzenle, soldan görsel veya arka plan ekle.',
            x: pad,
            y: Math.round(height * 0.58),
            width: innerW,
            height: Math.round(height * 0.18),
            rotation: 0,
            opacity: 0.88,
            fontFamily: 'Inter',
            fontSize: Math.round(s * 0.036),
            fontWeight: '400',
            fontStyle: 'normal',
            align: 'left',
            color: '#e2e8f0',
            lineHeight: 1.4,
          },
        ],
      };
  }
};
