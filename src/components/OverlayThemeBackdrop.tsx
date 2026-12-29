import type { OverlayThemeId } from '../types/hahastream';

interface OverlayThemeBackdropProps {
  themeId: OverlayThemeId;
  animate: boolean;
}

/**
 * Lightweight, GPU-friendly ambient background artwork per overlay theme.
 * Rendered strictly behind overlay content with pointer-events-none so it stays crisp in OBS.
 */
export function OverlayThemeBackdrop({ themeId, animate }: OverlayThemeBackdropProps) {
  switch (themeId) {
    case 'hutan':
      return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {/* Corner leaf silhouettes */}
          <svg className="absolute -bottom-2 -right-2 w-28 h-24 opacity-25" viewBox="0 0 120 100" fill="none">
            <path d="M120 100C92 92 70 72 58 40C84 44 106 60 120 100Z" fill="#22c55e" />
            <path d="M108 100C78 96 52 80 34 52C62 52 88 68 108 100Z" fill="#15803d" />
            <path d="M120 74C102 64 90 48 86 24C104 34 116 50 120 74Z" fill="#4ade80" />
          </svg>
          <svg className="absolute -top-2 -left-2 w-20 h-20 opacity-20 rotate-180" viewBox="0 0 120 100" fill="none">
            <path d="M120 100C92 92 70 72 58 40C84 44 106 60 120 100Z" fill="#4ade80" />
          </svg>
          {/* Floating fireflies */}
          {[
            { left: '14%', top: '28%', delay: '0s', dur: '4.2s' },
            { left: '38%', top: '72%', delay: '1.1s', dur: '5.1s' },
            { left: '66%', top: '22%', delay: '0.6s', dur: '4.6s' },
            { left: '84%', top: '64%', delay: '1.8s', dur: '4.9s' },
            { left: '52%', top: '48%', delay: '2.4s', dur: '5.5s' },
          ].map((f, i) => (
            <span
              key={i}
              className={`absolute w-1.5 h-1.5 rounded-full bg-[#fde047] ${animate ? 'theme-firefly' : ''}`}
              style={{
                left: f.left,
                top: f.top,
                opacity: 0.7,
                boxShadow: '0 0 6px #fde047',
                animationDelay: f.delay,
                animationDuration: f.dur,
              }}
            />
          ))}
        </div>
      );

    case 'lautan':
      return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <svg
            className={`absolute bottom-0 left-0 w-[200%] h-16 opacity-30 ${animate ? 'theme-wave-slow' : ''}`}
            viewBox="0 0 1200 100"
            preserveAspectRatio="none"
          >
            <path
              d="M0 45 C150 15, 300 75, 450 45 C600 15, 750 75, 900 45 C1050 15, 1150 65, 1200 45 L1200 100 L0 100 Z"
              fill="#38bdf8"
            />
          </svg>
          <svg
            className={`absolute bottom-0 left-0 w-[200%] h-12 opacity-22 ${animate ? 'theme-wave-fast' : ''}`}
            viewBox="0 0 1200 100"
            preserveAspectRatio="none"
          >
            <path
              d="M0 55 C200 85, 400 25, 600 55 C800 85, 1000 25, 1200 55 L1200 100 L0 100 Z"
              fill="#bae6fd"
            />
          </svg>
        </div>
      );

    case 'gunung-senja':
      return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {/* Warm sunset sun */}
          <div
            className="absolute right-10 top-3 w-16 h-16 rounded-full opacity-45"
            style={{ background: 'radial-gradient(circle, #fef08a 0%, #fb923c 65%, transparent 72%)' }}
          />
          {/* Layered mountain silhouettes */}
          <svg className="absolute bottom-0 left-0 w-full h-20 opacity-50" viewBox="0 0 440 90" preserveAspectRatio="none">
            <path d="M0 90 L0 58 L70 28 L145 62 L225 22 L315 58 L385 30 L440 54 L440 90 Z" fill="#3b1236" />
            <path d="M0 90 L0 68 L55 46 L120 72 L195 38 L275 72 L350 44 L440 70 L440 90 Z" fill="#1e0b24" />
          </svg>
        </div>
      );

    case 'hujan':
      return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {[8, 19, 31, 44, 56, 68, 79, 91].map((left, i) => (
            <span
              key={i}
              className={`absolute -top-6 w-[1.5px] h-7 rounded-full bg-gradient-to-b from-transparent via-[#bae6fd]/55 to-[#e0f2fe]/80 ${animate ? 'theme-raindrop' : ''}`}
              style={{
                left: `${left}%`,
                animationDelay: `${(i * 0.27).toFixed(2)}s`,
                animationDuration: `${(1.1 + (i % 3) * 0.28).toFixed(2)}s`,
                transform: 'rotate(12deg)',
              }}
            />
          ))}
        </div>
      );

    case 'sakura':
      return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {/* Soft blossom corner */}
          <svg className="absolute -top-3 -right-3 w-24 h-24 opacity-35" viewBox="0 0 100 100" fill="none">
            <circle cx="78" cy="24" r="14" fill="#f472b6" />
            <circle cx="62" cy="14" r="10" fill="#fb7185" />
            <circle cx="88" cy="40" r="9" fill="#f9a8d4" />
          </svg>
          {/* Falling sakura petals */}
          {[
            { left: '12%', delay: '0s', dur: '5.8s' },
            { left: '34%', delay: '1.6s', dur: '6.4s' },
            { left: '58%', delay: '0.8s', dur: '5.2s' },
            { left: '78%', delay: '2.3s', dur: '6.0s' },
            { left: '90%', delay: '3.4s', dur: '5.6s' },
          ].map((p, i) => (
            <span
              key={i}
              className={`absolute -top-3 w-2.5 h-1.5 rounded-full bg-[#f472b6]/75 ${animate ? 'theme-petal' : ''}`}
              style={{
                left: p.left,
                borderRadius: '80% 0 80% 0',
                animationDelay: p.delay,
                animationDuration: p.dur,
              }}
            />
          ))}
        </div>
      );

    case 'kota-malam':
      return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {/* Subtle neon horizon wash */}
          <div
            className="absolute inset-x-0 bottom-0 h-16 opacity-35"
            style={{ background: 'linear-gradient(0deg, rgba(232, 121, 249, 0.35) 0%, transparent 100%)' }}
          />
          {/* Minimal city skyline */}
          <svg className="absolute bottom-0 right-0 w-64 h-16 opacity-55" viewBox="0 0 260 64" fill="none">
            <rect x="8" y="28" width="22" height="36" fill="#0d061c" />
            <rect x="34" y="14" width="28" height="50" fill="#120729" />
            <rect x="68" y="34" width="20" height="30" fill="#0d061c" />
            <rect x="94" y="8" width="32" height="56" fill="#160931" />
            <rect x="132" y="24" width="24" height="40" fill="#0d061c" />
            <rect x="162" y="18" width="30" height="46" fill="#13082b" />
            <rect x="198" y="30" width="22" height="34" fill="#0d061c" />
            <rect x="224" y="12" width="28" height="52" fill="#160931" />
            {/* Tiny city window lights */}
            <rect x="42" y="22" width="3" height="3" fill="#e879f9" opacity="0.85" />
            <rect x="50" y="32" width="3" height="3" fill="#38bdf8" opacity="0.8" />
            <rect x="102" y="18" width="3" height="3" fill="#f0abfc" opacity="0.85" />
            <rect x="112" y="28" width="3" height="3" fill="#38bdf8" opacity="0.75" />
            <rect x="172" y="26" width="3" height="3" fill="#e879f9" opacity="0.8" />
            <rect x="234" y="22" width="3" height="3" fill="#fde047" opacity="0.75" />
          </svg>
        </div>
      );

    case 'samurai':
      return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {/* Giant crimson moon */}
          <div
            className="absolute -right-6 -top-8 w-36 h-36 rounded-full opacity-55"
            style={{ background: 'radial-gradient(circle, #ef4444 0%, #991b1b 70%, transparent 72%)' }}
          />
          {/* Subtle brush slash accent */}
          <div
            className="absolute bottom-3 left-0 right-0 h-[1px] opacity-35"
            style={{ background: 'linear-gradient(90deg, transparent 0%, #ef4444 50%, transparent 100%)' }}
          />
        </div>
      );

    case 'naga-api':
      return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute inset-x-0 bottom-0 h-16 opacity-40"
            style={{ background: 'linear-gradient(0deg, rgba(249, 115, 22, 0.45) 0%, transparent 100%)' }}
          />
          {[12, 28, 46, 63, 78, 90].map((left, i) => (
            <span
              key={i}
              className={`absolute bottom-1 w-1.5 h-1.5 rounded-full bg-[#fb923c] ${animate ? 'theme-ember' : ''}`}
              style={{
                left: `${left}%`,
                boxShadow: '0 0 6px #f97316',
                animationDelay: `${(i * 0.42).toFixed(2)}s`,
                animationDuration: `${(2.6 + (i % 3) * 0.65).toFixed(2)}s`,
              }}
            />
          ))}
        </div>
      );

    case 'es-abadi':
      return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <svg className="absolute -right-3 -bottom-2 w-28 h-28 opacity-28" viewBox="0 0 120 120" fill="none">
            <polygon points="75,18 98,58 75,112 52,58" fill="#bae6fd" />
            <polygon points="40,48 56,74 40,112 24,74" fill="#38bdf8" />
            <polygon points="98,44 114,72 98,112 82,72" fill="#e0f2fe" />
          </svg>
          <div
            className="absolute inset-0 opacity-20"
            style={{ background: 'linear-gradient(125deg, rgba(186, 230, 253, 0.35) 0%, transparent 45%, rgba(56, 189, 248, 0.25) 100%)' }}
          />
        </div>
      );

    case 'galaksi':
      return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute -top-10 right-8 w-44 h-28 rounded-full opacity-30 blur-xl"
            style={{ background: 'radial-gradient(ellipse, #a78bfa 0%, transparent 70%)' }}
          />
          {[
            { left: '10%', top: '20%', s: 2, d: '0s' },
            { left: '24%', top: '76%', s: 1.5, d: '0.8s' },
            { left: '42%', top: '18%', s: 2, d: '1.5s' },
            { left: '58%', top: '66%', s: 1.5, d: '0.4s' },
            { left: '72%', top: '26%', s: 2.5, d: '2.1s' },
            { left: '88%', top: '72%', s: 2, d: '1.2s' },
            { left: '92%', top: '18%', s: 1.5, d: '0.6s' },
            { left: '32%', top: '44%', s: 1.5, d: '1.9s' },
          ].map((st, i) => (
            <span
              key={i}
              className={`absolute rounded-full bg-white ${animate ? 'theme-twinkle' : ''}`}
              style={{
                left: st.left,
                top: st.top,
                width: st.s,
                height: st.s,
                animationDelay: st.d,
              }}
            />
          ))}
        </div>
      );

    case 'cyber':
      return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute inset-0 opacity-22"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(34, 197, 94, 0.25) 1px, transparent 1px), linear-gradient(to bottom, rgba(34, 197, 94, 0.25) 1px, transparent 1px)',
              backgroundSize: '22px 22px',
            }}
          />
          {/* Corner brackets */}
          <span className="absolute top-1.5 left-1.5 w-3 h-3 border-t-2 border-l-2 border-[#22c55e]/80" />
          <span className="absolute top-1.5 right-1.5 w-3 h-3 border-t-2 border-r-2 border-[#22c55e]/80" />
          <span className="absolute bottom-1.5 left-1.5 w-3 h-3 border-b-2 border-l-2 border-[#22c55e]/80" />
          <span className="absolute bottom-1.5 right-1.5 w-3 h-3 border-b-2 border-r-2 border-[#22c55e]/80" />
        </div>
      );

    case 'ramadan':
      return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {/* Hanging golden lantern */}
          <svg className={`absolute top-0 right-5 w-10 h-16 opacity-65 ${animate ? 'theme-sway' : ''}`} viewBox="0 0 40 64" fill="none">
            <line x1="20" y1="0" x2="20" y2="18" stroke="#facc15" strokeWidth="1.5" />
            <polygon points="14,18 26,18 30,30 20,44 10,30" fill="rgba(250,204,21,0.22)" stroke="#facc15" strokeWidth="1.5" />
            <circle cx="20" cy="30" r="3" fill="#fef08a" />
          </svg>
          {/* Crescent moon */}
          <svg className="absolute top-2.5 right-14 w-6 h-6 opacity-45" viewBox="0 0 24 24" fill="none">
            <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" fill="#fde047" />
          </svg>
        </div>
      );

    case 'agustus-17':
      return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {/* Subtle top/bottom red-white ribbon accents */}
          <div className="absolute inset-x-0 top-0 h-1 bg-[#ef4444]" />
          <div className="absolute inset-x-0 bottom-0 h-1 bg-[#f8fafc]" />
        </div>
      );

    default:
      return null;
  }
}
