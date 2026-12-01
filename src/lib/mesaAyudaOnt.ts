export type MesaAyudaOntData = {
  cuenta: string;
  titular: string;
  segmento: string;
  sn: string;
  posicion: string;
  plan: string;
  modelo: string;
  megas: string;
  modo: string;
  telefonia: string;
  dns: string;
  tipoIp: string;
  ips: string;
  vlanUDatos: string;
  vlanSDatos: string;
  vlanUVoz: string;
  vlanSVoz: string;
  vlanUVideo: string;
  vlanSVideo: string;
  vlanTag: string;
};

export type MesaAyudaField = {
  id: keyof MesaAyudaOntData;
  label: string;
};

export const mesaAyudaFields: MesaAyudaField[] = [
  { id: "cuenta", label: "Cuenta" },
  { id: "titular", label: "Razón social/Titular" },
  { id: "segmento", label: "Segmento" },
  { id: "sn", label: "S/N" },
  { id: "posicion", label: "Posición de la ONT (F/S/P/ONT ID)" },
  { id: "plan", label: "Plan contratado" },
  { id: "modelo", label: "Modelo de la ONT" },
  { id: "megas", label: "Megas de subida/bajada" },
  { id: "modo", label: "Modo ONT (bridge / router)" },
  { id: "telefonia", label: "Tipo de telefonía" },
  { id: "dns", label: "Todos los Dn´s" },
  { id: "tipoIp", label: "IP fija o dinámica" },
  { id: "ips", label: "IP's fijas" },
  { id: "vlanUDatos", label: "VLAN´s de usuario Datos" },
  { id: "vlanSDatos", label: "VLAN´s de servicio Datos" },
  { id: "vlanUVoz", label: "VLAN´s de usuario voz" },
  { id: "vlanSVoz", label: "VLAN´s de servicio voz" },
  { id: "vlanUVideo", label: "VLAN´s usuario Video" },
  { id: "vlanSVideo", label: "VLAN´s servicio Video" },
  { id: "vlanTag", label: "VLAN tag o untag" },
];

export const emptyMesaAyudaOntData: MesaAyudaOntData = {
  cuenta: "",
  titular: "",
  segmento: "IV",
  sn: "",
  posicion: "",
  plan: "",
  modelo: "",
  megas: "",
  modo: "",
  telefonia: "",
  dns: "",
  tipoIp: "",
  ips: "",
  vlanUDatos: "",
  vlanSDatos: "",
  vlanUVoz: "",
  vlanSVoz: "",
  vlanUVideo: "N/A",
  vlanSVideo: "N/A",
  vlanTag: "",
};

function extract(text: string, regex: RegExp) {
  return text.match(regex)?.[1]?.trim() || "";
}

export function parseMesaAyudaOntText(text: string): Partial<MesaAyudaOntData> {
  const result: Partial<MesaAyudaOntData> = {};
  const assign = (id: keyof MesaAyudaOntData, value: string) => {
    const clean = String(value || "").trim();
    if (clean) result[id] = clean;
  };

  assign("cuenta", extract(text, /CUENTA\s+(\d+)/i));
  assign("titular", extract(text, /NOMBRE\s+([^\n\r]+)/i));
  assign("sn", extract(text, /N[°º]\s*SERIE\s+([A-Z0-9-]+)/i));
  assign("posicion", extract(text, /FRAME\/SLOT\/PUERTO\/ONT\s*ID\s+([\d/]+)/i));
  assign("modelo", extract(text, /MODELO\s+([A-Z0-9-]+)/i));

  const vasProfile = extract(text, /VAS\s+PROFILE\s+([^\n\r]+)/i);
  if (vasProfile.toUpperCase().includes("3D")) assign("modo", "Router");
  else if (vasProfile.toLowerCase().includes("2s")) assign("modo", "Bridge");

  let svDatos = "";
  let uvDatos = "";
  let svVoz = "";
  let uvVoz = "";
  let svVideo = "";
  let uvVideo = "";
  let megas = "";
  let tipoIp = "";

  text.split("\n").forEach((line) => {
    const match = line.trim().match(/^(\d+)\s+(\d+)\s+(\S+)\s+(\S+)/);
    if (!match) return;

    const [, sVlan, uVlan, rawPBajada, rawPSubida] = match;
    const pBajada = rawPBajada.toUpperCase();
    const pSubida = rawPSubida.toUpperCase();

    if (
      pBajada.includes("HSI") ||
      pBajada.includes("INTERNET") ||
      pBajada.includes("DATA")
    ) {
      svDatos = sVlan;
      uvDatos = uVlan;

      const valBajada = pBajada.match(/(\d+)/);
      const valSubida = pSubida.match(/(\d+)/);
      if (valSubida && valBajada) megas = `${valSubida[1]} / ${valBajada[1]}`;

      const lastDigit = sVlan.slice(-1);
      if (lastDigit === "2") tipoIp = "NAT";
      else if (lastDigit === "5") tipoIp = "Dinámica";
      else if (lastDigit === "4") tipoIp = "Fija";
    }

    if (
      pBajada.includes("VOIP") ||
      pBajada.includes("VOZ") ||
      pSubida.includes("VOIP") ||
      pSubida.includes("VOZ")
    ) {
      svVoz = sVlan;
      uvVoz = uVlan;
    }

    if (
      sVlan.slice(-1) === "6" ||
      pBajada.includes("IPTV") ||
      pSubida.includes("IPTV") ||
      pBajada.includes("VIDEO") ||
      pSubida.includes("VIDEO")
    ) {
      svVideo = sVlan;
      uvVideo = uVlan;
    }
  });

  assign("vlanSDatos", svDatos);
  assign("vlanUDatos", uvDatos);
  assign("vlanSVoz", svVoz);
  assign("vlanUVoz", uvVoz);
  assign("vlanSVideo", svVideo || "N/A");
  assign("vlanUVideo", uvVideo || "N/A");
  assign("megas", megas);
  assign("tipoIp", tipoIp);

  return result;
}

export function buildMesaAyudaOntText(data: MesaAyudaOntData) {
  return [
    `Cuenta: ${data.cuenta}`,
    `Razón social/Titular: ${data.titular}`,
    `Segmento: ${data.segmento || "IV"}`,
    `S/N: ${data.sn}`,
    `Posición de la ONT (F/S/P/ONT ID): ${data.posicion}`,
    `Plan contratado: ${data.plan}`,
    `Modelo de la ONT: ${data.modelo}`,
    `Megas de subida/bajada: ${data.megas}`,
    `Modo ONT (bridge / router) : ${data.modo}`,
    `Tipo de telefonía: ${data.telefonia}`,
    `Todos los Dn´s: ${data.dns}`,
    `IP fija o dinámica: ${data.tipoIp}`,
    `IP's fijas: ${data.ips}`,
    `VLAN´s de usuario Datos: ${data.vlanUDatos}`,
    `VLAN´s de servicio Datos: ${data.vlanSDatos}`,
    `VLAN´s de usuario voz: ${data.vlanUVoz}`,
    `VLAN´s de servicio voz: ${data.vlanSVoz}`,
    `VLAN´s usuario Video: ${data.vlanUVideo || "N/A"}`,
    `VLAN´s servicio Video: ${data.vlanSVideo || "N/A"}`,
    `VLAN tag o untag: ${data.vlanTag}`,
  ].join("\n");
}
