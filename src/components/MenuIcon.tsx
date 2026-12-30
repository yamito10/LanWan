import { useId } from "react";
import type { ReactNode } from "react";

export type MenuIconName =
  | "olt"
  | "mesaOnt"
  | "asistenteOnt"
  | "care"
  | "disponibilidad"
  | "corrector"
  | "correo"
  | "notes";

// Colores del logo LanWan: trazos lavanda y resalto verde menta.
const LINE = "#c0c1ff";
const ACCENT = "#6ee7b7";

const round = { strokeLinecap: "round", strokeLinejoin: "round" } as const;

const glyphs: Record<MenuIconName, ReactNode> = {
  // Comandos OLT: splitter de fibra (1 entrada -> 3 salidas).
  olt: (
    <>
      <path d="M10.5 24H19" stroke={LINE} strokeWidth="3" {...round} />
      <path
        d="M19 24C24 24 24 14 30 14H33M19 24H33M19 24C24 24 24 34 30 34H33"
        fill="none"
        stroke={LINE}
        strokeWidth="3"
        {...round}
      />
      <circle cx="10.5" cy="24" fill={LINE} r="3.2" />
      <circle cx="36" cy="14" fill={ACCENT} r="2.7" />
      <circle cx="36" cy="24" fill={ACCENT} r="2.7" />
      <circle cx="36" cy="34" fill={ACCENT} r="2.7" />
    </>
  ),
  // Mesa Ayuda ONT: diadema de soporte con micrófono.
  mesaOnt: (
    <>
      <path d="M13 27v-3a11 11 0 0 1 22 0v3" fill="none" stroke={LINE} strokeWidth="3" {...round} />
      <rect fill={LINE} height="10" rx="2.6" width="6.5" x="10" y="24.5" />
      <rect fill={LINE} height="10" rx="2.6" width="6.5" x="31.5" y="24.5" />
      <path d="M34.8 34.5c0 2.8-2.8 4.3-7 4.3" fill="none" stroke={ACCENT} strokeWidth="2.6" {...round} />
      <circle cx="26" cy="38.8" fill={ACCENT} r="2.3" />
    </>
  ),
  // Asistente ONT: equipo ONT con antenas y leds encendidos.
  asistenteOnt: (
    <>
      <rect fill="none" height="11" rx="3.5" stroke={LINE} strokeWidth="3" width="28" x="10" y="24" />
      <path d="M16 24V13.5M32 24V13.5" stroke={LINE} strokeWidth="3" {...round} />
      <circle cx="16" cy="29.5" fill={ACCENT} r="1.9" />
      <circle cx="21.5" cy="29.5" fill={ACCENT} r="1.9" />
      <circle cx="27" cy="29.5" fill={LINE} fillOpacity="0.55" r="1.9" />
    </>
  ),
  // Resumen CARE: portapapeles.
  care: (
    <>
      <rect fill="none" height="26" rx="4" stroke={LINE} strokeWidth="3" width="22" x="13" y="12" />
      <rect fill={LINE} height="5.5" rx="2" width="10" x="19" y="9.5" />
      <path d="M18 21.5H30M18 27H30" stroke={LINE} strokeWidth="2.6" {...round} />
      <path d="M18 32.5H25" stroke={ACCENT} strokeWidth="2.8" {...round} />
    </>
  ),
  // PL Disponibilidad: calendario confirmado.
  disponibilidad: (
    <>
      <rect fill="none" height="24" rx="4" stroke={LINE} strokeWidth="3" width="26" x="11" y="13" />
      <path d="M11 20.5H37" stroke={LINE} strokeWidth="3" />
      <path d="M18 9.5V15M30 9.5V15" stroke={LINE} strokeWidth="3" {...round} />
      <path d="M18.5 28.5l3.5 3.5 7-7" fill="none" stroke={ACCENT} strokeWidth="3" {...round} />
    </>
  ),
  // Corrector: letra con visto bueno.
  corrector: (
    <>
      <path d="M10.5 33.5L17.5 14.5L24.5 33.5M13.2 26.5H21.8" fill="none" stroke={LINE} strokeWidth="3" {...round} />
      <path d="M26.5 27l3.6 3.6 7.4-8.1" fill="none" stroke={ACCENT} strokeWidth="3" {...round} />
    </>
  ),
  // Correo: sobre con la solapa resaltada.
  correo: (
    <>
      <rect fill="none" height="21" rx="4" stroke={LINE} strokeWidth="3" width="28" x="10" y="13.5" />
      <path d="M15.5 19.5L24 26l8.5-6.5" fill="none" stroke={ACCENT} strokeWidth="3" {...round} />
    </>
  ),
  // Notas: notas apiladas con chincheta.
  notes: (
    <>
      <path d="M12 31.5V14a3 3 0 0 1 3-3h15" fill="none" stroke={LINE} strokeOpacity="0.55" strokeWidth="3" {...round} />
      <rect fill="none" height="21.5" rx="3.5" stroke={LINE} strokeWidth="3" width="20.5" x="16.5" y="15.5" />
      <path d="M21.5 26.5H32M21.5 31.5H28" stroke={LINE} strokeWidth="2.4" {...round} />
      <circle cx="26.75" cy="15.5" fill={ACCENT} r="3.1" />
    </>
  ),
};

/** Ícono de menú con el estilo del logo LanWan (cuadro azul oscuro, lavanda y verde menta). */
export function MenuIcon({ name, className = "h-9 w-9" }: { name: MenuIconName; className?: string }) {
  const gradientId = `menu-icon-${useId().replace(/:/g, "")}`;
  return (
    <svg
      aria-hidden="true"
      className={className}
      data-menu-icon={name}
      viewBox="0 0 48 48"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#2f2ebe" />
          <stop offset="1" stopColor="#07006c" />
        </linearGradient>
      </defs>
      <rect fill={`url(#${gradientId})`} height="48" rx="14" width="48" />
      {glyphs[name]}
    </svg>
  );
}
