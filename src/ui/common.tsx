import type { ReactNode } from 'react';
import { audio } from '../game/engine/AudioEngine';

export function clickSound() {
  void audio.unlock();
  audio.uiClick();
}

export function hoverSound() {
  void audio.unlock();
  audio.uiHover();
}

export function BrandMark({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className="brand-mark" aria-hidden="true">
      <defs>
        <radialGradient id="bm-core" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.4" stopColor="#7ff8ee" />
          <stop offset="1" stopColor="#06131d" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="27" fill="none" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1" strokeDasharray="3 5" />
      <circle cx="32" cy="32" r="20" fill="none" stroke="currentColor" strokeOpacity="0.7" strokeWidth="1.2" />
      <path d="M32 5v8M32 51v8M5 32h8M51 32h8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M32 13l19 19-19 19-19-19z" fill="none" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1" />
      <circle cx="32" cy="32" r="8" fill="url(#bm-core)" />
      <circle cx="32" cy="32" r="11.5" fill="none" stroke="currentColor" strokeOpacity="0.5" strokeWidth="0.8" />
    </svg>
  );
}

export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.6,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  switch (name) {
    case 'play':
      return (
        <svg {...common}>
          <path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none" transform="rotate(180 12 12)" />
        </svg>
      );
    case 'continue':
      return (
        <svg {...common}>
          <path d="M4 12a8 8 0 1 0 2.6-5.9" />
          <path d="M4 4v4.5h4.5" />
          <path d="M12 8v4.5l3 1.7" />
        </svg>
      );
    case 'world':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M3.5 12h17M12 3.5c2.8 2.4 4 5.3 4 8.5s-1.2 6.1-4 8.5c-2.8-2.4-4-5.3-4-8.5s1.2-6.1 4-8.5z" />
        </svg>
      );
    case 'upgrade':
      return (
        <svg {...common}>
          <path d="M12 3l7.5 4.3v8.6L12 20.2l-7.5-4.3V7.3z" />
          <path d="M12 12l7.5-4.3M12 12L4.5 7.7M12 12v8.2" />
          <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'trophy':
      return (
        <svg {...common}>
          <path d="M7 4h10v4a5 5 0 0 1-10 0z" />
          <path d="M7 5H4v1.5A3.5 3.5 0 0 0 7.5 10M17 5h3v1.5A3.5 3.5 0 0 1 16.5 10" />
          <path d="M12 13v4M8.5 20h7M10 17h4" />
        </svg>
      );
    case 'settings':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3" />
          <path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7" />
        </svg>
      );
    case 'book':
      return (
        <svg {...common}>
          <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v17H6.5A2.5 2.5 0 0 0 4 22z" transform="translate(0 -1)" />
          <path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H12v17h5.5A2.5 2.5 0 0 1 20 22z" transform="translate(0 -1)" />
          <path d="M7 7.5h2.5M7 10.5h2.5M14.5 7.5H17M14.5 10.5H17" />
        </svg>
      );
    case 'back':
      return (
        <svg {...common}>
          <path d="M14.5 5l-7 7 7 7" transform="rotate(180 12 12)" />
          <path d="M5 12h14" />
        </svg>
      );
    case 'lock':
      return (
        <svg {...common}>
          <rect x="5" y="10.5" width="14" height="10" rx="2" />
          <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5M12 14.5v2.5" />
        </svg>
      );
    case 'energy':
      return (
        <svg {...common}>
          <path d="M12 2.5l6.5 9.5-6.5 9.5L5.5 12z" />
          <path d="M5.5 12h13" />
        </svg>
      );
    case 'beacon':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="2.4" />
          <circle cx="12" cy="12" r="6" opacity="0.65" />
          <circle cx="12" cy="12" r="9.5" opacity="0.35" strokeDasharray="2 3" />
        </svg>
      );
    case 'gate':
      return (
        <svg {...common}>
          <path d="M5 20V9a7 7 0 0 1 14 0v11" />
          <path d="M9 20v-8a3 3 0 0 1 6 0v8" opacity="0.7" />
        </svg>
      );
    case 'clock':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 7.5V12l3 2" />
        </svg>
      );
    case 'shield':
      return (
        <svg {...common}>
          <path d="M12 3l7 2.8v5.7c0 4.2-2.8 7.5-7 9.5-4.2-2-7-5.3-7-9.5V5.8z" />
          <path d="M9 12l2.2 2.2L15.2 10" opacity="0.8" />
        </svg>
      );
    case 'close':
      return (
        <svg {...common}>
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      );
    case 'reset':
      return (
        <svg {...common}>
          <path d="M4 12a8 8 0 1 0 2.4-5.6" />
          <path d="M4 4.5V9h4.5" />
        </svg>
      );
    case 'sound':
      return (
        <svg {...common}>
          <path d="M4 9.5v5h3.2L12 18.5v-13L7.2 9.5z" />
          <path d="M15.5 9a4.3 4.3 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />
        </svg>
      );
    case 'spark':
      return (
        <svg {...common}>
          <path d="M12 2.5l1.8 6.2 6.2 1.8-6.2 1.8L12 18.5l-1.8-6.2L4 10.5l6.2-1.8z" />
          <path d="M18.5 16.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" opacity="0.7" />
        </svg>
      );
    default:
      return null;
  }
}

export function ScreenShell({
  kicker,
  title,
  subtitle,
  onBack,
  children,
  wide = false,
  accent = 'cyan',
  actions,
}: {
  kicker: string;
  title: string;
  subtitle?: string;
  onBack?: () => void;
  children: ReactNode;
  wide?: boolean;
  accent?: 'cyan' | 'gold' | 'violet';
  actions?: ReactNode;
}) {
  return (
    <div className={`screen-overlay accent-${accent}`}>
      <div className={`screen-panel ${wide ? 'wide' : ''}`}>
        <div className="screen-head">
          <div className="screen-head-text">
            <div className="kicker">
              <span className="kicker-line" />
              {kicker}
            </div>
            <h2 className="screen-title">{title}</h2>
            {subtitle && <p className="screen-sub">{subtitle}</p>}
          </div>
          <div className="screen-head-actions">
            {actions}
            {onBack && (
              <button className="btn-icon" onClick={() => { clickSound(); onBack(); }} aria-label="بازگشت">
                <Icon name="back" size={22} />
              </button>
            )}
          </div>
        </div>
        <div className="screen-body">{children}</div>
      </div>
    </div>
  );
}

export function Pips({ total, filled, tone = 'cyan' }: { total: number; filled: number; tone?: string }) {
  return (
    <span className={`pips pips-${tone}`}>
      {Array.from({ length: total }).map((_, i) => (
        <i key={i} className={i < filled ? 'on' : ''} />
      ))}
    </span>
  );
}
