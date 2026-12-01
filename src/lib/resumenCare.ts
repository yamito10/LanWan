/**
 * Resumen CARE: extrae datos del cliente de un texto pegado y arma la línea
 * de resumen "Cuenta / TOP / Folio ID / Sucursal / Folio SD / Segmento /
 * Razón social / Solicitud / DB".
 *
 * El formato de salida es el mismo que en Dante 3.0. La extracción es más
 * tolerante que la original: acepta etiquetas sin acentos, en mayúsculas,
 * con espacios alrededor de la diagonal, con viñetas o negritas, separadas
 * por tabuladores, en la misma línea o con el valor en la línea siguiente, y
 * no toma la línea siguiente cuando un campo viene vacío.
 */

export type ResumenCareData = {
  cuenta: string;
  top: string;
  folioId: string;
  sucursal: string;
  folioSD: string;
  segmento: string;
  razon: string;
  falla: string;
  db: string;
};

export type ResumenCareExtractField = "cuenta" | "razon" | "segmento" | "sucursal" | "falla";

export const RESUMEN_CARE_EXTRACT_FIELDS: ResumenCareExtractField[] = [
  "cuenta",
  "razon",
  "segmento",
  "sucursal",
  "falla",
];

export const emptyResumenCareData: ResumenCareData = {
  cuenta: "",
  top: "TOP 5 MIL",
  folioId: "",
  sucursal: "",
  folioSD: "",
  segmento: "",
  razon: "",
  falla: "",
  db: "",
};

/** Arma la línea de resumen con el mismo formato que Dante 3.0. */
export function buildResumenCare(data: ResumenCareData) {
  const clean = (value: string) => value.trim();
  return [
    clean(data.cuenta),
    clean(data.top),
    clean(data.folioId) || "PAQUETIZADA",
    clean(data.sucursal),
    clean(data.folioSD) ? `Folio SD :${clean(data.folioSD)}` : "",
    clean(data.segmento),
    clean(data.razon),
    clean(data.falla),
    clean(data.db),
  ]
    .filter(Boolean)
    .join(" / ");
}

// Etiquetas aceptadas por campo, escritas sin acentos y en minúsculas, de la
// más específica a la más genérica: si el texto trae varias, gana la primera
// de la lista. "." es opcional, los espacios aceptan cualquier cantidad y "/"
// admite espacios alrededor.
const FIELD_LABELS: Record<ResumenCareExtractField, string[]> = {
  cuenta: ["cuenta", "numero de cuenta", "num. de cuenta", "no. de cuenta"],
  razon: ["razon social/titular", "razon social", "nombre del cliente", "titular", "nombre"],
  segmento: ["segmento"],
  sucursal: ["sucursal"],
  falla: [
    "falla reportada",
    "descripcion de la falla",
    "problema reportado",
    "falla",
    "solicitud",
  ],
};

// Etiquetas de otros datos que suelen venir en el mismo texto. No se extraen,
// pero cortan el valor anterior para que no se mezclen.
const STOP_LABELS = [
  "tipo de cuenta",
  "cuenta maestra",
  "nombre de contacto",
  "contacto",
  "telefono",
  "correo",
  "folio",
  "folio sd",
  "plan contratado",
  "direccion",
];

type Candidate = {
  field: ResumenCareExtractField | null;
  /** Posición de la etiqueta en FIELD_LABELS: menor = más específica. */
  priority: number;
  /** 0 = inicio de línea, 1 = después de coma / punto y coma / barra, 2 = a media línea. */
  rank: number;
  lineIndex: number;
  labelStart: number;
  valueStart: number;
  separator: "colon" | "tab" | "space" | "end";
};

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function labelPattern(label: string) {
  return escapeRegExp(label)
    .replace(/\\\./g, "\\.?")
    .replace(/\s*\/\s*/g, "\\s*/\\s*")
    .replace(/ /g, "\\s+");
}

const labelToField = new Map<string, ResumenCareExtractField | null>();
const labelPriority = new Map<string, number>();
for (const [field, labels] of Object.entries(FIELD_LABELS)) {
  labels.forEach((label, index) => {
    labelToField.set(label, field as ResumenCareExtractField);
    labelPriority.set(label, index);
  });
}
STOP_LABELS.forEach((label) => {
  if (!labelToField.has(label)) labelToField.set(label, null);
});

// Las etiquetas más largas van primero para que "falla reportada" gane a "falla".
const orderedLabels = [...labelToField.keys()].sort((a, b) => b.length - a.length);
const labelRegexes = orderedLabels.map((label) => ({
  label,
  regex: new RegExp(`^${labelPattern(label)}`),
}));

const LABEL_SCAN = new RegExp(
  `(?<![a-z0-9/])[*_]{0,2}(${orderedLabels.map(labelPattern).join("|")})(?![a-z0-9])[*_]{0,2}`,
  "g",
);

// "Algo: valor" genérico, para saber cuándo termina un valor de varias líneas.
const GENERIC_LABEL_LINE = /^[\s\-•*·>]*[a-z°º#][a-z0-9°º#.()/ -]{0,40}\s*[:=](\s|$)/;
const LEADING_BULLETS = /^[\s\-•*·>]*$/;

/** Quita acentos letra por letra, sin cambiar la longitud del texto. */
function fold(line: string) {
  let folded = "";
  for (const char of line) {
    folded += char.normalize("NFD").replace(/[\u0300-\u036f]/g, "").slice(0, 1) || char;
  }
  return folded.toLowerCase();
}

function normalizeText(text: string) {
  return text
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u200b-\u200d\ufeff]/g, "")
    .replace(/[\u00a0\u2007\u202f]/g, " ")
    .replace(/[\uff1a\ufe55]/g, ":");
}

function cleanValue(value: string) {
  let result = value.replace(/\s+/g, " ").trim();
  result = result.replace(/^[*_:=\-–—\s]+/, "").replace(/[*_]+$/, "");
  result = result.replace(/[\s,;|]+$/, "");
  result = result.replace(/^["'“”«»]+|["'“”«»]+$/g, "").trim();
  return result;
}

function findCandidates(original: string, lineIndex: number) {
  const folded = fold(original);
  const candidates: Candidate[] = [];
  LABEL_SCAN.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = LABEL_SCAN.exec(folded))) {
    const labelText = match[1];
    const label = labelRegexes.find(({ regex }) => regex.test(labelText))?.label;
    if (!label) continue;

    const labelStart = match.index + match[0].indexOf(labelText);
    const before = folded.slice(0, match.index);
    const after = folded.slice(match.index + match[0].length);
    const rank = LEADING_BULLETS.test(before) ? 0 : /[,;|]\s*$/.test(before) ? 1 : 2;

    let separator: Candidate["separator"] | null = null;
    let separatorLength = 0;
    const colon = after.match(/^\s*[:=]/);
    if (colon) {
      separator = "colon";
      separatorLength = colon[0].length;
    } else if (rank === 0 && /^\s*$/.test(after)) {
      separator = "end";
      separatorLength = after.length;
    } else if (rank === 0 && /^(\t|\s{2,})\S/.test(after)) {
      separator = "tab";
      separatorLength = after.match(/^\s+/)![0].length;
    } else if (rank === 0 && /^ \S/.test(after) && !after.includes(":")) {
      // "CUENTA 123456": solo cuando la etiqueta viene en MAYÚSCULAS y la
      // línea no tiene dos puntos (formato de los bloques del sistema).
      const originalLabel = original.slice(labelStart, labelStart + labelText.length);
      if (originalLabel === originalLabel.toUpperCase()) {
        separator = "space";
        separatorLength = 1;
      }
    }
    if (!separator) continue;

    // A media línea sin coma antes, solo cuenta si la etiqueta va con
    // mayúscula inicial ("... Segmento: PYME"), para no partir frases
    // como "sin servicio en la sucursal: norte".
    if (rank === 2) {
      const firstChar = original.charAt(labelStart);
      if (separator !== "colon" || firstChar !== firstChar.toUpperCase() || firstChar === firstChar.toLowerCase()) {
        continue;
      }
    }

    candidates.push({
      field: labelToField.get(label) ?? null,
      priority: labelPriority.get(label) ?? 99,
      rank,
      lineIndex,
      labelStart,
      valueStart: match.index + match[0].length + separatorLength,
      separator,
    });
  }

  return candidates;
}

function isLabelLine(lineCandidates: Candidate[], foldedLine: string) {
  return lineCandidates.some((candidate) => candidate.rank === 0) || GENERIC_LABEL_LINE.test(foldedLine);
}

export type ResumenCareExtraction = {
  values: Record<ResumenCareExtractField, string>;
  found: ResumenCareExtractField[];
};

export function extractResumenCare(text: string): ResumenCareExtraction {
  const lines = normalizeText(text).split("\n");
  const candidatesByLine = lines.map((line, index) => findCandidates(line, index));
  const foldedLines = lines.map(fold);
  const best = new Map<ResumenCareExtractField, { priority: number; rank: number; value: string }>();

  candidatesByLine.forEach((lineCandidates, lineIndex) => {
    lineCandidates.forEach((candidate, position) => {
      if (!candidate.field) return;

      const line = lines[lineIndex];
      const next = lineCandidates[position + 1];
      let value = line.slice(candidate.valueStart, next ? next.labelStart : line.length);
      const isLastOnLine = !next;
      let lastUsedLine = lineIndex;

      // Valor en la línea siguiente ("Cuenta:" y abajo "123456").
      if (!cleanValue(value) && isLastOnLine && candidate.rank === 0) {
        const nextIndex = lines.findIndex((nextLine, index) => index > lineIndex && nextLine.trim());
        if (
          nextIndex > lineIndex &&
          nextIndex - lineIndex <= 2 &&
          !isLabelLine(candidatesByLine[nextIndex], foldedLines[nextIndex])
        ) {
          value = lines[nextIndex];
          lastUsedLine = nextIndex;
        }
      }

      // La falla puede continuar en las líneas siguientes hasta una línea
      // vacía o hasta otra etiqueta.
      if (candidate.field === "falla" && isLastOnLine && cleanValue(value)) {
        for (let index = lastUsedLine + 1, extra = 0; index < lines.length && extra < 5; index += 1, extra += 1) {
          if (!lines[index].trim() || isLabelLine(candidatesByLine[index], foldedLines[index])) break;
          value += ` ${lines[index]}`;
        }
      }

      const cleaned = cleanValue(value);
      if (!cleaned) return;
      // Gana la etiqueta más específica; a igualdad, la mejor ubicada y,
      // después, la que aparece primero.
      const current = best.get(candidate.field);
      if (
        !current ||
        candidate.priority < current.priority ||
        (candidate.priority === current.priority && candidate.rank < current.rank)
      ) {
        best.set(candidate.field, { priority: candidate.priority, rank: candidate.rank, value: cleaned });
      }
    });
  });

  const values = Object.fromEntries(
    RESUMEN_CARE_EXTRACT_FIELDS.map((field) => [field, best.get(field)?.value ?? ""]),
  ) as Record<ResumenCareExtractField, string>;
  return { values, found: RESUMEN_CARE_EXTRACT_FIELDS.filter((field) => values[field]) };
}
