import { ArrowRight, CalendarCheck, Copy, Eraser } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Card } from "./Card";
import {
  buildDisponibilidad,
  describeFecha,
  type DisponibilidadData,
  emptyDisponibilidad,
  nextDay,
  TURNOS,
  VESPERTINO_DESDE,
} from "../lib/disponibilidad";

async function copyText(text: string) {
  if (!text.trim()) return false;

  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand("copy");
    document.body.removeChild(textarea);
    return copied;
  }
}

type TextField = "cuenta" | "folio" | "cluster" | "distrito";

const textFields: Array<{ id: TextField; label: string; mono?: boolean }> = [
  { id: "cuenta", label: "Cuenta", mono: true },
  { id: "folio", label: "Folio / OS", mono: true },
  { id: "cluster", label: "Clúster" },
  { id: "distrito", label: "Distrito" },
];

export function DisponibilidadView({ onToast }: { onToast: (message: string) => void }) {
  // Cada vez que se abre el menú se toma la fecha de hoy y el turno según la hora.
  const [data, setData] = useState<DisponibilidadData>(() => emptyDisponibilidad());
  const template = useMemo(() => buildDisponibilidad(data), [data]);
  const fechaInfo = describeFecha(data.fecha);

  function update<K extends keyof DisponibilidadData>(id: K, value: DisponibilidadData[K]) {
    setData((current) => ({ ...current, [id]: value }));
  }

  function goToNextDay() {
    setData((current) => ({ ...current, fecha: nextDay(current.fecha) }));
  }

  function clearAll() {
    setData(emptyDisponibilidad());
    onToast("Campos limpiados. Fecha y turno de ahora.");
  }

  async function copyTemplate() {
    const copied = await copyText(template);
    onToast(copied ? "Disponibilidad copiada." : "No pude copiar la plantilla.");
  }

  return (
    <div className="view-fade-in grid gap-6 xl:grid-cols-[440px_1fr]">
      <Card className="self-start p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-400">
              PL Disponibilidad
            </p>
            <h3 className="mt-1 text-xl font-black text-[#1c1b1b]">Datos de la solicitud</h3>
            <p className="mt-2 text-xs font-medium leading-relaxed text-[#464554]">
              La fecha y el turno se llenan solos: antes de las {VESPERTINO_DESDE}:00 es matutino y
              desde las {VESPERTINO_DESDE}:00 vespertino.
            </p>
          </div>
          <Badge variant="primary">{data.turno === "MATUTINO" ? "Matutino" : "Vespertino"}</Badge>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {textFields.map((field) => (
            <label className="block" key={field.id}>
              <span className="text-xs font-black tracking-wide text-[#464554]">{field.label}</span>
              <input
                className={`field mt-2 h-10 px-3.5 text-sm ${field.mono ? "font-mono" : ""}`}
                onChange={(event) => update(field.id, event.target.value)}
                value={data[field.id]}
              />
            </label>
          ))}

          <div className="sm:col-span-2">
            <label className="block" htmlFor="disponibilidad-fecha">
              <span className="flex items-center gap-2 text-xs font-black tracking-wide text-[#464554]">
                Fecha de disponibilidad
                {fechaInfo ? (
                  <span className="rounded-full bg-[#e1e0ff] px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-[#4648d4]">
                    {fechaInfo}
                  </span>
                ) : null}
              </span>
            </label>
            <div className="mt-2 flex gap-2">
              <input
                className="field h-10 min-w-0 flex-1 px-3.5 font-mono text-sm"
                id="disponibilidad-fecha"
                onChange={(event) => update("fecha", event.target.value)}
                placeholder="d/m/aaaa"
                value={data.fecha}
              />
              <button
                aria-label="Día siguiente"
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-2xl border border-[#c0c1ff] bg-[#e1e0ff] px-3.5 text-[#4648d4] transition hover:bg-[#c0c1ff] active:bg-[#b3b4f7] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#4648d4]/15"
                onClick={goToNextDay}
                title="Pasar al día siguiente"
                type="button"
              >
                <span className="text-[11px] font-black uppercase tracking-wider">Día siguiente</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
            {data.fecha.trim() && !fechaInfo ? (
              <p className="mt-2 text-xs font-bold text-[#7c4a03]">
                Fecha no reconocida; usa día/mes/año, por ejemplo 7/12/2026.
              </p>
            ) : null}
          </div>

          <div className="sm:col-span-2">
            <span className="text-xs font-black tracking-wide text-[#464554]">Turno</span>
            <div
              aria-label="Turno"
              className="mt-2 grid grid-cols-2 gap-1 rounded-2xl bg-[#f6f3f2] p-1 shadow-[inset_0_0_0_1px_rgba(199,196,215,0.35)]"
              role="radiogroup"
            >
              {TURNOS.map((turno) => {
                const active = data.turno === turno;
                return (
                  <button
                    aria-checked={active}
                    className={`h-9 rounded-xl transition ${
                      active
                        ? "bg-[#4648d4] text-[#ffffff] shadow-[0_6px_18px_rgba(70,72,212,0.24)]"
                        : "text-[#464554] hover:bg-white/80"
                    }`}
                    key={turno}
                    onClick={() => update("turno", turno)}
                    role="radio"
                    type="button"
                  >
                    <span className="text-sm font-black">
                      {turno === "MATUTINO" ? "Matutino" : "Vespertino"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-5">
          <Button className="w-full" onClick={clearAll} variant="secondary">
            <Eraser className="h-4 w-4" />
            Limpiar
          </Button>
        </div>
      </Card>

      <Card className="self-start overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-[#e5e2e1]/80 bg-white/45 px-5 py-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-400">Salida</p>
            <h3 className="text-lg font-black text-[#1c1b1b]">Plantilla de disponibilidad</h3>
          </div>
          <CalendarCheck className="h-5 w-5 text-[#4648d4]" />
        </div>
        <div className="p-5">
          <pre
            className="select-all whitespace-pre-wrap break-words rounded-2xl border border-[#e5e2e1] bg-white px-4 py-3 font-mono text-sm leading-relaxed text-[#0f766e]"
            data-testid="disponibilidad-output"
          >
            {template}
          </pre>
          <Button className="mt-4 w-full sm:w-auto" onClick={copyTemplate} variant="primary">
            <Copy className="h-4 w-4" />
            Copiar
          </Button>
        </div>
      </Card>
    </div>
  );
}
