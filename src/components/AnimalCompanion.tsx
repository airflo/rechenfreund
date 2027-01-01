import { CompanionId } from '../storage/schema';

export type CompanionMood = 'idle' | 'thinking' | 'happy' | 'encourage' | 'celebrate';

interface AnimalCompanionProps {
  companion: CompanionId;
  mood?: CompanionMood;
  size?: number;
}

export function AnimalCompanion({ companion, mood = 'idle', size = 64 }: AnimalCompanionProps) {
  const isHappy = mood === 'happy' || mood === 'celebrate';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      className={`companion-svg companion-svg--${mood}`}
      aria-hidden="true"
    >
      {/* Gentle sparkles when celebrating */}
      {isHappy && (
        <g fill="#E5A93B">
          <path d="M16 24 L19 16 L22 24 L30 27 L22 30 L19 38 L16 30 L8 27 Z" opacity="0.9" />
          <path d="M98 18 L100 12 L102 18 L108 20 L102 22 L100 28 L98 22 L92 20 Z" opacity="0.85" />
        </g>
      )}

      {companion === 'fox' && (
        <g>
          <path d="M24 54 L32 20 L54 40 Z" fill="#E07A47" />
          <path d="M31 47 L35 28 L48 40 Z" fill="#FFF7EE" />
          <path d="M96 54 L88 20 L66 40 Z" fill="#E07A47" />
          <path d="M89 47 L85 28 L72 40 Z" fill="#FFF7EE" />
          <ellipse cx="60" cy="68" rx="38" ry="33" fill="#E07A47" />
          <path d="M22 68 Q38 58 60 76 Q82 58 98 68 Q94 98 60 101 Q26 98 22 68 Z" fill="#FFF7EE" />
          <ellipse cx="36" cy="76" rx="6" ry="3.5" fill="#F4A58A" opacity="0.7" />
          <ellipse cx="84" cy="76" rx="6" ry="3.5" fill="#F4A58A" opacity="0.7" />
          {renderEyes(isHappy, 46, 74, 65)}
          <ellipse cx="60" cy="76" rx="5" ry="3.5" fill="#2F3B36" />
          <path
            d={isHappy ? 'M51 83 Q60 93 69 83' : 'M53 84 Q60 89 67 84'}
            fill="none"
            stroke="#2F3B36"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </g>
      )}

      {companion === 'owl' && (
        <g>
          <path d="M28 38 L24 22 L42 30 Z" fill="#8C6D58" />
          <path d="M92 38 L96 22 L78 30 Z" fill="#8C6D58" />
          <ellipse cx="60" cy="68" rx="38" ry="37" fill="#9E7E67" />
          <ellipse cx="60" cy="82" rx="24" ry="20" fill="#F4EBDD" />
          <circle cx="45" cy="59" r="14" fill="#FFFDF9" />
          <circle cx="75" cy="59" r="14" fill="#FFFDF9" />
          {renderEyes(isHappy, 45, 75, 59)}
          <path d="M55 68 L65 68 L60 77 Z" fill="#E5A93B" />
          <ellipse cx="33" cy="73" rx="5" ry="3" fill="#F2AE98" opacity="0.65" />
          <ellipse cx="87" cy="73" rx="5" ry="3" fill="#F2AE98" opacity="0.65" />
        </g>
      )}

      {companion === 'hedgehog' && (
        <g>
          <circle cx="60" cy="62" r="41" fill="#8C6E58" />
          <circle cx="30" cy="40" r="10" fill="#8C6E58" />
          <circle cx="90" cy="40" r="10" fill="#8C6E58" />
          <circle cx="46" cy="26" r="10" fill="#8C6E58" />
          <circle cx="74" cy="26" r="10" fill="#8C6E58" />
          <circle cx="34" cy="55" r="8" fill="#E8CBB0" />
          <circle cx="86" cy="55" r="8" fill="#E8CBB0" />
          <ellipse cx="60" cy="71" rx="32" ry="28" fill="#F6E3CF" />
          {renderEyes(isHappy, 47, 73, 66)}
          <ellipse cx="60" cy="76" rx="5.5" ry="4" fill="#3B312B" />
          <path
            d={isHappy ? 'M52 84 Q60 92 68 84' : 'M54 85 Q60 89 66 85'}
            fill="none"
            stroke="#3B312B"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <ellipse cx="38" cy="76" rx="5.5" ry="3.2" fill="#F2A490" opacity="0.7" />
          <ellipse cx="82" cy="76" rx="5.5" ry="3.2" fill="#F2A490" opacity="0.7" />
        </g>
      )}

      {companion === 'panda' && (
        <g>
          <circle cx="32" cy="36" r="14" fill="#3A4240" />
          <circle cx="88" cy="36" r="14" fill="#3A4240" />
          <ellipse cx="60" cy="68" rx="38" ry="34" fill="#FFFFFF" stroke="#E5DFD5" strokeWidth="2.5" />
          <ellipse cx="45" cy="65" rx="11" ry="13" transform="rotate(-14 45 65)" fill="#3A4240" />
          <ellipse cx="75" cy="65" rx="11" ry="13" transform="rotate(14 75 65)" fill="#3A4240" />
          {isHappy ? (
            <g fill="none" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round">
              <path d="M40 65 Q45 59 50 65" />
              <path d="M70 65 Q75 59 80 65" />
            </g>
          ) : (
            <g>
              <circle cx="46" cy="64" r="3.8" fill="#FFFFFF" />
              <circle cx="74" cy="64" r="3.8" fill="#FFFFFF" />
              <circle cx="46.5" cy="64" r="1.8" fill="#2F3B36" />
              <circle cx="73.5" cy="64" r="1.8" fill="#2F3B36" />
            </g>
          )}
          <ellipse cx="60" cy="77" rx="5" ry="3.5" fill="#3A4240" />
          <path
            d={isHappy ? 'M52 84 Q60 93 68 84' : 'M54 85 Q60 89 66 85'}
            fill="none"
            stroke="#3A4240"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <ellipse cx="34" cy="79" rx="5.5" ry="3.2" fill="#F4A5A5" opacity="0.65" />
          <ellipse cx="86" cy="79" rx="5.5" ry="3.2" fill="#F4A5A5" opacity="0.65" />
        </g>
      )}

      {companion === 'otter' && (
        <g>
          <circle cx="30" cy="48" r="10" fill="#8E6C54" />
          <circle cx="90" cy="48" r="10" fill="#8E6C54" />
          <ellipse cx="60" cy="68" rx="38" ry="33" fill="#A07B60" />
          <ellipse cx="60" cy="76" rx="28" ry="22" fill="#F3E5D4" />
          {renderEyes(isHappy, 46, 74, 62)}
          <ellipse cx="60" cy="73" rx="6" ry="4.2" fill="#3A312C" />
          <path
            d={isHappy ? 'M51 82 Q60 91 69 82' : 'M53 82 Q60 87 67 82'}
            fill="none"
            stroke="#3A312C"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <line x1="25" y1="74" x2="39" y2="76" stroke="#7A5D47" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="25" y1="81" x2="39" y2="80" stroke="#7A5D47" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="95" y1="74" x2="81" y2="76" stroke="#7A5D47" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="95" y1="81" x2="81" y2="80" stroke="#7A5D47" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

function renderEyes(happy: boolean, lx: number, rx: number, y: number) {
  if (happy) {
    return (
      <g fill="none" stroke="#2F3B36" strokeWidth="3.6" strokeLinecap="round">
        <path d={`M${lx - 5} ${y + 2} Q${lx} ${y - 6} ${lx + 5} ${y + 2}`} />
        <path d={`M${rx - 5} ${y + 2} Q${rx} ${y - 6} ${rx + 5} ${y + 2}`} />
      </g>
    );
  }
  return (
    <g>
      <circle cx={lx} cy={y} r="4.8" fill="#2F3B36" />
      <circle cx={lx - 1.5} cy={y - 1.6} r="1.6" fill="#FFFFFF" />
      <circle cx={rx} cy={y} r="4.8" fill="#2F3B36" />
      <circle cx={rx - 1.5} cy={y - 1.6} r="1.6" fill="#FFFFFF" />
    </g>
  );
}
