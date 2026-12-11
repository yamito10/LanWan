/**
 * Título de la "Solicitud" de Resumen CARE generado con Gemini
 * (función de Vercel /api/solicitud). Solo llena ese campo; el resto del
 * autocompletado sigue siendo el de resumenCare.ts.
 */

export async function requestSolicitud(text: string, signal?: AbortSignal): Promise<string> {
  let response: Response;
  try {
    response = await fetch("/api/solicitud", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new Error("No hay conexión con el servidor.", { cause: error });
  }

  const data = (await response.json().catch(() => null)) as
    | { solicitud?: unknown; error?: unknown }
    | null;
  if (!response.ok || typeof data?.solicitud !== "string") {
    const message = typeof data?.error === "string" ? data.error : "";
    throw new Error(message || `El servidor respondió con error ${response.status}.`);
  }
  return data.solicitud.trim();
}
