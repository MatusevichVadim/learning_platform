import { useId } from 'react'
import type { AchievementTier } from '../api'

/** Inline-SVG глифы 24×24: общий набор для каталога и конструктора. */
export const ACHIEVEMENT_GLYPHS: Record<string, string> = {
  flame:
    '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  target:
    '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  mountain: '<path d="m8 3 4 8 5-5 5 15H2L8 3z"/>',
  calendar:
    '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  book:
    '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  globe:
    '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  crown: '<path d="m2 18 2-11 5 5 3-7 3 7 5-5 2 11z"/><path d="M4 21h16"/>',
  code: '<path d="m16 18 6-6-6-6"/><path d="m8 6-6 6 6 6"/><path d="m14.5 4-5 16"/>',
  medal:
    '<circle cx="12" cy="15" r="6"/><path d="M8.2 2h7.6l-2 7h-3.6z"/><path d="m12 12.5.9 1.8 2 .3-1.4 1.4.3 2-1.8-1-1.8 1 .3-2-1.4-1.4 2-.3z"/>',
  star: '<polygon points="12 2 15 9 22 9.3 16.5 13.9 18.4 21 12 17 5.6 21 7.5 13.9 2 9.3 9 9"/>',
}

export const ACHIEVEMENT_TIER_LABELS: Record<AchievementTier, string> = {
  common: 'обычное',
  rare: 'редкое',
  epic: 'эпическое',
  legend: 'особое',
}

function starPoints(
  cx: number,
  cy: number,
  n: number,
  rOuter: number,
  rInner: number,
  rotDeg = 0,
): string {
  const pts: string[] = []
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 === 0 ? rOuter : rInner
    const a = ((rotDeg + (i * 180) / n - 90) * Math.PI) / 180
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`)
  }
  return pts.join(' ')
}

function frame(tier: AchievementTier, gradientId: string) {
  const fill = `url(#${gradientId})`
  if (tier === 'rare') {
    return (
      <>
        <circle cx="32" cy="32" r="28.5" fill={fill} stroke="currentColor" strokeWidth="2.4" />
        <circle
          cx="32"
          cy="32"
          r="23.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeDasharray="1.5 3.6"
          strokeLinecap="round"
          opacity=".85"
        />
        <path d="M32 0.5l2.6 4.6L32 9.7l-2.6-4.6z" fill="currentColor" />
        <path d="M32 54.3l2.6 4.6-2.6 4.6-2.6-4.6z" fill="currentColor" opacity=".7" />
      </>
    )
  }
  if (tier === 'epic') {
    return (
      <>
        <polygon
          points="58.79,43.10 43.10,58.79 20.90,58.79 5.21,43.10 5.21,20.90 20.90,5.21 43.10,5.21 58.79,20.90"
          fill={fill}
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <polygon
          points="53.25,40.80 40.80,53.25 23.20,53.25 10.75,40.80 10.75,23.20 23.20,10.75 40.80,10.75 53.25,23.20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.3"
          opacity=".55"
          strokeLinejoin="round"
        />
        <path d="M32 0.8l3 4.6-3 4.6-3-4.6z" fill="currentColor" />
      </>
    )
  }
  if (tier === 'legend') {
    return (
      <>
        <path d="M22 53l-5 10 7.5-2 4.5 4 4-11z" fill="currentColor" opacity=".85" />
        <path d="M42 53l5 10-7.5-2-4.5 4-4-11z" fill="currentColor" opacity=".85" />
        <polygon points={starPoints(32, 31, 12, 31, 25, 0)} fill="currentColor" opacity=".92" />
        <circle cx="32" cy="31" r="23.5" fill={fill} stroke="currentColor" strokeWidth="2" />
        <circle cx="32" cy="31" r="19" fill="none" stroke="currentColor" strokeWidth="1.2" opacity=".55" />
      </>
    )
  }
  return (
    <>
      <circle cx="32" cy="32" r="28.5" fill={fill} stroke="currentColor" strokeWidth="2" />
      <circle
        cx="32"
        cy="32"
        r="24"
        fill="none"
        stroke="currentColor"
        strokeOpacity=".32"
        strokeWidth="1"
      />
    </>
  )
}

type Props = {
  tier?: AchievementTier
  icon?: string
  locked?: boolean
  secret?: boolean
  size?: 'xs' | 'sm' | 'lg' | ''
}

/** Значок достижения: SVG-глиф в кодовой рамке, цвет и форма — по тиру. */
export function AchievementBadge({
  tier = 'common',
  icon = 'star',
  locked = false,
  secret = false,
  size = '',
}: Props) {
  const rawId = useId()
  const gradientId = `achBg${rawId.replace(/[^a-zA-Z0-9]/g, '')}`
  const glyph = ACHIEVEMENT_GLYPHS[icon] || ACHIEVEMENT_GLYPHS.star
  const mark = secret ? (locked ? '🔒' : '?') : ''

  return (
    <div
      className={`ach-badge ach-tier-${tier}${size ? ` ${size}` : ''}${locked ? ' locked' : ''}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64">
        <defs>
          <radialGradient id={gradientId} cx="38%" cy="30%" r="80%">
            <stop offset="0%" stopColor="#263352" />
            <stop offset="55%" stopColor="#18213a" />
            <stop offset="100%" stopColor="#0f1628" />
          </radialGradient>
        </defs>
        {frame(tier, gradientId)}
      </svg>
      {secret ? (
        <div className="ach-badge__mark">{mark}</div>
      ) : (
        <div className="ach-badge__glyph">
          <svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: glyph }} />
        </div>
      )}
    </div>
  )
}
