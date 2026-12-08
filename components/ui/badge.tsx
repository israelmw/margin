import * as React from "react";
import { cn } from "@/lib/utils";

export function Badge({
  className,
  variant = "default",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & {
  variant?: "default" | "outline" | "lime" | "danger" | "warn" | "info";
}) {
  const variants = {
    default: "bg-white/8 text-muted border-line",
    outline: "bg-transparent text-muted border-line-strong",
    lime: "bg-lime/10 text-lime border-lime/25",
    danger: "bg-danger/10 text-danger border-danger/25",
    warn: "bg-warn/10 text-warn border-warn/25",
    info: "bg-info/10 text-info border-info/25",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4",
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}