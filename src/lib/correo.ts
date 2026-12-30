/**
 * Correo para el Ejecutivo Post Venta a partir de la plantilla del folio.
 *
 * La plantilla se lee aquí, en el navegador. A Gemini (función /api/correo) solo
 * se le manda la Nota para que redacte el mensaje; los datos de
 * contacto se copian tal cual, así la IA no puede cambiarlos.
 */

export type CorreoCampo =
  | "segmento"
  | "cuenta"
  | "razon"
  | "contacto"
  | "telefono"
  | "horario"
  | "correo"
  | "nota";

/** Campos de la plantilla, en el orden y con el nombre que llevan en el correo (la Nota no se incluye). */
export const CORREO_CAMPOS: Array<{ id: CorreoCampo; label: string }> = [
  { id: "segmento", label: "Segmento" },
  { id: "cuenta", label: "Cuenta" },
  { id: "razon", label: "Razón social" },
  { id: "contacto", label: "Contacto de seguimiento" },
  { id: "telefono", label: "Teléfono" },
  { id: "horario", label: "Horario de atención vía telefónica" },
  { id: "correo", label: "Correo" },
  { id: "nota", label: "Nota" },
];

export type CorreoPlantilla = Record<CorreoCampo, string>;

export const CORREO_NOTA_MAX_CHARS = 5_000;

// Etiquetas aceptadas, sin acentos y en minúsculas. El folio normalmente se
// escribe aparte, pero si viene en la plantilla se aprovecha.
const ETIQUETAS: Record<CorreoCampo | "folio", string[]> = {
  folio: ["numero de folio", "no. de folio", "folio"],
  segmento: ["segmento"],
  cuenta: ["numero de cuenta", "no. de cuenta", "num. de cuenta", "cuenta"],
  razon: ["razon social/titular", "razon social", "titular"],
  contacto: ["contacto de seguimiento", "nombre de contacto", "contacto"],
  telefono: ["telefono de contacto", "telefonos", "telefono", "celular", "tel."],
  horario: [
    "horario de atencion via telefonica",
    "horario de atencion telefonica",
    "horario de atencion",
    "horario de contacto",
    "horario",
  ],
  correo: ["correo electronico", "correos", "correo", "e-mail", "email"],
  nota: ["notas", "nota"],
};

type Etiqueta = keyof typeof ETIQUETAS;

/** Sin acentos ni mayúsculas, conservando la longitud para poder cortar el original. */
function plano(text: string) {
  return Array.from(text, (char) => {
    const base = char.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    return base.length === char.length ? base : char;
  }).join("");
}

const CAMPO_DE_ETIQUETA = new Map<string, Etiqueta>();
for (const [campo, etiquetas] of Object.entries(ETIQUETAS) as Array<[Etiqueta, string[]]>) {
  for (const etiqueta of etiquetas) CAMPO_DE_ETIQUETA.set(etiqueta.replace(/[.\s]+/g, ""), campo);
}

const PATRON_ETIQUETA = [...new Set(Object.values(ETIQUETAS).flat())]
  .sort((a, b) => b.length - a.length)
  .map((etiqueta) =>
    etiqueta
      .replace(/\./g, "\\.?")
      .replace(/\//g, "\\s*/\\s*")
      .replace(/ /g, "\\s+"),
  )
  .join("|");

const VINETA = "[\\s>*•·_-]*";
// Etiqueta al inicio de línea: "Correo: x", "*Correo:* x", "Correo<tab>x".
const AL_INICIO = new RegExp(`^${VINETA}(${PATRON_ETIQUETA})(?:\\s*\\d)?[*_]*\\s*(?::[*_]*|\\t)`);
// Varias etiquetas en la misma línea: "Segmento: IV Cuenta: 0100...".
const EN_LINEA = new RegExp(`[\\s,;|/]+[*_]*(${PATRON_ETIQUETA})(?:\\s*\\d)?[*_]*\\s*:[*_]*`, "g");

function campoDe(etiqueta: string) {
  return CAMPO_DE_ETIQUETA.get(etiqueta.replace(/[.\s]+/g, ""));
}

function limpio(value: string) {
  return value
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/^[\s*_]+(?=\S)|[\s*_]+$/g, "")
    .replace(/[\s,;|]+$/, "");
}

export type LecturaPlantilla = {
  datos: CorreoPlantilla;
  /** Folio escrito en la plantilla, si lo traía. */
  folio: string;
  /** Campos que venían en la plantilla con algún valor. */
  llenos: CorreoCampo[];
  /** Campos que faltan o venían vacíos. */
  faltan: CorreoCampo[];
  /** Líneas que no pertenecen a ningún campo del formato: no van en el correo. */
  ignoradas: string[];
};

/**
 * Lee la plantilla en cualquier orden, con o sin acentos y mayúsculas. La Nota
 * puede ocupar varios renglones: termina en la siguiente etiqueta al inicio de
 * línea de un campo que todavía no ha aparecido.
 */
export function leerPlantilla(texto: string): LecturaPlantilla {
  const valores: Partial<Record<Etiqueta, string>> = {};
  const ignoradas: string[] = [];
  let actual: Etiqueta | null = null;

  const guardar = (campo: Etiqueta, value: string) => {
    const previo = valores[campo];
    if (campo === "nota") valores.nota = previo === undefined ? value : `${previo}\n${value}`;
    else if (!previo) valores[campo] = limpio(value);
    // Dos teléfonos o dos correos: se conservan los dos.
    else if (limpio(value)) valores[campo] = `${previo} / ${limpio(value)}`;
  };

  for (const linea of texto.replace(/\r\n?/g, "\n").split("\n")) {
    const inicio = plano(linea).match(AL_INICIO);
    const campo = inicio ? campoDe(inicio[1]) : undefined;
    const esParteDeLaNota = actual === "nota" && campo !== undefined && valores[campo] !== undefined;

    if (inicio && campo && !esParteDeLaNota) {
      let resto = linea.slice(inicio[0].length);
      actual = campo;
      while (actual !== "nota") {
        EN_LINEA.lastIndex = 0;
        const otra = EN_LINEA.exec(plano(resto));
        const siguiente = otra ? campoDe(otra[1]) : undefined;
        if (!otra || !siguiente) break;
        guardar(actual, resto.slice(0, otra.index));
        resto = resto.slice(otra.index + otra[0].length);
        actual = siguiente;
      }
      guardar(actual, resto);
      continue;
    }

    if (actual === "nota") {
      guardar("nota", linea);
      continue;
    }
    if (!linea.trim()) continue;
    // El valor venía en el renglón de abajo de su etiqueta (si no es otra
    // etiqueta desconocida, como "Sucursal: Centro").
    if (actual && !valores[actual] && !/^[^\d:]{2,40}:/.test(linea)) guardar(actual, linea);
    else ignoradas.push(linea.trim());
  }

  const datos = Object.fromEntries(
    CORREO_CAMPOS.map(({ id }) => [id, valores[id] ?? ""]),
  ) as CorreoPlantilla;
  datos.nota = datos.nota
    .split("\n")
    .map((linea) => linea.trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .replace(/^[*_]+\s*/, "");

  const llenos = CORREO_CAMPOS.map(({ id }) => id).filter((id) => datos[id]);
  return {
    datos,
    folio: valores.folio ?? "",
    llenos,
    faltan: CORREO_CAMPOS.map(({ id }) => id).filter((id) => !datos[id]),
    ignoradas,
  };
}

/**
 * Folio, un renglón en blanco y los datos del cliente, un renglón por campo, tal
 * como van en el correo. La Nota no se incluye: ya está redactada en el mensaje.
 */
export function textoDatos(folio: string, datos: CorreoPlantilla) {
  const renglon = (label: string, value: string) => `${label}: ${value}`.trimEnd();
  const campos = CORREO_CAMPOS.filter(({ id }) => id !== "nota").map(({ id, label }) => renglon(label, datos[id]));
  return [renglon("Folio", folio.trim()), "", ...campos].join("\n");
}

export function armarCorreo(partes: {
  ejecutivo: string;
  mensaje: string;
  folio: string;
  datos: CorreoPlantilla;
  firma: string;
}) {
  const ejecutivo = partes.ejecutivo.trim();
  const firma = partes.firma.trim();
  return [
    ejecutivo ? `Buen día, ${ejecutivo}:` : "Buen día:",
    partes.mensaje.trim(),
    textoDatos(partes.folio, partes.datos),
    firma ? `Saludos,\n${firma}` : "Saludos.",
  ]
    .filter(Boolean)
    .join("\n\n");
}

const PATRON_CORREO = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const PATRON_NUMERO = /\d+(?:\.\d+)?/g;

/** Texto comparable: sin acentos, mayúsculas ni comas de millares. */
function comparable(text: string) {
  return plano(text).replace(/(\d),(?=\d{3})/g, "$1");
}

/** Correos y números del texto (los de adentro de un correo no se repiten aparte). */
function datosExactos(text: string) {
  const base = comparable(text);
  return {
    correos: new Set(base.match(PATRON_CORREO) ?? []),
    numeros: new Set(base.replace(PATRON_CORREO, " ").match(PATRON_NUMERO) ?? []),
  };
}

const MESES = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split(" ");
const DIAS = "lunes martes miercoles jueves viernes sabado domingo".split(" ");

/**
 * Números, correos, meses y días que aparecen en la redacción pero no en la
 * Nota: probablemente la IA los cambió o los agregó.
 */
export function datosNoIncluidosEnNota(nota: string, redaccion: string) {
  const origen = comparable(nota);
  const destino = comparable(redaccion);
  const enNota = datosExactos(nota);
  const enRedaccion = datosExactos(redaccion);
  const dudosos = new Set<string>([
    ...[...enRedaccion.correos].filter((correo) => !enNota.correos.has(correo)),
    ...[...enRedaccion.numeros].filter((numero) => !enNota.numeros.has(numero)),
  ]);
  for (const palabra of [...MESES, ...DIAS]) {
    if (!new RegExp(`\\b${palabra}\\b`).test(destino)) continue;
    // Se acepta la abreviatura: "dic" o "dic." por diciembre.
    if (!new RegExp(`\\b${palabra.slice(0, 3)}(?:${palabra.slice(3)}|t)?\\b`).test(origen)) dudosos.add(palabra);
  }
  return [...dudosos];
}

/**
 * Correos y números de 3 cifras o más que están en la Nota pero no en la
 * redacción. La Nota no va en el correo, así que esos datos se perderían.
 */
export function datosDeNotaOmitidos(nota: string, redaccion: string) {
  const enNota = datosExactos(nota);
  const enRedaccion = datosExactos(redaccion);
  return [
    ...[...enNota.correos].filter((correo) => !enRedaccion.correos.has(correo)),
    ...[...enNota.numeros].filter(
      (numero) => numero.replace(".", "").length >= 3 && !enRedaccion.numeros.has(numero),
    ),
  ];
}

/** Pide a Gemini el mensaje. Viene vacío si la Nota no describe nada. */
export async function pedirRedaccion(nota: string, signal?: AbortSignal): Promise<string> {
  let response: Response;
  try {
    response = await fetch("/api/correo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nota }),
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new Error("No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.", {
      cause: error,
    });
  }

  const data = (await response.json().catch(() => null)) as
    | { mensaje?: unknown; error?: unknown }
    | null;
  if (!response.ok || typeof data?.mensaje !== "string") {
    const message = typeof data?.error === "string" ? data.error : "";
    throw new Error(message || `No se pudo redactar el correo (error ${response.status}).`);
  }
  return data.mensaje;
}

const CLAVE_FIRMA = "lanwan-correo-firma-v1";

export function cargarFirma() {
  try {
    return window.localStorage.getItem(CLAVE_FIRMA) ?? "";
  } catch {
    return "";
  }
}

export function guardarFirma(firma: string) {
  try {
    if (firma.trim()) window.localStorage.setItem(CLAVE_FIRMA, firma.trim());
    else window.localStorage.removeItem(CLAVE_FIRMA);
  } catch {
    // Sin almacenamiento: la firma solo dura mientras la página esté abierta.
  }
}
