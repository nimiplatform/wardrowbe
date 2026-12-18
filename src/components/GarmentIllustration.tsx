import { useId } from 'react';
import type { WardrobeItem } from '@/domain/types';
import { colorSwatch, isLightSwatch } from '@/domain/vocabulary';

interface GarmentIllustrationProps {
  item: Pick<WardrobeItem, 'type' | 'primaryColor' | 'colors' | 'pattern' | 'name'>;
  photoDataUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

function getStrokeForFill(hex: string): string {
  return isLightSwatch(hex) ? '#78716c' : 'rgba(255,255,255,0.22)';
}

function getDetailColor(hex: string): string {
  return isLightSwatch(hex) ? 'rgba(24,24,27,0.34)' : 'rgba(255,255,255,0.42)';
}

function renderGarmentShape(type: WardrobeItem['type'], fill: string, detail: string, stroke: string) {
  switch (type) {
    case 'coat':
    case 'poncho':
      return (
        <g>
          <path
            d="M36 22 L48 16 L60 22 L72 16 L84 22 L95 44 L83 50 L78 38 L81 106 L39 106 L42 38 L37 50 L25 44 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M48 16 L60 40 L72 16" fill="none" stroke={detail} strokeWidth="2" />
          <line x1="60" y1="40" x2="60" y2="105" stroke={detail} strokeWidth="1.6" />
          <line x1="40" y1="62" x2="80" y2="62" stroke={detail} strokeWidth="2.4" />
          <circle cx="53" cy="50" r="2" fill={detail} />
          <circle cx="67" cy="50" r="2" fill={detail} />
          <circle cx="53" cy="72" r="2" fill={detail} />
          <circle cx="67" cy="72" r="2" fill={detail} />
        </g>
      );
    case 'blazer':
    case 'suit':
    case 'jacket':
      return (
        <g>
          <path
            d="M35 24 L48 17 L60 25 L72 17 L85 24 L96 48 L84 54 L78 40 L79 98 L41 98 L42 40 L36 54 L24 48 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M48 17 L56 46 L60 36 L64 46 L72 17" fill="none" stroke={detail} strokeWidth="2" />
          <line x1="60" y1="46" x2="60" y2="97" stroke={detail} strokeWidth="1.5" />
          <rect x="44" y="68" width="11" height="3" rx="1" fill={detail} />
          <rect x="65" y="68" width="11" height="3" rx="1" fill={detail} />
          <circle cx="60" cy="58" r="2.2" fill={detail} />
          <circle cx="60" cy="70" r="2.2" fill={detail} />
        </g>
      );
    case 'sweater':
    case 'sweatshirt':
    case 'hoodie':
      return (
        <g>
          <path
            d="M36 24 L48 18 Q60 26 72 18 L84 24 L97 50 L85 57 L78 42 L79 96 L41 96 L42 42 L35 57 L23 50 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M48 19 Q60 30 72 19" fill="none" stroke={detail} strokeWidth="2.4" />
          <line x1="41" y1="90" x2="79" y2="90" stroke={detail} strokeWidth="2" />
          {type === 'hoodie' && (
            <path d="M46 72 L74 72 L71 86 L49 86 Z" fill="none" stroke={detail} strokeWidth="1.6" />
          )}
        </g>
      );
    case 'cardigan':
    case 'vest':
      return (
        <g>
          <path
            d={
              type === 'vest'
                ? 'M42 20 L50 18 L60 36 L70 18 L78 20 L78 96 L42 96 Z'
                : 'M36 24 L48 18 L60 40 L72 18 L84 24 L96 50 L84 56 L78 42 L79 96 L41 96 L42 42 L36 56 L24 50 Z'
            }
            fill={fill}
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <line x1="60" y1="40" x2="60" y2="95" stroke={detail} strokeWidth="1.8" />
          <circle cx="60" cy="52" r="2" fill={detail} />
          <circle cx="60" cy="65" r="2" fill={detail} />
          <circle cx="60" cy="78" r="2" fill={detail} />
        </g>
      );
    case 'shirt':
    case 'blouse':
    case 'polo':
      return (
        <g>
          <path
            d="M36 24 L49 17 L60 24 L71 17 L84 24 L95 48 L84 54 L78 40 L79 97 L41 97 L42 40 L36 54 L25 48 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M49 17 L56 30 L60 24 L64 30 L71 17" fill="none" stroke={detail} strokeWidth="2" />
          <line x1="60" y1="25" x2="60" y2="96" stroke={detail} strokeWidth="1.5" />
          <rect x="65" y="45" width="9" height="10" rx="1.5" fill="none" stroke={detail} strokeWidth="1.5" />
        </g>
      );
    case 't-shirt':
    case 'top':
    case 'tank-top':
    case 'camisole':
    case 'bodysuit':
      return (
        <g>
          <path
            d={
              type === 'tank-top' || type === 'camisole'
                ? 'M45 20 L51 20 Q60 32 69 20 L75 20 L77 95 L43 95 Z'
                : 'M36 24 L49 19 Q60 27 71 19 L84 24 L94 42 L82 49 L77 39 L78 96 L42 96 L43 39 L38 49 L26 42 Z'
            }
            fill={fill}
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M49 20 Q60 29 71 20" fill="none" stroke={detail} strokeWidth="2" />
        </g>
      );
    case 'pants':
    case 'jeans':
    case 'leggings':
      return (
        <g>
          <path
            d="M40 18 L80 18 L84 104 L65 104 L60 54 L55 104 L36 104 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <line x1="40" y1="26" x2="80" y2="26" stroke={detail} strokeWidth="1.8" />
          <line x1="60" y1="26" x2="60" y2="44" stroke={detail} strokeWidth="1.5" />
          <path d="M44 26 Q46 37 40 40" fill="none" stroke={detail} strokeWidth="1.5" />
          <path d="M76 26 Q74 37 80 40" fill="none" stroke={detail} strokeWidth="1.5" />
        </g>
      );
    case 'shorts':
      return (
        <g>
          <path
            d="M39 24 L81 24 L85 78 L64 78 L60 54 L56 78 L35 78 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <line x1="39" y1="32" x2="81" y2="32" stroke={detail} strokeWidth="1.8" />
        </g>
      );
    case 'skirt':
      return (
        <g>
          <path
            d="M44 22 L76 22 L87 96 L33 96 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <line x1="44" y1="30" x2="76" y2="30" stroke={detail} strokeWidth="1.8" />
          <line x1="54" y1="30" x2="50" y2="95" stroke={detail} strokeWidth="1.2" opacity="0.6" />
          <line x1="66" y1="30" x2="70" y2="95" stroke={detail} strokeWidth="1.2" opacity="0.6" />
        </g>
      );
    case 'dress':
    case 'jumpsuit':
    case 'overalls':
      return (
        <g>
          <path
            d="M47 18 L53 18 Q60 28 67 18 L73 18 L75 44 L86 104 L34 104 L45 44 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <line x1="45" y1="45" x2="75" y2="45" stroke={detail} strokeWidth="1.8" />
        </g>
      );
    case 'boots':
      return (
        <g>
          <path
            d="M42 26 L68 26 L69 68 C78 72 90 77 92 86 L92 94 L38 94 L38 82 L42 26 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <rect x="49" y="38" width="11" height="24" rx="5" fill="none" stroke={detail} strokeWidth="1.8" />
          <line x1="38" y1="88" x2="92" y2="88" stroke={detail} strokeWidth="2.4" />
        </g>
      );
    case 'shoes':
    case 'sneakers':
    case 'sandals':
    case 'heels':
    case 'flats':
      return (
        <g>
          <path
            d="M28 68 L44 50 L54 58 C64 60 76 62 92 70 C95 73 95 82 90 84 L28 84 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <line x1="28" y1="78" x2="92" y2="78" stroke={detail} strokeWidth="2.4" />
          <line x1="56" y1="59" x2="62" y2="66" stroke={detail} strokeWidth="1.6" />
          <line x1="63" y1="61" x2="69" y2="68" stroke={detail} strokeWidth="1.6" />
        </g>
      );
    case 'bag':
      return (
        <g>
          <path
            d="M45 42 C45 24 75 24 75 42"
            fill="none"
            stroke={fill}
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <path
            d="M32 42 L88 42 L84 96 L36 96 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <line x1="34" y1="54" x2="86" y2="54" stroke={detail} strokeWidth="1.6" />
          <rect x="55" y="51" width="10" height="7" rx="1.5" fill={detail} />
        </g>
      );
    case 'hat':
      return (
        <g>
          <path d="M38 66 C38 40 82 40 82 66 Z" fill={fill} stroke={stroke} strokeWidth="2" />
          <ellipse cx="60" cy="68" rx="36" ry="8" fill={fill} stroke={stroke} strokeWidth="2" />
          <path d="M39 62 Q60 68 81 62" fill="none" stroke={detail} strokeWidth="2.2" />
        </g>
      );
    case 'scarf':
      return (
        <g>
          <path
            d="M38 28 C38 20 82 20 82 28 L82 44 C82 52 38 52 38 44 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2"
          />
          <path d="M44 44 L58 44 L55 96 L41 96 Z" fill={fill} stroke={stroke} strokeWidth="2" />
          <path d="M62 44 L76 44 L79 86 L65 86 Z" fill={fill} stroke={stroke} strokeWidth="2" />
        </g>
      );
    default:
      return (
        <g>
          <circle cx="60" cy="60" r="28" fill={fill} stroke={stroke} strokeWidth="2" />
          <circle cx="60" cy="60" r="16" fill="none" stroke={detail} strokeWidth="1.8" />
        </g>
      );
  }
}

export function GarmentIllustration({
  item,
  photoDataUrl,
  size = 'md',
  className = '',
}: GarmentIllustrationProps) {
  const patternId = useId().replace(/:/g, '');
  const fillHex = colorSwatch(item.primaryColor);
  const secondaryHex = colorSwatch(item.colors[1] ?? item.primaryColor);
  const stroke = getStrokeForFill(fillHex);
  const detail = getDetailColor(fillHex);

  const dims =
    size === 'sm' ? 'h-12 w-12' : size === 'lg' ? 'h-48 w-full' : 'h-36 w-full';

  if (photoDataUrl) {
    return (
      <div className={`relative overflow-hidden rounded-lg wb-surface-alt ${dims} ${className}`}>
        <img
          src={photoDataUrl}
          alt={item.name}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  const hasPattern = item.pattern && item.pattern !== 'solid';
  const fillRef = hasPattern ? `url(#pat-${patternId})` : fillHex;
  const stripeTone =
    secondaryHex !== fillHex ? secondaryHex : isLightSwatch(fillHex) ? 'rgba(24,24,27,0.16)' : 'rgba(255,255,255,0.22)';

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden rounded-lg wb-surface-alt ${dims} ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 120 120" className="h-full w-full max-h-[88%] max-w-[88%] drop-shadow-[0_2px_4px_rgba(0,0,0,0.08)]">
        {hasPattern && (
          <defs>
            {item.pattern === 'striped' && (
              <pattern id={`pat-${patternId}`} width="8" height="8" patternUnits="userSpaceOnUse">
                <rect width="8" height="8" fill={fillHex} />
                <rect width="2.5" height="8" fill={stripeTone} opacity="0.65" />
              </pattern>
            )}
            {(item.pattern === 'plaid' || item.pattern === 'checkered') && (
              <pattern id={`pat-${patternId}`} width="12" height="12" patternUnits="userSpaceOnUse">
                <rect width="12" height="12" fill={fillHex} />
                <rect width="4" height="12" fill={stripeTone} opacity="0.35" />
                <rect width="12" height="4" fill={stripeTone} opacity="0.35" />
              </pattern>
            )}
            {item.pattern === 'polka-dot' && (
              <pattern id={`pat-${patternId}`} width="10" height="10" patternUnits="userSpaceOnUse">
                <rect width="10" height="10" fill={fillHex} />
                <circle cx="5" cy="5" r="1.8" fill={stripeTone} opacity="0.6" />
              </pattern>
            )}
            {item.pattern !== 'striped' && item.pattern !== 'plaid' && item.pattern !== 'checkered' && item.pattern !== 'polka-dot' && (
              <pattern id={`pat-${patternId}`} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(25)">
                <rect width="14" height="14" fill={fillHex} />
                <path d="M0 7 L14 7 M7 0 L7 14" stroke={stripeTone} strokeWidth="1.2" opacity="0.4" />
              </pattern>
            )}
          </defs>
        )}
        {renderGarmentShape(item.type, fillRef, detail, stroke)}
      </svg>
    </div>
  );
}
