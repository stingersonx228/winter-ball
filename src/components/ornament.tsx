import type { CSSProperties, ReactNode } from "react";

// Ёлочный шар на нити. Вся отрисовка и анимация в CSS (globals.css, .ornament*).
// Корень не вращается: он служит зоной наведения, поэтому шар не «убегает» из-под курсора.

// glass: полночный, gold: шампанское, mirror: серебро, frost: иней с золотым ободком,
// ruby: бордо, emerald: изумруд (цвета дресс-кода Hollywood Glam).
export type OrnamentFinish = "glass" | "mirror" | "gold" | "frost" | "ruby" | "emerald";

type OrnamentProps = {
  finish: OrnamentFinish;
  /** Диаметр шара: число в px или любая CSS-длина ("14svh") */
  size: number | string;
  /** Длина нити, любая CSS-длина: "40vh", "120px" */
  thread: string;
  /** Период качания в секундах: у длинной нити он больше, как у маятника */
  period?: number;
  /** Амплитуда качания в градусах */
  amp?: number;
  /** Задержка появления при загрузке в секундах; null: без анимации появления */
  drop?: number | null;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
};

export function Ornament({
  finish,
  size,
  thread,
  period = 9,
  amp = 1.2,
  drop = null,
  className,
  style,
  children,
}: OrnamentProps) {
  const phaseSeed = typeof size === "number" ? size : size.length * 13;
  const vars = {
    "--size": typeof size === "number" ? `${size}px` : size,
    "--thread": thread,
    "--period": `${period}s`,
    "--phase": `${-((phaseSeed * 7) % (period * 10)) / 10}s`,
    "--amp": `${amp}deg`,
    "--drop-delay": `${drop ?? 0}s`,
    ...style,
  } as CSSProperties;

  return (
    <div
      aria-hidden={children ? undefined : true}
      className={className ? `ornament ${className}` : "ornament"}
      data-drop={drop === null ? undefined : ""}
      style={vars}
    >
      <div className="ornament-sway">
        <div className="ornament-swing">
          <span className="ornament-thread" />
          <span className="ornament-cap" />
          <span className="ornament-ball" data-finish={finish}>
            {children}
          </span>
        </div>
      </div>
    </div>
  );
}
