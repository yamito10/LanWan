export type CierreFolioData = {
  cuenta: string;
  titular: string;
  cliente: string;
  folio: string;
  falla: string;
  telefonos: string;
  telefonoAtencion: string;
};

export type CierreFolioField = {
  id: keyof CierreFolioData;
  label: string;
};

export const cierreFolioFields: CierreFolioField[] = [
  { id: "cliente", label: "Cliente" },
  { id: "folio", label: "Folio" },
  { id: "falla", label: "Servicio / falla" },
  { id: "telefonos", label: "Numeros brindados" },
  { id: "cuenta", label: "Cuenta" },
  { id: "titular", label: "Razon social/Titular" },
  { id: "telefonoAtencion", label: "Telefono de atencion" },
];

export const emptyCierreFolioData: CierreFolioData = {
  cuenta: "",
  titular: "",
  cliente: "",
  folio: "",
  falla: "",
  telefonos: "",
  telefonoAtencion: "800 303 3333",
};

function normalize(value = "") {
  return String(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[¿?]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function cleanValue(value = "") {
  return String(value)
    .trim()
    .replace(/\s+/g, " ")
    .replace(/,+$/g, "")
    .trim();
}

function parseLabelMap(text: string) {
  const labels = new Map<string, string>();

  String(text || "")
    .split(/\r?\n/)
    .forEach((line) => {
      const separatorIndex = line.indexOf(":");
      if (separatorIndex < 0) return;

      const label = normalize(line.slice(0, separatorIndex));
      const value = cleanValue(line.slice(separatorIndex + 1));
      if (!label) return;
      labels.set(label, value);
    });

  return labels;
}

function firstLabel(labels: Map<string, string>, candidates: string[]) {
  const normalizedCandidates = candidates.map(normalize);
  for (const candidate of normalizedCandidates) {
    const direct = labels.get(candidate);
    if (direct) return direct;
  }

  for (const [label, value] of labels) {
    if (!value) continue;
    if (normalizedCandidates.some((candidate) => label.includes(candidate))) {
      return value;
    }
  }

  return "";
}

function isUsefulPhone(value: string) {
  const normalized = normalize(value);
  if (!normalized || normalized === "na" || normalized === "n a") return false;
  if (normalized.includes("no aplica") || normalized.includes("n/a")) return false;
  const digits = value.replace(/\D/g, "");
  return digits.length >= 7 && !/^0+$/.test(digits);
}

function extractPhonesFromValue(value: string) {
  if (!isUsefulPhone(value)) return [];

  const phoneMatches = value.match(/\+?\d[\d\s().-]{6,}\d/g) || [];
  if (!phoneMatches.length) return [cleanValue(value)];

  return phoneMatches
    .map((phone) => cleanValue(phone))
    .filter(isUsefulPhone);
}

function extractPhones(labels: Map<string, string>) {
  const phones = new Set<string>();

  for (const [label, value] of labels) {
    const looksLikePhoneField =
      label.includes("telefono") ||
      label.includes("celular") ||
      label.includes("movil");
    if (!looksLikePhoneField) continue;
    extractPhonesFromValue(value).forEach((phone) => phones.add(phone));
  }

  return Array.from(phones);
}

function fallbackFaultFromNote(note: string) {
  const clean = cleanValue(note);
  if (!clean) return "";

  const knownFault = clean.match(
    /(sin navegaci[oó]n|navegaci[oó]n lenta|intermitencia|no hace llamadas|tv lineal|wifi|paginas? web|p[aá]ginas? web)/i,
  );
  if (knownFault) return cleanValue(knownFault[1]);

  const reportMatch = clean.match(/(?:reporta|presenta|comenta)\s+(.+?)(?:,|\.|;|$)/i);
  if (reportMatch) return cleanValue(reportMatch[1]);

  return clean.slice(0, 80).trim();
}

export function getCierreGreeting(date = new Date()) {
  return date.getHours() < 12 ? "Buenos dias" : "Buenas tardes";
}

export function parseCierreFolioTemplate(text: string): Partial<CierreFolioData> {
  const labels = parseLabelMap(text);
  const titular = firstLabel(labels, ["Razon social/Titular", "Razón social/Titular"]);
  const cliente =
    firstLabel(labels, ["Nombre de quien se comunica", "Nombre de quién se comunica"]) ||
    firstLabel(labels, ["Contacto para seguimiento"]) ||
    titular;
  const falla =
    firstLabel(labels, ["Que falla presenta", "¿Que falla presenta?", "Falla"]) ||
    fallbackFaultFromNote(firstLabel(labels, ["Nota"]));
  const folio =
    firstLabel(labels, ["Folio"]) ||
    firstLabel(labels, ["Ticket"]).replace(/^N\/?A$/i, "");
  const phones = extractPhones(labels);

  return {
    cuenta: firstLabel(labels, ["Cuenta"]),
    titular,
    cliente,
    folio,
    falla,
    telefonos: phones.join(" / "),
    telefonoAtencion: emptyCierreFolioData.telefonoAtencion,
  };
}

export function buildCierreFolioEmail(data: CierreFolioData, date = new Date()) {
  const cliente = data.cliente.trim() || "_____";
  const folio = data.folio.trim() || "_____";
  const falla = data.falla.trim() || "_____";
  const telefonos = data.telefonos.trim() || "sin numero valido detectado";
  const telefonoAtencion =
    data.telefonoAtencion.trim() || emptyCierreFolioData.telefonoAtencion;

  return `${getCierreGreeting(date)}

Estimado Cliente ${cliente}

Le contactamos del Centro de Soluciones Empresariales y de Gobierno de Totalplay, en seguimiento al folio ${folio}, generado por una falla de su servicio de ${falla}.

El objetivo del presente es notificarle que el folio ${folio} fue atendido exitosamente e intentamos contactarle a los numeros brindados en este folio (${telefonos}), sin embargo, no se tuvo exito, por lo cual procederemos al cierre del folio. En caso de existir algun inconveniente, lo invitamos a comunicarse a nuestro Centro de Atencion a clientes al ${telefonoAtencion}, en donde con gusto lo atenderemos.

Agradecemos su atencion.
Saludos`;
}
