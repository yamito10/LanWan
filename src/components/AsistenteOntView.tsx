import { BookOpen, ClipboardPaste, Copy, PencilLine, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Card } from "./Card";
import { OntCheck } from "./asistenteOnt/OntCheck";
import { OntModal } from "./asistenteOnt/OntModal";
import { PasteButton, type EstadoPegado } from "./asistenteOnt/PasteButton";
import { ScriptEditor } from "./asistenteOnt/ScriptEditor";
import {
  RANGO,
  analizarPerfiles,
  esLineaNat8,
  estadoPotencia,
  leerPotencia,
  leerRxDeTexto,
  sugerirPotencia,
  type EstadoPotencia,
  type OntAnalisis,
} from "../lib/asistenteOnt";
import { armarScript, cargarScripts, faltantes, guardarScripts, type OntScript } from "../lib/asistenteOntScripts";

type Slot = "perfiles" | "vlan";
type Pegado = Record<Slot, string>;

interface Cliente {
  pegado: Pegado;
  sn: string;
  modo: string;
  ip: string;
  vlan: string;
  modelo?: string;
  potencia: number | null;
  potManual?: boolean;
  snManual?: boolean;
  modoManual?: boolean;
  ipManual?: boolean;
}

// potencia: null = automática (leída del texto pegado); texto = escrita a mano
interface Borrador {
  pegado: Pegado;
  potencia: string | null;
  sn: string | null;
  modo: string | null;
  ip: string | null;
}

interface Copiado {
  id: string;
  nombre: string;
  texto: string;
  falta: string[];
}

const SIN_PEGAR: Pegado = { perfiles: "", vlan: "" };
const VACIO: Cliente = { pegado: SIN_PEGAR, sn: "", modo: "", ip: "", vlan: "", potencia: null };
const BORRADOR: Borrador = { pegado: SIN_PEGAR, potencia: null, sn: null, modo: null, ip: null };
const unir = (p: Pegado) => [p.perfiles, p.vlan].filter(Boolean).join("\n\n");

// El cliente en atención sobrevive al cambiar de módulo (solo en esta pestaña).
const CLAVE_CLIENTE = "lanwan-asistente-ont-cliente-v1";

function almacen(tipo: "local" | "session"): Storage | undefined {
  try {
    return tipo === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return undefined;
  }
}

function cargarCliente(): Cliente {
  try {
    const c = JSON.parse(almacen("session")?.getItem(CLAVE_CLIENTE) || "null") as Cliente | null;
    if (c && typeof c === "object" && c.pegado && typeof c.sn === "string") return { ...VACIO, ...c };
  } catch {
    // dato dañado o almacenamiento bloqueado: se empieza vacío
  }
  return VACIO;
}

function guardarCliente(cliente: Cliente) {
  try {
    const s = almacen("session");
    if (cliente === VACIO) s?.removeItem(CLAVE_CLIENTE);
    else s?.setItem(CLAVE_CLIENTE, JSON.stringify(cliente));
  } catch {
    // sin almacenamiento: el cliente solo vive mientras el módulo está abierto
  }
}

async function copiarTexto(texto: string) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    const t = document.createElement("textarea");
    t.value = texto;
    t.style.position = "fixed";
    t.style.opacity = "0";
    document.body.appendChild(t);
    t.select();
    const ok = document.execCommand("copy");
    t.remove();
    return ok;
  }
}

const trazo = {
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round",
  strokeLinejoin: "round",
  strokeWidth: 1.8,
} as const;

const ICONO_PERFILES = (
  <>
    <rect height="16" rx="2.5" width="13" x="5.5" y="4.5" />
    <path d="M9.5 4.5V3.6c0-.6.4-1.1 1-1.1h3c.6 0 1 .5 1 1.1v.9M9 10h6M9 13.5h6M9 17h3.5" />
  </>
);
const ICONO_VLAN = (
  <>
    <rect height="15" rx="2.5" width="17" x="3.5" y="4.5" />
    <path d="M3.5 9.5h17M3.5 14.5h17M10 4.5v15" />
  </>
);

const ICONOS: Record<string, ReactNode> = {
  sin: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M4 12h16M12 4c2.6 2.6 2.6 13.4 0 16M12 4c-2.6 2.6-2.6 13.4 0 16" />
      <path d="M5 5l14 14" />
    </>
  ),
  lenta: (
    <>
      <path d="M4 16.5a8 8 0 1 1 16 0" />
      <path d="M12 16.5L8.5 12" />
    </>
  ),
  inter: <path d="M2.5 12h4l2-5 3 10 3-8 2 3h5" />,
  fo_no: (
    <>
      <path d="M4 11.5L12 5l8 6.5V20H4z" strokeDasharray="2.6 2.4" />
      <path d="M3 21L21 3" />
    </>
  ),
  fo_si: (
    <>
      <path d="M4 11.5L12 5l8 6.5V20H4z" />
      <circle cx="12" cy="14.5" fill="#6ee7b7" r="2.2" stroke="none" />
    </>
  ),
  otro: (
    <>
      <path d="M6 3.5h8l4 4v13H6z" />
      <path d="M14 3.5v4h4M9 12h6M9 15.5h6" />
    </>
  ),
  masiva: (
    <>
      <circle cx="12" cy="11" r="1.8" />
      <path d="M12 13v7M8 6.5a6 6 0 0 0 0 9M16 6.5a6 6 0 0 1 0 9M5 4a9.8 9.8 0 0 0 0 14M19 4a9.8 9.8 0 0 1 0 14" />
    </>
  ),
};

const fichaEstilo: Record<EstadoPotencia, string> = {
  none: "border-[1.5px] border-dashed border-[#a5a6ff] bg-white/35",
  ok: "border-[1.5px] border-[#10b981]/70 bg-[#dff5ea]/75",
  bad: "border-[1.5px] border-[#ba1a1a]/45 bg-[#ffdad6]/70",
  warn: "border-[1.5px] border-[#d97706]/60 bg-[#fff8eb]/85",
};

const subEstilo: Record<EstadoPotencia, string> = {
  none: "text-[#767586]",
  ok: "text-[#047857]",
  bad: "text-[#ba1a1a]",
  warn: "text-[#8a5208]",
};

function Opcion({ activa, children, onClick }: { activa: boolean; children: ReactNode; onClick: () => void }) {
  return (
    <button
      aria-pressed={activa}
      className={[
        "inline-flex min-h-9 items-center gap-1.5 rounded-full text-sm font-black transition",
        activa
          ? "border-2 border-[#10b981] bg-[#dff5ea] pl-1.5 pr-3.5 text-[#065f46]"
          : "glass-chip px-4 text-[#464554] hover:text-[#2f2ebe]",
      ].join(" ")}
      onClick={onClick}
      type="button"
    >
      {activa ? <OntCheck estado="ok" firma={String(children)} size={20} /> : null}
      {children}
    </button>
  );
}

export function AsistenteOntView({ onToast }: { onToast: (message: string) => void }) {
  const [cliente, setCliente] = useState<Cliente>(cargarCliente);
  const [modal, setModal] = useState<"datos" | "guia" | "scripts" | null>(null);
  const [b, setB] = useState<Borrador>(BORRADOR);
  const [copiado, setCopiado] = useState<Copiado | null>(null);
  const [scripts, setScripts] = useState<OntScript[]>(() => cargarScripts(almacen("local")));

  useEffect(() => {
    guardarCliente(cliente);
  }, [cliente]);

  useEffect(() => {
    if (!copiado) return undefined;
    const t = window.setTimeout(() => setCopiado((c) => (c ? { ...c, id: "" } : c)), 1800);
    return () => window.clearTimeout(t);
  }, [copiado]);

  const det = useMemo(() => analizarPerfiles(unir(b.pegado)), [b.pegado]);
  const detP = useMemo(() => analizarPerfiles(b.pegado.perfiles), [b.pegado.perfiles]);
  const detV = useMemo(() => analizarPerfiles(b.pegado.vlan), [b.pegado.vlan]);
  const efectivo = {
    sn: b.sn ?? det.sn,
    modo: b.modo ?? det.modo,
    ip: b.ip ?? det.ip,
  };
  const potAuto = b.potencia == null && det.rx != null;
  const valorPot = b.potencia ?? (det.rx != null ? String(det.rx) : "");
  const pot = leerPotencia(valorPot);
  const estPot = estadoPotencia(pot);
  const irreal = estPot === "warn";
  const sugerida = sugerirPotencia(pot);

  const abrirDatos = () => {
    setB({
      ...BORRADOR,
      pegado: cliente.pegado || SIN_PEGAR,
      potencia: cliente.potManual ? (cliente.potencia == null ? "" : String(cliente.potencia)) : null,
      sn: cliente.snManual ? cliente.sn : null,
      modo: cliente.modoManual ? cliente.modo : null,
      ip: cliente.ipManual ? cliente.ip : null,
    });
    setModal("datos");
  };

  const guardar = () => {
    if (irreal) return;
    setCliente({
      pegado: b.pegado,
      sn: efectivo.sn.trim().toUpperCase(),
      modo: efectivo.modo,
      ip: efectivo.ip,
      vlan: det.vlan,
      modelo: det.modelo,
      potencia: pot,
      potManual: b.potencia != null,
      snManual: b.sn != null,
      modoManual: b.modo != null,
      ipManual: b.ip != null,
    });
    setModal(null);
    onToast("Datos guardados. Ya puedes copiar los scripts.");
  };

  // Pegar con un botón: reemplaza lo de ese botón. Si lo copiado solo trae la potencia
  // (ONU Optical Module Info), se agrega a lo ya pegado para no perder los perfiles.
  const pegar = (slot: Slot, t: string) =>
    setB((prev) => {
      const antes = prev.pegado[slot];
      const solo = analizarPerfiles(t);
      const soloPotencia = antes && solo.rx != null && !solo.modo && !solo.sn && !solo.vlans.length;
      const pegado = { ...prev.pegado, [slot]: soloPotencia ? `${antes}\n\n${t}` : t };
      return {
        ...prev,
        pegado,
        sn: null,
        modo: null,
        ip: null,
        potencia: leerRxDeTexto(unir(pegado)) != null ? null : prev.potencia,
      };
    });
  const quitar = (slot: Slot) =>
    setB((prev) => ({ ...prev, pegado: { ...prev.pegado, [slot]: "" }, sn: null, modo: null, ip: null }));

  const textoVlan = (d: OntAnalisis) =>
    d.vlan
      ? `${d.tablaVlan ? "User VLAN 400 → " : "VLAN "}${d.vlan}`
      : `${d.vlans.length} VLAN, ${d.tablaVlan ? "sin User VLAN 400" : "sin VLAN de internet"}`;

  const infoPerfiles = ((): { estado: EstadoPegado; etiqueta: string; detalle: string } => {
    if (!b.pegado.perfiles) {
      return { estado: "none", etiqueta: "Pegar perfiles", detalle: "Copia la ficha del cliente y da clic aquí" };
    }
    const partes = [detP.modo && `Modo ${detP.modo}`, detP.sn && `SN ${detP.sn}`, detP.rx != null && `Rx ${detP.rx} dBm`].filter(
      Boolean,
    );
    if (partes.length) {
      return {
        estado: "ok",
        etiqueta: "Perfiles pegados",
        detalle: partes.join(" · ") + (detP.vlans.length ? " · incluye VLAN" : ""),
      };
    }
    if (detP.vlans.length) {
      return { estado: "warn", etiqueta: "Esto parece la tabla de VLAN", detalle: "Se usa igual. Para los perfiles copia la ficha." };
    }
    return { estado: "warn", etiqueta: "No se reconocieron perfiles", detalle: "Revisa lo copiado o elige los datos a mano" };
  })();

  const infoVlan = ((): { estado: EstadoPegado; etiqueta: string; detalle: string } => {
    if (!b.pegado.vlan) {
      if (detP.vlans.length) {
        return {
          estado: "ok",
          etiqueta: "VLAN incluida en los perfiles",
          detalle: `${textoVlan(detP)} · clic para pegar otra tabla`,
        };
      }
      return { estado: "none", etiqueta: "Pegar VLAN", detalle: "Copia la tabla Service VLAN / User VLAN y da clic aquí" };
    }
    if (detV.vlans.length) return { estado: "ok", etiqueta: "VLAN pegada", detalle: textoVlan(detV) };
    if (detV.modo || detV.sn) {
      return { estado: "warn", etiqueta: "Esto parece la ficha de perfiles", detalle: "Se usa igual. Para la VLAN copia la tabla." };
    }
    return { estado: "warn", etiqueta: "No se encontraron VLANs", detalle: "Revisa lo copiado o elige el tipo de IP a mano" };
  })();

  const notaModo = b.modo
    ? "Elegido a mano"
    : det.nce
      ? det.modoEv
      : det.modo
        ? `Detectado por ${det.modo === "Router" ? (det.ipPor3S ? "3S" : "3D") : "2S"}`
        : det.modoEv || "Busca 3D, 3S o 2S en el perfil";

  const notaIp = (() => {
    if (b.ip) return "Elegido a mano";
    if (det.ipPor3S) return `3S en VAS PROFILE: IP fija configurada en la ONT${det.vlan ? ` · Service VLAN ${det.vlan}` : ""}`;
    const regla8 = det.ipRegla === "8" ? " (LINE PROFILE IFPD: 8 = NAT)" : "";
    if (det.formato === "ficha" || det.tablaVlan) {
      if (det.vlan && det.ip) return `Service VLAN ${det.vlan} (User VLAN 400) termina en ${det.vlan.slice(-1)}${regla8}`;
      if (det.vlan) {
        return `Service VLAN ${det.vlan} (User VLAN 400) no termina en ${esLineaNat8(det.lineProfile) ? "2, 5, 4 u 8" : "2, 5 o 4"}: elige a mano`;
      }
      return det.vlans.length
        ? "No se encontró la User VLAN 400: elige a mano"
        : "Pega la tabla Service VLAN / User VLAN con el botón VLAN";
    }
    if (det.vlan) return `VLAN ID ${det.vlan} termina en ${det.vlan.slice(-1)}${regla8}`;
    return det.vlans.length
      ? "La VLAN de internet no termina en 2, 5 o 4: elige a mano"
      : "Pega la tabla de VLAN con el botón VLAN";
  })();

  const nuevoCliente = () => {
    setCliente(VACIO);
    setB(BORRADOR);
    setCopiado(null);
    onToast("Listo para un nuevo cliente.");
  };

  const guardarListaScripts = (lista: OntScript[]) => {
    setScripts(lista);
    const ok = guardarScripts(almacen("local"), lista);
    setModal(null);
    onToast(
      ok
        ? "Scripts guardados en este navegador."
        : "Scripts actualizados solo por ahora: este navegador no permite guardarlos.",
    );
  };

  const usarScript = async (s: OntScript) => {
    // Siempre se copia; si falta algún dato solo se avisa cuál quedó vacío
    const falta = faltantes(s.texto, cliente);
    const texto = armarScript(s.texto, cliente);
    const ok = await copiarTexto(texto);
    if (!ok) {
      onToast("No se pudo copiar el script.");
      return;
    }
    setCopiado({ id: s.id, nombre: s.nombre, texto, falta });
    onToast(falta.length ? `${s.nombre}: copiado. Sin capturar: ${falta.join(", ")}.` : `${s.nombre}: copiado.`);
  };

  const fichas: Array<{ k: string; v: string; sub?: string; est: EstadoPotencia; mono?: boolean }> = [
    { k: "SN de la ONT", v: cliente.sn, sub: cliente.modelo, est: cliente.sn ? "ok" : "none", mono: true },
    { k: "Modo", v: cliente.modo, est: cliente.modo ? "ok" : "none" },
    {
      k: "Tipo de IP",
      v: cliente.ip ? `IP ${cliente.ip}` : "",
      sub: cliente.vlan ? `VLAN ${cliente.vlan}` : "",
      est: cliente.ip ? "ok" : "none",
    },
    {
      k: "Potencia",
      v: cliente.potencia == null ? "" : `${cliente.potencia} dBm`,
      sub:
        cliente.potencia == null ? "" : estadoPotencia(cliente.potencia) === "ok" ? "Dentro de rango" : "Fuera de rango",
      est: estadoPotencia(cliente.potencia),
    },
  ];
  const hayDatos = fichas.some((f) => f.v);
  const listos = fichas.filter((f) => f.v).length;

  const mensajePotencia =
    estPot === "ok"
      ? "Dentro de rango"
      : estPot === "bad"
        ? `Fuera de rango (${RANGO.min} a ${RANGO.max} dBm)`
        : irreal
          ? `Potencia irreal: una ONT no mide ${pot} dBm. Revisa el punto decimal.`
          : `Rango válido: ${RANGO.min} a ${RANGO.max} dBm`;

  const estiloPotencia: Record<EstadoPotencia, string> = {
    none: "",
    ok: "shadow-[inset_0_0_0_2px_#10b981]!",
    bad: "shadow-[inset_0_0_0_2px_#ba1a1a]!",
    warn: "bg-[#fff8eb]! shadow-[inset_0_0_0_2px_#d97706]!",
  };

  return (
    <div className="view-fade-in grid gap-6" data-view="asistente-ont">
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-black uppercase tracking-[0.18em] text-[#4648d4]">Asistente ONT</p>
            <h3 className="mt-1 flex flex-wrap items-center gap-3 text-xl font-black text-[#1c1b1b]">
              Cliente en atención
              <Badge variant={listos === 4 ? "success" : listos ? "primary" : "neutral"}>
                {listos === 4 ? "Completo" : `${listos} de 4 datos`}
              </Badge>
            </h3>
            <p className="mt-2 max-w-2xl text-xs font-medium leading-relaxed text-[#464554]">
              Pega la ficha de la NCE: se detecta el modo (3D, 3S o 2S), el tipo de IP por la VLAN y la potencia Rx. Con eso
              se rellenan los scripts del reporte.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 xl:shrink-0 xl:justify-end">
            <Button onClick={() => setModal("guia")} variant="secondary">
              <BookOpen className="h-4 w-4" />
              Guía rápida
            </Button>
            {hayDatos ? (
              <Button onClick={nuevoCliente} variant="secondary">
                <RotateCcw className="h-4 w-4" />
                Nuevo cliente
              </Button>
            ) : null}
            <Button id="ont-abrir-datos" onClick={abrirDatos}>
              {hayDatos ? <PencilLine className="h-4 w-4" /> : <ClipboardPaste className="h-4 w-4" />}
              {hayDatos ? "Editar datos" : "Pegar perfiles de la ONT"}
            </Button>
          </div>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" data-ont-fichas>
          {fichas.map((f) => (
            <div
              className={`flex items-start gap-3 rounded-2xl p-4 transition duration-300 ${fichaEstilo[f.est]}`}
              data-ficha={f.k}
              data-estado={f.est}
              key={f.k}
            >
              <OntCheck estado={f.est} firma={f.v} size={26} />
              <div className="min-w-0">
                <p className="text-[11px] font-black uppercase tracking-wider text-[#464554]">{f.k}</p>
                <p
                  className={[
                    "mt-0.5 [overflow-wrap:anywhere]",
                    f.v ? (f.mono ? "pt-0.5 font-mono text-[15px] font-semibold" : "text-lg font-black") : "text-base font-bold text-[#9a98ad]",
                  ].join(" ")}
                >
                  {f.v || "Sin capturar"}
                </p>
                {f.sub ? <p className={`text-xs font-bold ${subEstilo[f.est === "none" ? "none" : f.est]}`}>{f.sub}</p> : null}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="glass-head flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.18em] text-[#4648d4]">Reporte</p>
            <h3 className="text-lg font-black text-[#1c1b1b]">Scripts</h3>
            <p className="mt-0.5 text-xs font-medium text-[#464554]">
              Un clic copia el script con los datos capturados. Después solo pégalo en la herramienta de reportes.
            </p>
          </div>
          <Button className="shrink-0" onClick={() => setModal("scripts")} variant="secondary">
            <PencilLine className="h-4 w-4" />
            Editar scripts
          </Button>
        </div>

        <div className="grid gap-3 p-5 md:grid-cols-2 2xl:grid-cols-3" data-ont-scripts>
          {scripts.map((s) => {
            const recien = copiado?.id === s.id;
            return (
              <button
                className={[
                  "group flex items-center gap-4 rounded-2xl p-4 text-left transition duration-200 active:scale-[0.98]",
                  recien ? "border-[1.5px] border-[#10b981] bg-[#dff5ea]/85" : "glass-row hover:-translate-y-0.5",
                ].join(" ")}
                data-script={s.id}
                key={s.id}
                onClick={() => void usarScript(s)}
                type="button"
              >
                <span
                  aria-hidden="true"
                  className={`grid h-12 w-12 shrink-0 place-items-center rounded-[14px] ${
                    recien ? "" : "bg-gradient-to-br from-[#2f2ebe] to-[#07006c] text-[#c0c1ff] shadow-[0_8px_16px_rgba(47,46,190,0.25)]"
                  }`}
                >
                  {recien ? (
                    <OntCheck estado="ok" firma={s.id} size={30} />
                  ) : (
                    <svg className="h-7 w-7" viewBox="0 0 24 24" {...trazo}>
                      {ICONOS[s.id] || ICONOS.otro}
                    </svg>
                  )}
                </span>
                <span className="grid min-w-0">
                  <span className="text-base font-black text-[#1c1b1b] group-hover:text-[#2f2ebe]">{s.nombre}</span>
                  <span className={`text-xs font-bold ${recien ? "text-[#047857]" : "text-[#767586]"}`}>
                    {recien ? "Copiado al portapapeles" : "Clic para copiar"}
                  </span>
                </span>
                <Copy className="ml-auto h-4 w-4 shrink-0 text-[#a5a6ff] transition group-hover:text-[#4648d4]" />
              </button>
            );
          })}
        </div>

        {copiado ? (
          <div className="glass-foot p-5" data-ont-ultimo>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-black uppercase tracking-wider text-[#464554]">
                Último copiado: <span className="text-[#2f2ebe]">{copiado.nombre}</span>
              </p>
              {copiado.falta.length ? (
                <Badge variant="warning">Sin capturar: {copiado.falta.join(", ")}</Badge>
              ) : (
                <Badge variant="success">Datos completos</Badge>
              )}
            </div>
            <p className="glass-code mt-2 select-all rounded-2xl px-4 py-3 text-sm font-medium leading-relaxed text-[#1c1b1b]">
              {copiado.texto}
            </p>
          </div>
        ) : null}
      </Card>

      {modal === "datos" ? (
        <OntModal
          ancho={720}
          onCerrar={() => setModal(null)}
          pie={
            <>
              <Button onClick={() => setModal(null)} variant="secondary">
                Cancelar
              </Button>
              <Button disabled={irreal} id="ont-guardar" onClick={guardar} title={irreal ? "Corrige la potencia para guardar" : undefined}>
                Guardar datos
              </Button>
            </>
          }
          titulo="Datos de la ONT"
        >
          <div>
            <p className="text-[11px] font-black uppercase tracking-wider text-[#464554]">Pegar desde la NCE</p>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <PasteButton
                autoFocus
                icono={ICONO_PERFILES}
                id="pegar-perfiles"
                onPegar={(t) => pegar("perfiles", t)}
                onQuitar={() => quitar("perfiles")}
                texto={b.pegado.perfiles}
                {...infoPerfiles}
              />
              <PasteButton
                icono={ICONO_VLAN}
                id="pegar-vlan"
                onPegar={(t) => pegar("vlan", t)}
                onQuitar={() => quitar("vlan")}
                texto={b.pegado.vlan}
                {...infoVlan}
              />
            </div>
            <p className="mt-2 text-xs font-medium text-[#767586]">
              Copia el texto en la NCE y da clic en el botón: se pega solo. También puedes seleccionar el botón y presionar
              Ctrl+V.
            </p>
          </div>

          {det.nce ? (
            <div className="ont-fade-in flex flex-wrap gap-2" data-ont-leido>
              {det.modelo ? <Leido etiqueta="Equipo" valor={det.modelo} /> : null}
              {det.puerto ? <Leido etiqueta={det.formato === "ficha" ? "F/S/P/ONT" : "F/S/P/ONU"} valor={det.puerto} /> : null}
              {det.cuenta ? <Leido etiqueta="Cuenta" valor={det.cuenta} /> : null}
              {det.olt ? <Leido etiqueta="OLT" valor={det.olt} /> : null}
              {det.estado ? (
                <Leido
                  etiqueta="Estado"
                  tono={/online/i.test(det.estado) ? "on" : /offline/i.test(det.estado) ? "off" : undefined}
                  valor={det.estado}
                />
              ) : null}
            </div>
          ) : null}

          <div className="grid gap-3 rounded-2xl border border-[#a5a6ff]/50 bg-[#e1e0ff]/45 p-4">
            <div className="grid items-center gap-2 sm:grid-cols-[56px_auto_minmax(0,1fr)] sm:gap-3">
              <span className="text-sm font-black">Modo</span>
              <div className="flex flex-wrap gap-1.5" data-ont-modo>
                {["Router", "Bridge"].map((o) => (
                  <Opcion activa={efectivo.modo === o} key={o} onClick={() => setB({ ...b, modo: o })}>
                    {o}
                  </Opcion>
                ))}
              </div>
              <span className="text-xs font-semibold text-[#464554]" data-ont-nota-modo>
                {notaModo}
              </span>
            </div>
            <div className="grid items-center gap-2 sm:grid-cols-[56px_auto_minmax(0,1fr)] sm:gap-3">
              <span className="text-sm font-black">IP</span>
              <div className="flex flex-wrap gap-1.5" data-ont-ip>
                {["NAT", "Dinámica", "Fija"].map((o) => (
                  <Opcion activa={efectivo.ip === o} key={o} onClick={() => setB({ ...b, ip: o })}>
                    {o}
                  </Opcion>
                ))}
              </div>
              <span className="text-xs font-semibold text-[#464554]" data-ont-nota-ip>
                {notaIp}
              </span>
            </div>
            {det.vlans.length > 1 || (det.vlans.length && !det.ip) ? (
              <p className="font-mono text-xs text-[#464554]" data-ont-vlans>
                {det.formato === "ficha" || det.tablaVlan ? "Service VLAN" : "VLAN ID"}:{" "}
                {det.vlans
                  .map(
                    (v) =>
                      `${v.vlan}${v.userVlan ? ` (User ${v.userVlan})` : ""}${v.servicio ? ` ${v.servicio}` : ""}${
                        v.vlan === det.vlan ? " ✓" : ""
                      }`,
                  )
                  .join(" · ")}
              </p>
            ) : null}
          </div>

          <div className="grid items-start gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-[11px] font-black uppercase tracking-wider text-[#464554]">SN de la ONT</span>
              <input
                autoComplete="off"
                className="field field-strong mt-2 h-11 font-mono"
                id="ont-sn"
                onChange={(event) => setB({ ...b, sn: event.target.value })}
                placeholder="HWTC1A2B3C4D"
                spellCheck={false}
                value={efectivo.sn}
              />
            </label>
            <div>
              <label className="text-[11px] font-black uppercase tracking-wider text-[#464554]" htmlFor="ont-pot">
                Potencia de la ONT
              </label>
              <div className="mt-2 flex items-center gap-3" data-ont-potencia={estPot}>
                <div className="w-32 shrink-0">
                  <input
                    autoComplete="off"
                    className={`field h-11 text-center font-mono text-lg font-semibold ${estiloPotencia[estPot]}`}
                    id="ont-pot"
                    inputMode="decimal"
                    onChange={(event) => setB({ ...b, potencia: event.target.value })}
                    placeholder="-23"
                    value={valorPot}
                  />
                </div>
                <span className="text-sm font-black text-[#767586]">dBm</span>
                <OntCheck estado={estPot} size={28} />
              </div>
              <p
                aria-live="polite"
                className={`mt-1.5 text-xs ${estPot === "none" ? "font-medium text-[#767586]" : `font-black ${subEstilo[estPot]}`}`}
                data-ont-pot-msg
              >
                {mensajePotencia}
              </p>
              {irreal && sugerida != null ? (
                <button
                  className="ont-fade-in mt-2 inline-flex min-h-9 items-center rounded-xl border-[1.5px] border-[#f0b44c] bg-[#fff8eb] px-3 text-sm font-black text-[#8a5208] transition hover:border-[#d97706]"
                  data-ont-sugerir
                  onClick={() => setB({ ...b, potencia: String(sugerida) })}
                  type="button"
                >
                  ¿Quisiste decir {sugerida} dBm? Usar
                </button>
              ) : null}
              {irreal ? <p className="mt-1.5 text-xs font-semibold text-[#8a5208]">No se puede guardar hasta corregirla.</p> : null}
              <p className="mt-1.5 text-xs font-medium text-[#767586]">
                {potAuto ? (
                  "Leída de ONU Optical Module Info"
                ) : b.potencia != null && det.rx != null ? (
                  <button
                    className="font-black text-[#4648d4] underline underline-offset-2"
                    onClick={() => setB({ ...b, potencia: null })}
                    type="button"
                  >
                    Usar la leída de la NCE ({det.rx} dBm)
                  </button>
                ) : (
                  "Escríbela, o copia ONU Optical Module Info y da clic en Pegar perfiles"
                )}
              </p>
            </div>
          </div>
        </OntModal>
      ) : null}

      {modal === "scripts" ? (
        <ScriptEditor cliente={cliente} onCerrar={() => setModal(null)} onGuardar={guardarListaScripts} scripts={scripts} />
      ) : null}

      {modal === "guia" ? (
        <OntModal ancho={560} onCerrar={() => setModal(null)} titulo="Guía rápida">
          <table className="w-full border-collapse text-sm">
            <tbody>
              {[
                ["3D en el perfil", "Modo Router"],
                ["3S en el perfil", "Modo Router e IP fija (configurada en la ONT)"],
                ["2S en el perfil", "Modo Bridge"],
                ["VLAN termina en 2", "IP NAT"],
                ["VLAN termina en 5", "IP dinámica"],
                ["VLAN termina en 4", "IP fija"],
                ["VLAN termina en 8 (solo con LINE PROFILE EC_IU_IFPD_T-3_V-4_C_A_M)", "IP NAT"],
                ["Potencia de la ONT", "Válida de −27 a −7 dBm"],
                ["Potencia menor a −50 dBm", "Irreal: revisa el punto decimal (no deja guardar)"],
                ["Rx Optical Power", "Se lee de ONU Optical Module Info"],
              ].map(([regla, significa]) => (
                <tr className="border-b border-[#a5a6ff]/40 last:border-0" key={regla}>
                  <th className="py-3 pr-4 text-left font-semibold text-[#464554]">{regla}</th>
                  <td className="py-3 text-left font-black text-[#1c1b1b]">{significa}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="glass-soft rounded-2xl p-4 text-xs font-medium leading-relaxed text-[#464554]">
            El 3D / 3S / 2S se lee en VAS PROFILE. Con 2S la IP fija, si la hay, se configura en el equipo del cliente. La VLAN es
            la Service VLAN de la fila con User VLAN 400 (ej. 184 400 → 184 termina en 4 = IP fija); las demás filas (voz,
            gestión, otras) no cuentan. Si algo no se detecta, elígelo a mano en el modal de datos.
          </p>
        </OntModal>
      ) : null}
    </div>
  );
}

function Leido({ etiqueta, valor, tono }: { etiqueta: string; valor: string; tono?: "on" | "off" }) {
  const estilo =
    tono === "on"
      ? "border-[#10b981]/60 bg-[#dff5ea]/80"
      : tono === "off"
        ? "border-[#ba1a1a]/40 bg-[#ffdad6]/70"
        : "border-[#a5a6ff]/60 bg-white/60";
  return (
    <span className={`rounded-lg border px-2.5 py-1 text-xs font-semibold text-[#464554] ${estilo}`}>
      {etiqueta} <b className="font-mono font-semibold text-[#1c1b1b]">{valor}</b>
    </span>
  );
}
