export type PlantillaKind = "call" | "sdTitle" | "n2";

export type PlantillaInfo = {
  account: string;
  businessName: string;
  segment: string;
  plan: string;
  dns: string;
  deviceModel: string;
  contactName: string;
  followUpContact: string;
  mobilePhone: string;
  landlinePhone: string;
  siteEmail: string;
  siteHours: string;
  phoneHours: string;
  note: string;
  ticket: string;
  fault: string;
};

export type PlantillaField = {
  id: keyof PlantillaInfo;
  label: string;
};

export const emptyPlantillaInfo: PlantillaInfo = {
  account: "",
  businessName: "",
  segment: "IV",
  plan: "",
  dns: "",
  deviceModel: "",
  contactName: "",
  followUpContact: "",
  mobilePhone: "",
  landlinePhone: "",
  siteEmail: "",
  siteHours: "",
  phoneHours: "",
  note: "",
  ticket: "",
  fault: "",
};

export const plantillaFields: PlantillaField[] = [
  { id: "account", label: "Cuenta" },
  { id: "businessName", label: "Razon social/Titular" },
  { id: "segment", label: "Segmento" },
  { id: "ticket", label: "Folio" },
  { id: "fault", label: "Falla / titulo" },
  { id: "plan", label: "Plan contratado" },
  { id: "contactName", label: "Nombre de quien se comunica" },
  { id: "followUpContact", label: "Contacto para seguimiento" },
  { id: "mobilePhone", label: "Telefono celular" },
  { id: "landlinePhone", label: "Telefono fijo" },
  { id: "dns", label: "Todos los Dn's" },
  { id: "deviceModel", label: "Marca y modelo" },
  { id: "siteEmail", label: "Email contacto en sitio" },
  { id: "siteHours", label: "Horario en sitio" },
  { id: "phoneHours", label: "Horario telefonico" },
  { id: "note", label: "Nota" },
];

const labelMap: Record<string, keyof PlantillaInfo> = {
  cuenta: "account",
  "razon social titular": "businessName",
  "razon social/titular": "businessName",
  titular: "businessName",
  segmento: "segment",
  "plan contratado": "plan",
  "todos los dns": "dns",
  "todos los dn s": "dns",
  "todos los dn": "dns",
  "marca y modelo": "deviceModel",
  "nombre de quien se comunica": "contactName",
  "contacto para seguimiento": "followUpContact",
  "telefono celular": "mobilePhone",
  "telefono fijo": "landlinePhone",
  "email contacto en sitio": "siteEmail",
  "horario de atencion en sitio": "siteHours",
  "horario de atencion via telefonica": "phoneHours",
  "que falla presenta": "fault",
  falla: "fault",
  folio: "ticket",
  ticket: "ticket",
  nota: "note",
};

function normalize(value = "") {
  return String(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[¿?]/g, "")
    .replace(/['´`]/g, "")
    .replace(/[^a-z0-9/]+/g, " ")
    .replace(/\s*\/\s*/g, "/")
    .trim();
}

function cleanValue(value = "") {
  return String(value)
    .trim()
    .replace(/\s+/g, " ")
    .replace(/,+$/g, "")
    .trim();
}

function appendValue(current: string, addition: string) {
  const value = cleanValue(addition);
  if (!value) return current;
  return current ? `${current}\n${value}` : value;
}

function faultFromNote(note: string) {
  const match = note.match(
    /(sin navegaci[oó]n|navegaci[oó]n lenta|intermitencia|no hace llamadas|wifi|paginas? web|p[aá]ginas? web|tv lineal)/i,
  );
  return match ? cleanValue(match[1]) : "";
}

export function parsePlantillaInfo(raw: string) {
  const info: PlantillaInfo = { ...emptyPlantillaInfo };
  let currentKey: keyof PlantillaInfo | null = null;

  String(raw || "")
    .replace(/\r/g, "")
    .split("\n")
    .forEach((line) => {
      const match = line.match(/^([^:]+)\s*:\s*(.*)$/);
      if (match) {
        const [, label, value] = match;
        const key = labelMap[normalize(label)];
        if (key) {
          currentKey = key;
          info[key] = appendValue(info[key], value);
          return;
        }
        currentKey = null;
        return;
      }

      if (currentKey && line.trim()) {
        info[currentKey] = appendValue(info[currentKey], line);
      }
    });

  if (!info.fault && info.note) info.fault = faultFromNote(info.note);
  return info;
}

export function isPlantillaInfoOk(info: PlantillaInfo) {
  return Boolean(
    info.account ||
      info.businessName ||
      info.contactName ||
      info.followUpContact ||
      info.mobilePhone ||
      info.landlinePhone,
  );
}

export function plantillaSummary(info: PlantillaInfo) {
  return [
    info.account ? `Cuenta ${info.account}` : "",
    info.businessName || "",
    info.contactName || info.followUpContact
      ? `Contacto ${info.contactName || info.followUpContact}`
      : "",
    info.mobilePhone || info.landlinePhone
      ? `Tel. ${info.mobilePhone || info.landlinePhone}`
      : "",
  ].filter(Boolean);
}

function getContact(info: PlantillaInfo) {
  return info.contactName || info.followUpContact || "";
}

function getPhone(info: PlantillaInfo) {
  return info.mobilePhone || info.landlinePhone || "";
}

function getFault(info: PlantillaInfo) {
  return info.fault || "TITULO FALLA";
}

export function getPlantillaGreeting(date = new Date()) {
  return date.getHours() < 12 ? "Buenos dias" : "Buenas tardes";
}

export function buildPlantillaText(kind: PlantillaKind, info: PlantillaInfo) {
  const account = info.account || "";
  const businessName = info.businessName || "";
  const fault = getFault(info);

  if (kind === "call") {
    return [
      "• Status de Llamada: NO EXITOSA",
      `• Contacto: ${getContact(info)}, Telefono celular : ${getPhone(info)}`,
      "",
      "• Acuerdo: N/A",
      "",
      "• Solucion: Se marca a cliente",
      "",
      "• Hora y Fecha de proxima llamada: N/A",
    ].join("\n");
  }

  if (kind === "sdTitle") {
    return `${account} / Razon social/Titular : ${businessName} / Segmento IV / No top 5k / SD: / ${fault} / DB:`;
  }

  return [
    `${getPlantillaGreeting()} ingenieros, de su apoyo con el siguiente caso:`,
    "",
    `Cuenta: ${account}`,
    `Razon social/Titular: ${businessName}`,
    `Folio: ${info.ticket}`,
    `Plan contratado: ${info.plan}`,
    `Falla / Solicitud: ${fault}`,
    `Descripcion: ${info.note}`,
  ].join("\n");
}
