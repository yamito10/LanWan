import type { ReactNode } from "react";

type BadgeVariant = "neutral" | "primary" | "success" | "warning" | "danger" | "follow";

const variants: Record<BadgeVariant, string> = {
  neutral: "bg-[#ebe7e7] text-[#464554]",
  primary: "bg-[#e1e0ff] text-[#07006c]",
  success: "bg-[#dff5ea] text-[#14532d]",
  warning: "bg-[#fff3cd] text-[#7c4a03]",
  danger: "bg-[#ffdad6] text-[#93000a]",
  follow: "bg-[#efe7ff] text-[#4c1d95]",
};

export function Badge({
  children,
  variant = "neutral",
}: {
  children: ReactNode;
  variant?: BadgeVariant;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-wider ${variants[variant]}`}
    >
      {children}
    </span>
  );
}
