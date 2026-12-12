import { useId } from "react";

/**
 * Logo de LanWan: indicador de terminal ">_" sobre un cuadro azul oscuro.
 * Es el mismo dibujo que public/favicon.svg (ícono de la pestaña).
 */
export function LanWanLogo({ className = "h-12 w-12" }: { className?: string }) {
  // id único para el degradado, por si el logo aparece más de una vez.
  const gradientId = `lanwan-logo-${useId().replace(/:/g, "")}`;
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id={gradientId} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#2f2ebe" />
          <stop offset="1" stopColor="#07006c" />
        </linearGradient>
      </defs>
      <rect fill={`url(#${gradientId})`} height="48" rx="14" width="48" />
      <path
        d="M13.5 16.5L21 24L13.5 31.5"
        fill="none"
        stroke="#c0c1ff"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="3.6"
      />
      <path d="M24.5 31.5H35" stroke="#6ee7b7" strokeLinecap="round" strokeWidth="3.6" />
      <circle cx="35.5" cy="15" fill="#6ee7b7" r="2.2" />
      <circle cx="29" cy="15" fill="#c0c1ff" fillOpacity="0.6" r="2.2" />
    </svg>
  );
}
