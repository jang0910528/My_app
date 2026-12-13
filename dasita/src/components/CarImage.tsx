import type { BodyType } from '../lib/types'

// 체험용 차량 그림. 실제 운영에서는 공급업체가 준 실제 차량 사진(사용 권한 확인분)을 씁니다.
const SHAPES: Record<BodyType, { roof: string; body: string }> = {
  경차: { roof: 'M70 72 L92 40 Q100 34 112 34 L196 34 Q210 34 216 44 L232 72 Z', body: 'M40 72 Q38 60 52 58 L240 58 Q262 58 266 76 L268 104 Q268 112 258 112 L46 112 Q38 112 38 104 Z' },
  세단: { roof: 'M84 70 L116 42 Q124 36 136 36 L206 36 Q220 36 230 44 L262 70 Z', body: 'M30 76 Q30 66 46 64 L92 62 L262 62 Q300 64 312 80 L314 102 Q314 112 302 112 L40 112 Q30 112 30 102 Z' },
  SUV: { roof: 'M64 68 L92 34 Q100 28 112 28 L238 28 Q252 28 260 38 L284 68 Z', body: 'M30 70 Q30 60 44 58 L290 58 Q310 60 314 78 L316 104 Q316 114 304 114 L40 114 Q30 114 30 104 Z' },
  RV: { roof: 'M54 68 L80 30 Q88 24 100 24 L262 24 Q280 24 288 36 L304 68 Z', body: 'M26 70 Q26 60 40 58 L300 58 Q316 60 318 78 L320 104 Q320 114 308 114 L36 114 Q26 114 26 104 Z' },
  수입: { roof: 'M88 70 L122 42 Q130 36 142 36 L210 36 Q226 36 236 46 L266 70 Z', body: 'M28 78 Q28 66 46 64 L96 62 L262 62 Q302 64 314 82 L316 102 Q316 112 304 112 L38 112 Q28 112 28 102 Z' },
}

const VIEWS = ['외관 측면', '외관 후측면', '실내', '계기판', '트렁크', '타이어']

export function CarImage({ body, color, view = 0, className = '', label = true, bare = false }: { body: BodyType; color: string; view?: number; className?: string; label?: boolean; bare?: boolean }) {
  const v = view % VIEWS.length
  const light = /^#(f|e|d|c)/i.test(color)
  const s = SHAPES[body]
  return (
    <div className={`relative overflow-hidden ${bare ? '' : 'bg-gradient-to-b from-slate-100 to-slate-200'} ${className}`}>
      <svg viewBox="0 0 340 150" className="h-full w-full" role="img" aria-label={`${body} ${VIEWS[v]}`}>
        {!bare && <rect x="0" y="118" width="340" height="32" fill="#cbd5e1" opacity="0.6" />}
        {v <= 1 && (
          <g transform={v === 1 ? 'translate(340 0) scale(-1 1)' : undefined}>
            <ellipse cx="172" cy="118" rx="150" ry="6" fill="#0f172a" opacity="0.12" />
            <path d={s.roof} fill={color} stroke={light ? '#94a3b8' : 'none'} />
            <path d={s.roof} fill="#bfdbfe" opacity="0.55" transform="translate(6 6) scale(0.96)" />
            <path d={s.body} fill={color} stroke={light ? '#94a3b8' : 'none'} />
            <rect x="40" y="84" width="270" height="3" fill="#0f172a" opacity="0.12" />
            <circle cx="88" cy="112" r="20" fill="#1f2937" /><circle cx="88" cy="112" r="9" fill="#9ca3af" />
            <circle cx="258" cy="112" r="20" fill="#1f2937" /><circle cx="258" cy="112" r="9" fill="#9ca3af" />
            <rect x="300" y="72" width="12" height="6" rx="2" fill="#fde68a" />
            <rect x="32" y="74" width="8" height="6" rx="2" fill="#f87171" />
          </g>
        )}
        {v === 2 && (
          <g>
            <rect x="20" y="20" width="300" height="80" rx="18" fill="#334155" />
            <circle cx="110" cy="92" r="34" fill="none" stroke="#0f172a" strokeWidth="10" />
            <rect x="170" y="40" width="110" height="44" rx="6" fill="#0ea5e9" opacity="0.7" />
            <rect x="20" y="104" width="300" height="20" rx="6" fill={color} opacity="0.85" />
          </g>
        )}
        {v === 3 && (
          <g>
            <rect x="40" y="24" width="260" height="96" rx="20" fill="#0f172a" />
            <circle cx="120" cy="72" r="34" fill="none" stroke="#38bdf8" strokeWidth="5" />
            <circle cx="220" cy="72" r="34" fill="none" stroke="#38bdf8" strokeWidth="5" />
            <line x1="120" y1="72" x2="140" y2="50" stroke="#f97316" strokeWidth="4" />
            <line x1="220" y1="72" x2="236" y2="56" stroke="#f97316" strokeWidth="4" />
          </g>
        )}
        {v === 4 && (
          <g>
            <rect x="50" y="30" width="240" height="90" rx="10" fill="#1f2937" />
            <rect x="62" y="42" width="216" height="66" rx="6" fill="#374151" />
            <rect x="50" y="18" width="240" height="16" rx="6" fill={color} />
          </g>
        )}
        {v === 5 && (
          <g>
            <circle cx="170" cy="76" r="54" fill="#1f2937" />
            <circle cx="170" cy="76" r="30" fill="#9ca3af" />
            {[0, 72, 144, 216, 288].map((a) => (
              <rect key={a} x="166" y="48" width="8" height="26" rx="3" fill="#6b7280" transform={`rotate(${a} 170 76)`} />
            ))}
          </g>
        )}
      </svg>
      {label && <span className="absolute bottom-1.5 right-2 rounded bg-black/40 px-1.5 py-0.5 text-[10px] text-white">{VIEWS[v]} · 예시 이미지</span>}
    </div>
  )
}
