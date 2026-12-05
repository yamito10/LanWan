export type OltInputs = {
  ip: string;
  sn: string;
  position: string;
  clientIp: string;
};

export type GeneratedOltCommand = {
  id: string;
  title: string;
  lines: string[];
};

export const emptyOltInputs: OltInputs = {
  ip: "",
  sn: "",
  position: "",
  clientIp: "",
};

const commandDefinitions = [
  { id: "ssh_ip", title: "Conexión SSH", template: "ssh usr_care@{{dato}}" },
  { id: "serial_number", title: "Info por Serial", template: "display ont info by-sn {{dato}}" },
  { id: "mac_address_ont", title: "MAC Address del Puerto", template: "display mac-address port {{dato}}" },
  { id: "ont_info_summary", title: "Resumen de Info ONT", template: "display ont info summary {{dato}}" },
  { id: "ont_learned_mac", title: "MACs Aprendidas", template: "display ont-learned-mac {{dato}}" },
  { id: "arp_port_ont", title: "ARP del Puerto", template: "display arp port {{dato}}" },
  { id: "duplicidad_ip", title: "Duplicidad IP", template: "display arp all | include {{dato}}" },
  { id: "gpon_interface", title: "Interfaz GPON", template: "interface GPON {{dato}}" },
  { id: "ont_traffic", title: "Tráfico ONT", template: "display ont traffic {{dato}}" },
  { id: "ont_register_info", title: "Info de Registro", template: "display ont register-info {{dato}}" },
  { id: "ont_optical_info", title: "Niveles Ópticos", template: "display ONT optical-info {{dato}}" },
  { id: "ont_port_state_eth", title: "Estado de Puertos ETH", template: "display ont port state {{dato}} eth-port all" },
  { id: "ont_port_attribute_eth", title: "Atributos de Puertos ETH", template: "display ont port attribute {{dato}} eth" },
  { id: "ont_wlan_info", title: "Información WLAN", template: "display ont wlan-info {{dato}}" },
  { id: "ont_wan_info", title: "Información WAN", template: "display ont wan-info {{dato}}" },
  { id: "ont_port_state_pots", title: "Estado de Puertos POTS", template: "display ont port state {{dato}} pots-port all" },
];

function extractGponPosition(position: string) {
  const parts = position.split("/");
  return parts.length >= 2 ? `${parts[0]}/${parts[1]}` : position;
}

function extractLastTwoPartsWithSpace(position: string) {
  const parts = position.split("/");
  return parts.length >= 4 ? `${parts[2]} ${parts[3]}` : position;
}

function extractFirstThreeAndLastWithSpace(position: string) {
  const parts = position.split("/");
  return parts.length >= 4 ? `${parts[0]}/${parts[1]}/${parts[2]} ${parts[3]}` : position;
}

function extractPortOntId(position: string) {
  const parts = position.split("/");
  return parts.length >= 4 ? `${parts[0]}/${parts[1]}/${parts[2]} ont ${parts[3]}` : position;
}

function extractPortOntIdUpper(position: string) {
  const parts = position.split("/");
  return parts.length >= 4 ? `${parts[0]}/${parts[1]}/${parts[2]} ONT ${parts[3]}` : position;
}

function extractFirstThreeParts(position: string) {
  const parts = position.split("/");
  return parts.length >= 3 ? `${parts[0]}/${parts[1]}/${parts[2]}` : position;
}

export function normalizeOltPosition(position: string) {
  const value = position.trim();
  return value.startsWith("3") ? `0${value.substring(1)}` : value;
}

export function isOltReady(inputs: OltInputs) {
  return Boolean(inputs.ip.trim() && inputs.sn.trim() && inputs.position.trim());
}

export function generateOltCommands(inputs: OltInputs): GeneratedOltCommand[] {
  const ip = inputs.ip.trim();
  const sn = inputs.sn.trim().toUpperCase();
  const position = normalizeOltPosition(inputs.position);
  const clientIp = inputs.clientIp.trim();

  if (!ip || !sn || !position) return [];

  const spaceSeparatedPosition = extractLastTwoPartsWithSpace(position);
  const dataMap: Record<string, string> = {
    ssh_ip: ip,
    serial_number: sn,
    mac_address_ont: extractPortOntId(position),
    ont_info_summary: extractFirstThreeParts(position),
    ont_learned_mac: extractFirstThreeAndLastWithSpace(position),
    arp_port_ont: extractPortOntIdUpper(position),
    duplicidad_ip: clientIp,
    gpon_interface: extractGponPosition(position),
    ont_traffic: spaceSeparatedPosition,
    ont_register_info: spaceSeparatedPosition,
    ont_optical_info: spaceSeparatedPosition,
    ont_port_state_eth: spaceSeparatedPosition,
    ont_port_attribute_eth: spaceSeparatedPosition,
    ont_wlan_info: spaceSeparatedPosition,
    ont_wan_info: spaceSeparatedPosition,
    ont_port_state_pots: spaceSeparatedPosition,
  };

  return commandDefinitions.flatMap((command) => {
    const value = dataMap[command.id];
    if (!value) return [];
    const lines = [command.template.replace(/\{\{dato\}\}/g, value)];
    if (command.id === "ssh_ip") lines.push("C4re.OLt$2018.D");
    return [{ id: command.id, title: command.title, lines }];
  });
}

export type OltPasteField = "sn" | "ip" | "position";

// Etiquetas del bloque técnico ("N° SERIE<TAB>4857...", "IP OLT<TAB>10.71.7.28",
// "FRAME/SLOT/PUERTO/ONT ID<TAB>3/4/12/38"), comparadas sin acentos y en
// minúsculas. Después de la etiqueta va tabulador, ":" o espacios.
const LABEL_SEPARATOR = String.raw`(?:\s*[:=]\s*|\s+)`;
const PASTE_LABELS: Array<{ field: OltPasteField; label: RegExp }> = [
  {
    field: "sn",
    label: new RegExp(
      String.raw`^(?:n\s*[°º.]?\s*o?\s*\.?\s*(?:de\s+)?serie|numero\s+de\s+serie|serie|sn|s\s*/\s*n)` +
        LABEL_SEPARATOR,
    ),
  },
  {
    field: "position",
    label: new RegExp(
      String.raw`^(?:frame\s*/\s*slot\s*/\s*puerto\s*/\s*ont(?:\s*id)?|f\s*/\s*s\s*/\s*p\s*/\s*o(?:nt)?(?:\s*id)?|posicion(?:\s+de\s+la\s+ont)?)` +
        LABEL_SEPARATOR,
    ),
  },
  { field: "ip", label: new RegExp(String.raw`^ip\s+(?:de\s+(?:la\s+)?)?olt` + LABEL_SEPARATOR) },
];

const SN_IN_TEXT = /\b([0-9A-F]{16}|[A-Z]{4}[0-9A-F]{8})\b/i;
const POSITION_IN_TEXT = /(?:^|[^\d/])(\d{1,2}\/\d{1,2}\/\d{1,2}\/\d{1,3})(?![\d/])/;
const IP_IN_TEXT = /(?:^|[^\d.])(\d{1,3}(?:\.\d{1,3}){3})(?![\d.])/;

function isValidIpv4(value: string) {
  return value.split(".").every((part) => Number(part) <= 255);
}

function foldLabelText(line: string) {
  return line
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/^[\s*•·>-]+/, "");
}

function readLabeledLine(line: string): { field: OltPasteField; value: string } | null {
  const folded = foldLabelText(line);
  for (const { field, label } of PASTE_LABELS) {
    const match = folded.match(label);
    if (!match) continue;
    // El valor se toma del texto original (mismo largo que el normalizado
    // salvo las viñetas iniciales, que se quitan igual).
    const rest = line.replace(/^[\s*•·>-]+/, "").slice(match[0].length);
    if (field === "sn") {
      const sn = rest.match(SN_IN_TEXT)?.[1];
      return sn ? { field, value: sn.toUpperCase() } : null;
    }
    if (field === "position") {
      const position = rest.match(POSITION_IN_TEXT)?.[1];
      return position ? { field, value: position } : null;
    }
    const ip = rest.match(IP_IN_TEXT)?.[1];
    return ip && isValidIpv4(ip) ? { field, value: ip } : null;
  }
  return null;
}

/**
 * Lee lo pegado y detecta IP de OLT, SN y posición. Entiende el bloque técnico
 * con etiquetas y, como antes, líneas sueltas con solo el SN, la IP o la
 * posición. Solo cambia los campos que encuentra; el resto queda igual.
 */
export function parseOltPastedData(text: string, current: OltInputs) {
  const next = { ...current };
  const found = new Set<OltPasteField>();
  const labeledFound = new Set<OltPasteField>();
  const lines = text
    .replace(/[\u00a0\u2007\u202f]/g, " ")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  lines.forEach((line) => {
    const labeled = readLabeledLine(line);
    if (labeled) {
      // En el bloque gana la primera etiqueta de cada dato.
      if (labeledFound.has(labeled.field)) return;
      labeledFound.add(labeled.field);
      found.add(labeled.field);
      if (labeled.field === "sn") next.sn = labeled.value;
      else if (labeled.field === "position") next.position = labeled.value;
      else next.ip = labeled.value;
      return;
    }

    // Líneas sueltas sin etiqueta (comportamiento original).
    if (/^[0-9A-F]{16}$/i.test(line)) {
      if (labeledFound.has("sn")) return;
      next.sn = line.toUpperCase();
      found.add("sn");
      return;
    }

    if (/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(line)) {
      if (labeledFound.has("ip")) return;
      if (next.ip && next.ip !== line) {
        next.clientIp = line;
      } else {
        next.ip = line;
        found.add("ip");
      }
      return;
    }

    if (/^\d{1,2}\/\d{1,2}\/\d{1,2}\/\d{1,3}$/.test(line)) {
      if (labeledFound.has("position")) return;
      next.position = line;
      found.add("position");
    }
  });

  const updated = found.size > 0 || next.clientIp !== current.clientIp;
  return { inputs: next, updated, found: [...found] };
}

const pasteFieldLabels: Record<OltPasteField, string> = {
  sn: "SN",
  ip: "IP OLT",
  position: "posición",
};

function joinSpanish(items: string[]) {
  return items.length > 1 ? `${items.slice(0, -1).join(", ")} y ${items[items.length - 1]}` : items[0];
}

/** Mensaje para el aviso después de pegar. */
export function describeOltPaste(found: OltPasteField[]) {
  const order: OltPasteField[] = ["sn", "ip", "position"];
  const got = order.filter((field) => found.includes(field)).map((field) => pasteFieldLabels[field]);
  const missing = order.filter((field) => !found.includes(field)).map((field) => pasteFieldLabels[field]);
  if (!got.length) return "No encontré SN, IP OLT ni posición en lo pegado.";
  if (!missing.length) return "SN, IP OLT y posición detectados.";
  return `Detectados: ${joinSpanish(got)}. No encontré: ${joinSpanish(missing)}.`;
}

export function flattenOltCommands(commands: GeneratedOltCommand[]) {
  return commands.flatMap((command) => command.lines).join("\n");
}
