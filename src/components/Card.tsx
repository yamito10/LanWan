import type { ReactNode } from "react";

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-[2rem] border border-white/80 bg-white/70 shadow-[0_10px_30px_rgba(0,0,0,0.045)] backdrop-blur-xl ${className}`}
    >
      {children}
    </section>
  );
}
