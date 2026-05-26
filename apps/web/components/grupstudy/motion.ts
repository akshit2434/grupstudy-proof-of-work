import clsx from "clsx";

export function motionPanel(open: boolean, extra = "") {
  return clsx(
    "transform-gpu transition-[opacity,transform,filter] duration-200 ease-out",
    open ? "animate-[pixel-panel-in_180ms_ease-out] translate-y-0 scale-100 opacity-100 blur-0" : "translate-y-2 scale-[0.98] opacity-0 blur-md",
    extra,
  );
}

export function motionBackdrop(open: boolean, extra = "") {
  return clsx(
    "transition-[opacity,backdrop-filter] duration-200 ease-out",
    open ? "animate-[pixel-backdrop-in_180ms_ease-out] opacity-100 backdrop-blur-[2px]" : "opacity-0 backdrop-blur-0",
    extra,
  );
}
