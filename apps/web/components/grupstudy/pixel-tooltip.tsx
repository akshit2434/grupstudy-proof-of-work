"use client";

import type { CSSProperties, ReactNode } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import clsx from "clsx";

type PixelTooltipProps = {
  label: string;
  children: ReactNode;
  align?: "left" | "center" | "right";
  className?: string;
};

export function PixelTooltip({
  label,
  children,
  align = "center",
  className,
}: PixelTooltipProps) {
  const wrapRef = useRef<HTMLSpanElement | null>(null);
  const tooltipRef = useRef<HTMLSpanElement | null>(null);
  const [active, setActive] = useState(false);
  const [style, setStyle] = useState<CSSProperties>({ left: 12, top: 12 });

  const updatePosition = useCallback(() => {
    const wrap = wrapRef.current;
    const tooltip = tooltipRef.current;
    if (!wrap || !tooltip || typeof window === "undefined") return;
    const trigger = wrap.getBoundingClientRect();
    const tooltipRect = tooltip.getBoundingClientRect();
    const margin = 8;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const preferredLeft =
      align === "left"
        ? trigger.left
        : align === "right"
          ? trigger.right - tooltipRect.width
          : trigger.left + trigger.width / 2 - tooltipRect.width / 2;
    const left = Math.max(margin, Math.min(viewportWidth - tooltipRect.width - margin, preferredLeft));
    const belowTop = trigger.bottom + margin;
    const aboveTop = trigger.top - tooltipRect.height - margin;
    const top = belowTop + tooltipRect.height > viewportHeight - margin && aboveTop > margin ? aboveTop : belowTop;
    setStyle({ left, top: Math.max(margin, Math.min(viewportHeight - tooltipRect.height - margin, top)) });
  }, [align]);

  useEffect(() => {
    if (!active) return;
    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [active, updatePosition]);

  return (
    <span
      ref={wrapRef}
      onMouseEnter={() => {
        setActive(true);
        window.requestAnimationFrame(updatePosition);
      }}
      onMouseLeave={() => setActive(false)}
      onFocusCapture={() => {
        setActive(true);
        window.requestAnimationFrame(updatePosition);
      }}
      onBlurCapture={() => setActive(false)}
      className={clsx("relative inline-flex shrink-0 items-stretch", className)}
    >
      {children}
      <span
        ref={tooltipRef}
        role="tooltip"
        style={style}
        className={clsx(
          "pointer-events-none fixed z-[95] max-w-[calc(100vw-16px)] whitespace-nowrap border-2 border-ink bg-night px-2 py-1 font-pixel text-[9px] uppercase text-white shadow-pixel-sm transition-[opacity,transform,filter] duration-150 ease-out",
          active ? "translate-y-0 opacity-100 blur-0" : "translate-y-1 opacity-0 blur-sm",
        )}
      >
        {label}
      </span>
    </span>
  );
}
