// Adapted from upstream Anyesh/wardrowbe frontend/lib/generated/garment-vocabulary.ts & frontend/lib/colors.ts

export const CLOTHING_TYPE_VALUES = [
  'shirt', 't-shirt', 'top', 'pants', 'jeans', 'shorts', 'dress', 'jumpsuit', 'skirt',
  'jacket', 'coat', 'sweater', 'hoodie', 'blazer', 'suit', 'vest', 'cardigan', 'polo',
  'blouse', 'tank-top', 'shoes', 'sneakers', 'boots', 'sandals', 'socks', 'tights',
  'tie', 'hat', 'scarf', 'belt', 'bag', 'accessories', 'leggings', 'camisole',
  'bodysuit', 'sweatshirt', 'heels', 'flats', 'overalls', 'poncho', 'watch',
] as const;

export type ClothingTypeValue = (typeof CLOTHING_TYPE_VALUES)[number];

export const MATERIAL_VALUES = [
  'cotton', 'denim', 'leather', 'wool', 'polyester', 'silk', 'linen', 'knit',
  'fleece', 'suede', 'velvet', 'nylon', 'canvas', 'down', 'shearling',
] as const;

export type MaterialValue = (typeof MATERIAL_VALUES)[number];

export const FORMALITY_VALUES = [
  'very-casual', 'casual', 'smart-casual', 'business-casual', 'formal', 'very-formal',
] as const;

export type FormalityValue = (typeof FORMALITY_VALUES)[number];

export const PATTERN_VALUES = [
  'solid', 'striped', 'plaid', 'checkered', 'floral', 'graphic', 'geometric',
  'polka-dot', 'camouflage', 'animal-print',
] as const;

export type PatternValue = (typeof PATTERN_VALUES)[number];

export const ITEM_STYLE_VALUES = [
  'casual', 'classic', 'sporty', 'minimalist', 'bohemian', 'preppy', 'streetwear',
  'elegant', 'athletic', 'vintage', 'modern', 'rugged',
] as const;

export type ItemStyleValue = (typeof ITEM_STYLE_VALUES)[number];

export const SEASON_VALUES = ['spring', 'summer', 'fall', 'winter', 'all-season'] as const;
export type SeasonValue = (typeof SEASON_VALUES)[number];

export const FIT_VALUES = ['slim', 'regular', 'relaxed', 'oversized', 'tailored', 'cropped'] as const;
export type FitValue = (typeof FIT_VALUES)[number];

export const OCCASION_VALUES = [
  'casual', 'office', 'work', 'formal', 'smart-casual', 'business-casual', 'date',
  'party', 'sporty', 'sport', 'outdoor', 'travel', 'lounge', 'beach', 'interview',
  'wedding', 'dinner', 'brunch', 'gym', 'running', 'hiking', 'weekend',
] as const;

export type OccasionValue = (typeof OCCASION_VALUES)[number];

export const FEATURED_OCCASIONS: readonly OccasionValue[] = [
  'casual', 'office', 'smart-casual', 'formal', 'date', 'travel', 'outdoor', 'weekend',
] as const;

export const ROLE_VALUES = [
  'full_body', 'base_top', 'mid_layer', 'suit', 'outer_layer', 'bottom',
  'legwear', 'footwear', 'socks', 'neckwear', 'accessory',
] as const;

export type GarmentRole = (typeof ROLE_VALUES)[number];

export const ITEM_ROLE: Record<ClothingTypeValue, GarmentRole> = {
  shirt: 'base_top',
  't-shirt': 'base_top',
  top: 'base_top',
  pants: 'bottom',
  jeans: 'bottom',
  shorts: 'bottom',
  dress: 'full_body',
  jumpsuit: 'full_body',
  skirt: 'bottom',
  jacket: 'outer_layer',
  coat: 'outer_layer',
  sweater: 'mid_layer',
  hoodie: 'mid_layer',
  blazer: 'outer_layer',
  suit: 'suit',
  vest: 'mid_layer',
  cardigan: 'mid_layer',
  polo: 'base_top',
  blouse: 'base_top',
  'tank-top': 'base_top',
  shoes: 'footwear',
  sneakers: 'footwear',
  boots: 'footwear',
  sandals: 'footwear',
  socks: 'socks',
  tights: 'legwear',
  tie: 'neckwear',
  hat: 'accessory',
  scarf: 'accessory',
  belt: 'accessory',
  bag: 'accessory',
  accessories: 'accessory',
  leggings: 'bottom',
  camisole: 'base_top',
  bodysuit: 'base_top',
  sweatshirt: 'mid_layer',
  heels: 'footwear',
  flats: 'footwear',
  overalls: 'full_body',
  poncho: 'outer_layer',
  watch: 'accessory',
};

export type WardrobeCategoryBucket =
  | 'all'
  | 'tops'
  | 'layers'
  | 'outerwear'
  | 'bottoms'
  | 'full_body'
  | 'footwear'
  | 'accessories';

export const CATEGORY_BUCKETS: readonly { id: WardrobeCategoryBucket; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'tops', label: 'Tops' },
  { id: 'layers', label: 'Knit & Layers' },
  { id: 'outerwear', label: 'Outerwear' },
  { id: 'bottoms', label: 'Bottoms' },
  { id: 'full_body', label: 'Dresses & Suits' },
  { id: 'footwear', label: 'Footwear' },
  { id: 'accessories', label: 'Accessories' },
] as const;

export function roleToCategoryBucket(type: ClothingTypeValue): Exclude<WardrobeCategoryBucket, 'all'> {
  const role = ITEM_ROLE[type] ?? 'accessory';
  switch (role) {
    case 'base_top':
      return 'tops';
    case 'mid_layer':
      return 'layers';
    case 'outer_layer':
      return 'outerwear';
    case 'bottom':
    case 'legwear':
      return 'bottoms';
    case 'full_body':
    case 'suit':
      return 'full_body';
    case 'footwear':
      return 'footwear';
    default:
      return 'accessories';
  }
}

export const CLOTHING_SUBTYPES: Partial<Record<ClothingTypeValue, readonly string[]>> = {
  shirt: ['oxford', 'button-down', 'henley', 'flannel', 'camp-collar', 'poplin'],
  pants: ['trousers', 'chinos', 'pleated', 'cargo', 'joggers'],
  jeans: ['straight', 'selvedge', 'relaxed', 'wide-leg', 'slim'],
  dress: ['midi', 'slip-dress', 'shirt-dress', 'wrap', 'maxi', 'sundress'],
  skirt: ['midi', 'pleated', 'pencil', 'mini', 'maxi', 'wrap'],
  jacket: ['trench', 'denim-jacket', 'bomber', 'field', 'parka', 'windbreaker', 'puffer'],
  coat: ['overcoat', 'trench', 'peacoat', 'wrap-coat', 'puffer'],
  blazer: ['single-breasted', 'double-breasted', 'relaxed', 'linen'],
  sweater: ['crewneck', 'turtleneck', 'v-neck', 'half-zip', 'pullover'],
  vest: ['waistcoat', 'sweater-vest', 'quilted'],
  shoes: ['loafers', 'oxfords', 'derbies', 'mules', 'platforms'],
  sneakers: ['low-top', 'minimal', 'runner', 'high-top', 'slip-on'],
  boots: ['chelsea', 'ankle', 'combat', 'rain', 'knee-high'],
  bag: ['tote', 'crossbody', 'weekender', 'backpack', 'clutch'],
  tie: ['necktie', 'knit-tie', 'bow-tie'],
};

export const CLOTHING_COLORS = [
  { value: 'black', hex: '#1a1a1a', label: 'Black' },
  { value: 'white', hex: '#FAFAFA', label: 'White' },
  { value: 'gray', hex: '#808080', label: 'Gray' },
  { value: 'navy', hex: '#1B2A4A', label: 'Navy' },
  { value: 'blue', hex: '#4A7DB8', label: 'Blue' },
  { value: 'light-blue', hex: '#9CBFE0', label: 'Light Blue' },
  { value: 'red', hex: '#C44536', label: 'Red' },
  { value: 'burgundy', hex: '#722F37', label: 'Burgundy' },
  { value: 'pink', hex: '#E8A0B0', label: 'Pink' },
  { value: 'green', hex: '#4A7C59', label: 'Green' },
  { value: 'olive', hex: '#707B52', label: 'Olive' },
  { value: 'yellow', hex: '#D4A84B', label: 'Yellow' },
  { value: 'orange', hex: '#D2691E', label: 'Orange' },
  { value: 'purple', hex: '#6B5B7A', label: 'Purple' },
  { value: 'brown', hex: '#8B5A3C', label: 'Brown' },
  { value: 'tan', hex: '#C9B896', label: 'Tan' },
  { value: 'beige', hex: '#D4C4A8', label: 'Beige' },
  { value: 'cream', hex: '#F5F5DC', label: 'Cream' },
  { value: 'gold', hex: '#B08D3C', label: 'Gold' },
  { value: 'silver', hex: '#BFC1C2', label: 'Silver' },
] as const;

export type ClothingColorValue = (typeof CLOTHING_COLORS)[number]['value'];

export const COLOR_ALIASES: Record<string, ClothingColorValue> = {
  grey: 'gray',
  'light grey': 'gray',
  'light gray': 'gray',
  'dark grey': 'gray',
  'dark gray': 'gray',
  charcoal: 'gray',
  'off-white': 'cream',
  ivory: 'cream',
  ecru: 'cream',
  wine: 'burgundy',
  maroon: 'burgundy',
  'forest green': 'green',
  'army-green': 'olive',
  'army green': 'olive',
  'dark blue': 'navy',
  'royal blue': 'blue',
  teal: 'blue',
  'sky blue': 'light-blue',
  'baby blue': 'light-blue',
  camel: 'tan',
  khaki: 'tan',
  sand: 'beige',
  oatmeal: 'beige',
  'dark-brown': 'brown',
  'dark brown': 'brown',
  espresso: 'brown',
  rust: 'orange',
  terracotta: 'orange',
  coral: 'pink',
  rose: 'pink',
  mauve: 'purple',
  lavender: 'purple',
  mustard: 'yellow',
};

const SWATCH_MAP = new Map<string, string>(CLOTHING_COLORS.map((c) => [c.value, c.hex]));
const LABEL_MAP = new Map<string, string>(CLOTHING_COLORS.map((c) => [c.value, c.label]));
const ZERO_WIDTH = /[\u200b\u2060\ufeff]/g;
const WHITESPACE_RUN = /[\t\n\v\f\r \u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+/g;

export const UNKNOWN_COLOR_SWATCH = '#A8A29E';

export function normalizeColor(name: string): ClothingColorValue | null {
  const key = name
    .replace(ZERO_WIDTH, '')
    .replace(WHITESPACE_RUN, ' ')
    .replace(/^ | $/g, '')
    .toLowerCase();
  for (const candidate of [key, key.replaceAll(' ', '-')]) {
    if (SWATCH_MAP.has(candidate)) return candidate as ClothingColorValue;
    if (Object.prototype.hasOwnProperty.call(COLOR_ALIASES, candidate)) {
      return COLOR_ALIASES[candidate];
    }
  }
  return null;
}

export function colorSwatch(name: string): string {
  const normalized = normalizeColor(name);
  return (normalized && SWATCH_MAP.get(normalized)) ?? UNKNOWN_COLOR_SWATCH;
}

export function colorLabel(name: string): string {
  const normalized = normalizeColor(name);
  return (normalized && LABEL_MAP.get(normalized)) ?? formatSlug(name);
}

export function formatSlug(slug: string): string {
  return slug
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function isLightSwatch(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 180;
}
