import { cn } from '@fate-platform/ui';

export interface InkWashBackgroundProps {
  /** 主题变体:eastern 远山淡墨 / western 星空银墨 */
  variant?: 'eastern' | 'western';
  className?: string;
}

/** 西方星野的小星点(静态坐标,避免 JS 随机造成水合差异) */
const STARS: Array<{ top: string; left: string; size: number; opacity: number }> = [
  { top: '18%', left: '10%', size: 2, opacity: 0.75 },
  { top: '26%', left: '24%', size: 1.5, opacity: 0.55 },
  { top: '14%', left: '42%', size: 2.5, opacity: 0.65 },
  { top: '30%', left: '58%', size: 1.5, opacity: 0.5 },
  { top: '12%', left: '72%', size: 2, opacity: 0.7 },
  { top: '22%', left: '86%', size: 1.5, opacity: 0.6 },
  { top: '38%', left: '18%', size: 1.5, opacity: 0.45 },
  { top: '36%', left: '78%', size: 2, opacity: 0.55 },
  { top: '44%', left: '46%', size: 1.5, opacity: 0.4 },
];

/**
 * InkWashBackground — 水墨装饰背景层(纯 CSS/SVG,零图片)
 *
 * - eastern:层叠远山(淡墨三叠)+ 朱砂日印 + 底部融入纸面;
 * - western:星野(小星点 + 银月)+ 底部融入纸面。
 *
 * 全部 aria-hidden 纯装饰;动效为极慢的墨渍漂移,尊重 prefers-reduced-motion。
 */
export function InkWashBackground({ variant = 'eastern', className }: InkWashBackgroundProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-0 overflow-hidden',
        variant === 'eastern' ? 'opacity-80' : 'opacity-70',
        className,
      )}
    >
      {variant === 'eastern' ? (
        <div className="absolute inset-0 animate-ink-drift">
          <svg
            viewBox="0 0 1440 420"
            preserveAspectRatio="xMidYMax slice"
            className="absolute inset-x-0 bottom-0 h-full w-full"
          >
            {/* 朱砂日印(点睛,克制) */}
            <circle cx="84%" cy="14%" r="30" fill="var(--color-seal)" opacity="0.32" />
            {/* 远山(第一叠) */}
            <path
              d="M0 306 L150 246 L320 292 L490 214 L660 280 L830 226 L1010 282 L1190 240 L1340 280 L1440 254 L1440 420 L0 420 Z"
              fill="var(--color-ink-wash-2)"
            />
            {/* 远山(第二叠) */}
            <path
              d="M0 344 L190 300 L380 336 L560 290 L740 330 L920 296 L1100 334 L1280 306 L1440 336 L1440 420 L0 420 Z"
              fill="var(--color-ink-wash-3)"
            />
            {/* 近岸(第三叠,最淡) */}
            <path
              d="M0 384 L210 356 L430 380 L640 350 L850 376 L1060 352 L1270 378 L1440 362 L1440 420 L0 420 Z"
              fill="var(--color-ink-wash-4)"
              opacity="0.45"
            />
          </svg>
        </div>
      ) : (
        <div className="absolute inset-0 animate-ink-drift">
          {/* 银月 */}
          <div className="absolute right-[10%] top-[10%] h-24 w-24 rounded-full border border-star-silver/30 bg-star-silver/10" />
          {/* 星点 */}
          {STARS.map((s, i) => (
            <span
              key={i}
              className="absolute rounded-full bg-star-silver"
              style={{
                top: s.top,
                left: s.left,
                width: s.size,
                height: s.size,
                opacity: s.opacity,
              }}
            />
          ))}
        </div>
      )}

      {/* 底部融入纸面,避免硬切 */}
      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-surface" />
    </div>
  );
}
