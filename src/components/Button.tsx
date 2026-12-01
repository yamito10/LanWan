import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-[#4648d4] text-[#ffffff] hover:bg-[#3537c4] active:bg-[#2f2ebe] shadow-[0_10px_30px_rgba(70,72,212,0.24)] border border-[#4648d4]/20",
  secondary: "bg-[#ebe7e7] text-[#1c1b1b] hover:bg-[#e5e2e1] active:bg-[#dcd9d9] border border-white/70",
  danger: "bg-[#ba1a1a] text-[#ffffff] hover:bg-[#a31616] active:bg-[#93000a] shadow-[0_10px_30px_rgba(186,26,26,0.18)] border border-[#ba1a1a]/20",
  ghost: "bg-transparent text-[#4648d4] hover:bg-[#e1e0ff] active:bg-[#c0c1ff]/45",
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
