import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";

const variants: Record<ButtonVariant, string> = {
  primary: "border border-[#2f2ebe] bg-[#4648d4] text-[#ffffff] shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_12px_26px_rgba(70,72,212,0.3)] hover:bg-[#3b3dc9] active:bg-[#2f2ebe] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#4648d4]/20",
  secondary: "border border-[#a5a6ff]/80 bg-white/55 text-[#1c1b1b] hover:border-[#4648d4] hover:bg-white/85 active:bg-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#4648d4]/15",
  danger: "bg-[#ba1a1a] text-[#ffffff] hover:bg-[#a31616] active:bg-[#93000a] shadow-[0_10px_30px_rgba(186,26,26,0.18)] border border-[#ba1a1a]/20",
  ghost: "bg-transparent text-[#4648d4] hover:bg-white/65 active:bg-[#e1e0ff]",
};

export function Button({
  children,
  className = "",
  variant = "primary",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  variant?: ButtonVariant;
}) {
  return (
    <button
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-black tracking-wide transition duration-200 disabled:cursor-not-allowed disabled:opacity-40 ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
