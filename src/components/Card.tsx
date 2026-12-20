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
      className={`glass-card rounded-[2rem] ${className}`}
    >
      {children}
    </section>
  );
}
