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
  { id: "duplicidad_ip", title: "Duplicidad IP", template: "display arp all | include {{dato}}" },
  { id: "gpon_interface", title: "Interfaz GPON", template: "interface GPON {{dato}}" },
  { id: "ont_traffic", title: "Tráfico ONT", template: "display ont traffic {{dato}}" },
  { id: "ont_register_info", title: "Info de Registro", template: "display ont register-info {{dato}}" },
  { id: "ont_optical_info", title: "Niveles Ópticos", template: "display ONT optical-info {{dato}}" },
  { id: "ont_port_state_eth", title: "Estado de Puertos ETH", template: "display ont port state {{dato}} eth-port all" },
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
    duplicidad_ip: clientIp,
    gpon_interface: extractGponPosition(position),
    ont_traffic: spaceSeparatedPosition,
    ont_register_info: spaceSeparatedPosition,
    ont_optical_info: spaceSeparatedPosition,
    ont_port_state_eth: spaceSeparatedPosition,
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

export function parseOltPastedData(text: string, current: OltInputs) {
  const next = { ...current };
  let updated = false;
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  lines.forEach((line) => {
    if (/^[0-9A-F]{16}$/i.test(line)) {
      next.sn = line.toUpperCase();
      updated = true;
      return;
    }

    if (/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(line)) {
      if (next.ip && next.ip !== line) {
        next.clientIp = line;
      } else {
        next.ip = line;
      }
      updated = true;
      return;
    }

    if (/^\d{1,2}\/\d{1,2}\/\d{1,2}\/\d{1,3}$/.test(line)) {
      next.position = line;
      updated = true;
    }
  });

  return { inputs: next, updated };
}

export type CustomOltCommand = {
  id: string;
  title: string;
  template: string;
  createdAt: string;
};

export type OltTemplateVariable = {
  name: string;
  label: string;
  example: string;
  value: (inputs: OltInputs) => string;
};

// Debe coincidir con ALLOWED_VARIABLES en api/olt-commands.ts.
export const OLT_TEMPLATE_VARIABLES: OltTemplateVariable[] = [
  { name: "ip", label: "IP de OLT", example: "10.20.30.40", value: (i) => i.ip.trim() },
  {
    name: "sn",
    label: "Serial (SN)",
    example: "485754431A2B3C4D",
    value: (i) => i.sn.trim().toUpperCase(),
  },
  {
    name: "posicion",
    label: "Posición F/S/P/O",
    example: "0/1/2/30",
    value: (i) => positionOrEmpty(i),
  },
  {
    name: "fsp",
    label: "F/S/P",
    example: "0/1/2",
    value: (i) => fromPosition(i, extractFirstThreeParts),
  },
  { name: "fs", label: "F/S", example: "0/1", value: (i) => fromPosition(i, extractGponPosition) },
  {
    name: "puerto_ont",
    label: "Puerto y ONT",
    example: "2 30",
    value: (i) => fromPosition(i, extractLastTwoPartsWithSpace),
  },
  {
    name: "fsp_o",
    label: "F/S/P ONT",
    example: "0/1/2 30",
    value: (i) => fromPosition(i, extractFirstThreeAndLastWithSpace),
  },
  {
    name: "fsp_ont",
    label: "F/S/P ont ONT",
    example: "0/1/2 ont 30",
    value: (i) => fromPosition(i, extractPortOntId),
  },
  {
    name: "ip_cliente",
    label: "IP a verificar",
    example: "192.168.1.50",
    value: (i) => i.clientIp.trim(),
  },
];

const variableByName = new Map(OLT_TEMPLATE_VARIABLES.map((variable) => [variable.name, variable]));

function positionOrEmpty(inputs: OltInputs) {
  return inputs.position.trim() ? normalizeOltPosition(inputs.position) : "";
}

function fromPosition(inputs: OltInputs, extract: (position: string) => string) {
  const position = positionOrEmpty(inputs);
  return position ? extract(position) : "";
}

export function findTemplateVariables(template: string) {
  return [...new Set([...template.matchAll(/\{([^{}\s]+)\}/g)].map((match) => match[1]))];
}

export function findUnknownTemplateVariables(template: string) {
  return findTemplateVariables(template).filter((name) => !variableByName.has(name));
}

/**
 * Sustituye las variables de una plantilla. Devuelve null si alguna variable
 * usada todavía no tiene valor (igual que Duplicidad IP sin IP a verificar).
 */
export function renderOltTemplate(template: string, inputs: OltInputs) {
  let missing = false;
  const text = template.replace(/\{([^{}\s]+)\}/g, (match, name: string) => {
    const variable = variableByName.get(name);
    if (!variable) return match;
    const value = variable.value(inputs);
    if (!value) missing = true;
    return value;
  });
  return missing ? null : text;
}

export function exampleOltInputs(): OltInputs {
  return {
    ip: "10.20.30.40",
    sn: "485754431A2B3C4D",
    position: "0/1/2/30",
    clientIp: "192.168.1.50",
  };
}

export function generateCustomOltCommands(
  inputs: OltInputs,
  customCommands: CustomOltCommand[],
): GeneratedOltCommand[] {
  if (!isOltReady(inputs)) return [];
  return customCommands.flatMap((command) => {
    const text = renderOltTemplate(command.template, inputs);
    if (!text) return [];
    return [{ id: `custom:${command.id}`, title: command.title, lines: text.split("\n") }];
  });
}

export function flattenOltCommands(commands: GeneratedOltCommand[]) {
  return commands.flatMap((command) => command.lines).join("\n");
}
