import type { CSSProperties } from 'react'

export function LoadingEqualizer({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <span
      className={`music-equalizer ${className}`}
      style={{ '--music-equalizer-size': `${size}px` } as CSSProperties}
      aria-hidden="true"
    >
      <i />
      <i />
      <i />
      <i />
      <i />
    </span>
  )
}
