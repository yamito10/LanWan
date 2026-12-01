import { Copy, Eraser, ScanText } from "lucide-react";
import { type ChangeEvent, useMemo, useState } from "react";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Card } from "./Card";
import {
  buildResumenCare,
  emptyResumenCareData,
  extractResumenCare,
  RESUMEN_CARE_EXTRACT_FIELDS,
  type ResumenCareData,
  type ResumenCareExtractField,
} from "../lib/resumenCare";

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

type FieldConfig = {
  id: keyof ResumenCareData;
  label: string;
  placeholder?: string;
  mono?: boolean;
  wide?: boolean;
};

const fields: FieldConfig[] = [
  { id: "cuenta", label: "Cuenta", mono: true },
  { id: "top", label: "TOP" },
  { id: "folioId", label: "Folio ID", placeholder: "PAQUETIZADA" },
  { id: "sucursal", label: "Sucursal" },
  { id: "folioSD", label: "Folio SD", mono: true },
  { id: "segmento", label: "Segmento" },
  { id: "razon", label: "Razón social", wide: true },
  { id: "falla", label: "Solicitud", wide: true },
  { id: "db", label: "DB", wide: true },
];

const extractLabels: Record<ResumenCareExtractField, string> = {
  cuenta: "Cuenta",
  razon: "Razón social",
  segmento: "Segmento",
  sucursal: "Sucursal",
  falla: "Solicitud",
};

function isExtractField(id: keyof ResumenCareData): id is ResumenCareExtractField {
  return (RESUMEN_CARE_EXTRACT_FIELDS as string[]).includes(id);
}

export function ResumenCareView({ onToast }: { onToast: (message: string) => void }) {
  const [paste, setPaste] = useState("");
  const [data, setData] = useState<ResumenCareData>(emptyResumenCareData);
  // null = todavía no se ha extraído nada.
  const [found, setFound] = useState<ResumenCareExtractField[] | null>(null);
  const summary = useMemo(() => buildResumenCare(data), [data]);

  function extract(text: string) {
    if (!text.trim()) {
      onToast("No hay texto para procesar.");
      return;
    }
    const result = extractResumenCare(text);
    // Como en Dante: los 5 campos se reemplazan siempre, para no dejar datos
    // de un cliente anterior en los que no vienen en el texto nuevo.
    setData((current) => ({ ...current, ...result.values }));
    setFound(result.found);
    onToast(
      result.found.length
        ? `${result.found.length} de 5 datos extraídos.`
        : "No se encontraron datos reconocibles.",
    );
  }

  function handlePasteChange(event: ChangeEvent<HTMLTextAreaElement>) {
    const value = event.target.value;
    setPaste(value);
    // Al pegar se extrae automáticamente; el botón sigue disponible.
    if ((event.nativeEvent as InputEvent).inputType === "insertFromPaste") extract(value);
  }

  function updateField(id: keyof ResumenCareData, value: string) {
    setData((current) => ({ ...current, [id]: value }));
  }

  function clearAll() {
    setPaste("");
    setData(emptyResumenCareData);
    setFound(null);
    onToast("Campos limpiados.");
  }

  async function copySummary() {
    if (!summary) {
      onToast("No hay datos para generar.");
      return;
    }
    const copied = await copyText(summary);
    onToast(copied ? "Resumen CARE copiado." : "No pude copiar el resumen.");
  }

  const missing = found ? RESUMEN_CARE_EXTRACT_FIELDS.filter((field) => !found.includes(field)) : [];

  return (
    <div className="view-fade-in grid gap-6 xl:grid-cols-[420px_1fr]">
      <Card className="self-start p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-400">
              Resumen CARE
            </p>
            <h3 className="mt-1 text-xl font-black text-[#1c1b1b]">Texto base</h3>
            <p className="mt-2 text-xs font-medium leading-relaxed text-[#464554]">
              Pega los datos del cliente. Se extraen Cuenta, Razón social/Titular, Segmento,
              Sucursal y Falla reportada.
            </p>
          </div>
          <Badge variant={found === null ? "neutral" : missing.length ? "warning" : "success"}>
            {found === null ? "Pendiente" : `${found.length}/5`}
          </Badge>
        </div>

        <textarea
          aria-label="Texto base"
          className="field mt-5 min-h-64 p-4 font-mono text-xs leading-relaxed"
          onChange={handlePasteChange}
          placeholder="Pega aquí los datos del cliente…"
          value={paste}
        />

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <Button onClick={() => extract(paste)} variant="primary">
            <ScanText className="h-4 w-4" />
            Extraer datos
          </Button>
          <Button onClick={clearAll} variant="secondary">
            <Eraser className="h-4 w-4" />
            Limpiar
          </Button>
        </div>

        {found !== null && missing.length ? (
          <p className="mt-4 rounded-2xl bg-[#fff3cd] p-3 text-xs font-bold leading-relaxed text-[#7c4a03]">
            No encontrado en el texto: {missing.map((field) => extractLabels[field]).join(", ")}.
            Revisa o llena esos campos a mano.
          </p>
        ) : null}
      </Card>

      <Card className="self-start overflow-hidden">
        <div className="border-b border-[#e5e2e1]/80 bg-white/45 px-5 py-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-blue-400">Datos</p>
          <h3 className="text-lg font-black text-[#1c1b1b]">Campos del resumen</h3>
        </div>

        <div className="grid gap-4 p-5 sm:grid-cols-2">
          {fields.map((field) => {
            const status =
              found !== null && isExtractField(field.id)
                ? found.includes(field.id)
                  ? "found"
                  : "missing"
                : null;
            return (
              <label className={`block ${field.wide ? "sm:col-span-2" : ""}`} key={field.id}>
                <span className="flex items-center gap-2 text-xs font-black tracking-wide text-[#464554]">
                  {field.label}
                  {status === "found" ? (
                    <span className="rounded-full bg-[#dff5ea] px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-[#14532d]">
                      Detectado
                    </span>
                  ) : null}
                  {status === "missing" ? (
                    <span className="rounded-full bg-[#fff3cd] px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-[#7c4a03]">
                      No encontrado
                    </span>
                  ) : null}
                </span>
                <input
                  className={`field mt-2 h-10 px-3.5 text-sm ${field.mono ? "font-mono" : ""}`}
                  onChange={(event) => updateField(field.id, event.target.value)}
                  placeholder={field.placeholder}
                  value={data[field.id]}
                />
              </label>
            );
          })}
        </div>

        <div className="border-t border-[#e5e2e1]/80 bg-[#f6f3f2]/70 p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-blue-400">Resumen</p>
          <p
            className="mt-2 select-all break-words rounded-2xl border border-[#e5e2e1] bg-white px-4 py-3 font-mono text-sm leading-relaxed text-[#0f766e]"
            data-testid="resumen-care-output"
          >
            {summary}
          </p>
          <Button className="mt-4 w-full sm:w-auto" onClick={copySummary} variant="primary">
            <Copy className="h-4 w-4" />
            Generar y copiar
          </Button>
        </div>
      </Card>
    </div>
  );
}
