/**
 * Corrector de texto: llama a /api/corregir (función de Vercel que usa Gemini)
 * y revisa que la corrección no haya cambiado datos técnicos.
 */

export const CORRECTOR_MAX_CHARS = 8_000;

export type CorrectionResult = { corrected: string; model: string };

export async function requestCorrection(text: string, signal?: AbortSignal): Promise<CorrectionResult> {
  let response: Response;
  try {
    response = await fetch("/api/corregir", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new Error("No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.", {
      cause: error,
    });
  }

  const data = (await response.json().catch(() => null)) as
    | { corrected?: unknown; model?: unknown; error?: unknown }
    | null;
  if (!response.ok || typeof data?.corrected !== "string") {
    const message = typeof data?.error === "string" ? data.error : "";
    throw new Error(message || `No se pudo corregir el texto (error ${response.status}).`);
  }
  return { corrected: data.corrected, model: typeof data.model === "string" ? data.model : "" };
}

// Datos que la corrección debe conservar tal cual.
const TECHNICAL_PATTERNS = [
  /\b[0-9a-f]{2}(?:[:-][0-9a-f]{2}){5}\b/gi, // MAC
  /-?\d+(?:\.\d+)+/g, // IPs y decimales (-27.5, 10.71.7.28)
  /\b\d+(?:\/\d+){2,3}\b/g, // posiciones 0/4/12/38 y fechas 7/12/2026
  /\b[0-9a-f]{16}\b/gi, // SN de 16 hexadecimales
  /\b[a-z]{4}[0-9a-f]{8}\b/gi, // SN tipo HWTC12345678
  /\b[a-z]+_[a-z0-9_]+\b/gi, // nombres con guion bajo (OLT MAYORAZGO_PUE)
  /\d{4,}/g, // cuentas, folios, teléfonos
];

/**
 * Datos técnicos del original que ya no aparecen en la corrección. Se compara
 * sin distinguir mayúsculas (cambiar "dbm" por "dBm" no cuenta como cambio).
 */
export function findChangedTechnicalData(original: string, corrected: string) {
  const target = corrected.toLowerCase();
  const tokens = new Set<string>();
  for (const pattern of TECHNICAL_PATTERNS) {
    for (const match of original.matchAll(pattern)) tokens.add(match[0]);
  }
  const missing = [...tokens].filter((token) => !target.includes(token.toLowerCase()));
  // Si falta "0200717761" no hace falta avisar también por "0200".
  return missing.filter((token) => !missing.some((other) => other !== token && other.includes(token)));
}

/** true si la corrección quedó mucho más corta que el original. */
export function looksTruncated(original: string, corrected: string) {
  const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
  const before = words(original);
  return before >= 12 && words(corrected) < before * 0.7;
}
