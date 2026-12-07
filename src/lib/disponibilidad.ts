/**
 * PL Disponibilidad: plantilla de "Solicitud de Disponibilidad Call Center
 * Empresarial", igual que en Dante 3.0.
 *
 * - Al abrir se pone la fecha de hoy y el turno según la hora: antes de las
 *   13:00 es MATUTINO, desde las 13:00 es VESPERTINO.
 * - "Día siguiente" suma un día a la fecha escrita (cambia de mes y de año
 *   cuando toca). Si la fecha escrita no es válida, parte de hoy.
 * - La fecha usa el formato d/m/aaaa (es-MX), por ejemplo 7/12/2026.
 *
 * La hora y la fecha se toman de la zona del Centro de México, la misma que
 * usa el reloj de Notas, para que no dependan de la zona del equipo.
 */

export type Turno = "MATUTINO" | "VESPERTINO";

export const TURNOS: Turno[] = ["MATUTINO", "VESPERTINO"];

export type DisponibilidadData = {
  cuenta: string;
  folio: string;
  cluster: string;
  distrito: string;
  fecha: string;
  turno: Turno;
};

const TIME_ZONE = "America/Mexico_City";

/** Hora en la que empieza el turno vespertino. */
export const VESPERTINO_DESDE = 13;

type CalendarDay = { year: number; month: number; day: number };

/** Día y hora actuales en el Centro de México. */
function mexicoNow(now: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    hourCycle: "h23",
    timeZone: TIME_ZONE,
  }).formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? "0");
  return {
    day: { year: get("year"), month: get("month"), day: get("day") } as CalendarDay,
    hour: get("hour") % 24,
  };
}

export function formatFecha({ year, month, day }: CalendarDay) {
  return `${day}/${month}/${year}`;
}

/** Lee "d/m/aaaa" (acepta ceros a la izquierda, "-" o "." y espacios). */
export function parseFecha(value: string): CalendarDay | null {
  const match = value.trim().match(/^(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(\d{4})$/);
  if (!match) return null;
  const [day, month, year] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null;
  }
  return { year, month, day };
}

export function turnoForHour(hour: number): Turno {
  return hour < VESPERTINO_DESDE ? "MATUTINO" : "VESPERTINO";
}

/** Fecha de hoy y turno según la hora actual. */
export function currentFechaTurno(now = new Date()) {
  const { day, hour } = mexicoNow(now);
  return { fecha: formatFecha(day), turno: turnoForHour(hour) };
}

/** Suma un día a la fecha escrita; si no es válida, parte de hoy. */
export function nextDay(fecha: string, now = new Date()) {
  const base = parseFecha(fecha) ?? mexicoNow(now).day;
  const date = new Date(Date.UTC(base.year, base.month - 1, base.day + 1));
  return formatFecha({
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  });
}

const WEEKDAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

function dayNumber({ year, month, day }: CalendarDay) {
  return Date.UTC(year, month - 1, day) / 86_400_000;
}

/**
 * Describe la fecha escrita: "Hoy · lunes", "Mañana · martes" o solo el día
 * de la semana. Devuelve null si la fecha no es válida.
 */
export function describeFecha(fecha: string, now = new Date()) {
  const parsed = parseFecha(fecha);
  if (!parsed) return null;
  const weekday = WEEKDAYS[new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day)).getUTCDay()];
  const diff = dayNumber(parsed) - dayNumber(mexicoNow(now).day);
  if (diff === 0) return `Hoy · ${weekday}`;
  if (diff === 1) return `Mañana · ${weekday}`;
  if (diff === -1) return `Ayer · ${weekday}`;
  return weekday.charAt(0).toUpperCase() + weekday.slice(1);
}

export function emptyDisponibilidad(now = new Date()): DisponibilidadData {
  return { cuenta: "", folio: "", cluster: "", distrito: "", ...currentFechaTurno(now) };
}

/** Mismo texto que copia Dante 3.0. */
export function buildDisponibilidad(data: DisponibilidadData) {
  const clean = (value: string) => value.trim();
  return `Solicitud de Disponibilidad Call Center Empresarial

Disponibilidad: EMPRESARIAL
Cuenta: ${clean(data.cuenta)}
Folio / OS: ${clean(data.folio)}
Clúster: ${clean(data.cluster)}
Distrito: ${clean(data.distrito)}
Fecha de disponibilidad: ${clean(data.fecha)}
Turno: ${data.turno}`;
}
