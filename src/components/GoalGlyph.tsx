import { Star } from 'lucide-react';
import { CANDY_META, type CandyColor, type GoalType } from '../game/types';

interface GoalGlyphProps {
  type: GoalType;
  color?: CandyColor;
  size?: number;
}

export function GoalGlyph({ type, color, size = 20 }: GoalGlyphProps) {
  if (type === 'score') {
    return <Star size={size} className="text-amber-300 fill-amber-300 shrink-0" />;
  }

  if (type === 'ice') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" className="shrink-0" aria-hidden="true">
        <rect
          x="3"
          y="3"
          width="18"
          height="18"
          rx="5"
          fill="rgba(125,211,252,0.52)"
          stroke="#E0F2FE"
          strokeWidth="2"
        />
        <path d="M7 15 L15 7" stroke="rgba(255,255,255,0.85)" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (type === 'frosting') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" className="shrink-0" aria-hidden="true">
        <rect
          x="3"
          y="3"
          width="18"
          height="18"
          rx="4"
          fill="#EFE2CE"
          stroke="#A68A6E"
          strokeWidth="2"
        />
        <rect
          x="7"
          y="7"
          width="10"
          height="10"
          rx="2"
          fill="none"
          stroke="#BFA486"
          strokeWidth="1.5"
        />
      </svg>
    );
  }

  const c = color ?? 0;
  const meta = CANDY_META[c];
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className="shrink-0" aria-hidden="true">
      {c === 0 && (
        <>
          <path
            d="M12 21 C5 16.5, 4 8, 9 8 C10.8 8, 12 8.7, 12 8.7 C12 8.7, 13.2 8, 15 8 C20 8, 19 16.5, 12 21 Z"
            fill={meta.primary}
            stroke={meta.light}
            strokeWidth="1.5"
          />
          <path d="M9 8 L10.5 4.5 L12 6.5 L13.5 4.5 L15 8 Z" fill="#FCD34D" />
        </>
      )}
      {c === 1 && (
        <rect x="4" y="4" width="16" height="16" rx="5" fill={meta.primary} stroke={meta.light} strokeWidth="1.5" />
      )}
      {c === 2 && (
        <path
          d="M12 3 L20 12 L12 21 L4 12 Z"
          fill={meta.primary}
          stroke={meta.light}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      )}
      {c === 3 && (
        <path
          d="M12 3 C16 8, 19 11.5, 19 14.5 A7 7 0 0 1 5 14.5 C5 11.5, 8 8, 12 3 Z"
          fill={meta.primary}
          stroke={meta.light}
          strokeWidth="1.5"
        />
      )}
      {c === 4 && (
        <polygon
          points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5"
          fill={meta.primary}
          stroke={meta.light}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      )}
      {c === 5 && (
        <polygon
          points="12,2.5 14.9,8.3 21.3,9.2 16.6,13.8 17.7,20.2 12,17.2 6.3,20.2 7.4,13.8 2.7,9.2 9.1,8.3"
          fill={meta.primary}
          stroke={meta.light}
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
      )}
      <circle cx="9.5" cy="9.5" r="1.5" fill="rgba(255,255,255,0.65)" />
    </svg>
  );
}
