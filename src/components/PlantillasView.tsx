import { CheckCircle2, Copy, FileText, Save, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Card } from "./Card";
import {
  buildPlantillaText,
  emptyPlantillaInfo,
  isPlantillaInfoOk,
  parsePlantillaInfo,
  plantillaFields,
  plantillaSummary,
  type PlantillaInfo,
  type PlantillaKind,
} from "../lib/plantillas";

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

const templateOptions: Array<{ id: PlantillaKind; label: string }> = [
  { id: "call", label: "Llamada" },
  { id: "sdTitle", label: "Titulo SD" },
  { id: "n2", label: "Escalacion N2" },
];

export function PlantillasView({ onToast }: { onToast: (message: string) => void }) {
  const [rawText, setRawText] = useState("");
  const [info, setInfo] = useState<PlantillaInfo>(emptyPlantillaInfo);
  const [activeTemplate, setActiveTemplate] = useState<PlantillaKind>("call");
  const [output, setOutput] = useState("");
  const infoOk = isPlantillaInfoOk(info);
  const summary = useMemo(() => plantillaSummary(info), [info]);

  function processRawText() {
    const parsed = parsePlantillaInfo(rawText);
    const ok = isPlantillaInfoOk(parsed);

    if (!rawText.trim()) {
      onToast("Pega la informacion general para generar plantillas.");
      return;
    }

    if (!ok) {
      setInfo(parsed);
      setOutput("");
      onToast("No detecte datos suficientes. Revisa cuenta, titular, contacto o telefono.");
      return;
    }

    setInfo(parsed);
    setOutput(buildPlantillaText(activeTemplate, parsed));
    onToast("Informacion ok. Plantillas listas.");
  }

  function updateField(key: keyof PlantillaInfo, value: string) {
    const next = { ...info, [key]: value };
    setInfo(next);
    if (isPlantillaInfoOk(next)) setOutput(buildPlantillaText(activeTemplate, next));
  }

  function selectTemplate(kind: PlantillaKind) {
    setActiveTemplate(kind);
    setOutput(buildPlantillaText(kind, info));
  }

  function clearAll() {
    setRawText("");
    setInfo(emptyPlantillaInfo);
    setActiveTemplate("call");
    setOutput("");
    onToast("Plantillas limpiadas.");
  }

  async function copyOutput() {
    const copied = await copyText(output);
    onToast(copied ? "Plantilla copiada." : "No pude copiar la plantilla.");
  }

  return (
    <div className="view-fade-in grid gap-6 xl:grid-cols-[420px_1fr]">
      <div className="space-y-6">
        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-blue-400">
                Plantillas
              </p>
              <h3 className="mt-1 text-xl font-black text-[#1c1b1b]">
                Pega informacion
              </h3>
              <p className="mt-2 text-xs font-medium leading-relaxed text-[#464554]">
                Pega la plantilla general del cliente para generar llamada, titulo SD y escalacion N2.
              </p>
            </div>
            <Badge variant={infoOk ? "success" : "warning"}>
              {infoOk ? "Informacion ok" : "Pendiente"}
            </Badge>
          </div>

          <textarea
            className="field mt-5 min-h-72 p-4 font-mono text-xs leading-relaxed"
            onChange={(event) => setRawText(event.target.value)}
            placeholder={[
              "Cuenta :",
              "Razon social/Titular :",
              "Segmento : IV,",
              "Plan contratado :",
              "Nombre de quien se comunica :",
              "Telefono celular :",
              "Nota :",
            ].join("\n")}
            value={rawText}
          />

          <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
            <Button onClick={processRawText} variant="primary">
              <Save className="h-4 w-4" />
              Procesar informacion
            </Button>
            <Button onClick={clearAll} variant="secondary">
              <X className="h-4 w-4" />
              Limpiar
            </Button>
          </div>

          {infoOk ? (
            <div className="mt-4 rounded-2xl border border-emerald-700/20 bg-[#dff5ea] p-3 text-xs font-black text-[#14532d]">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4" />
                Informacion ok
              </span>
              {summary.length ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  {summary.map((item) => (
                    <span
                      className="rounded-full border border-emerald-700/20 px-2 py-1 text-[10px]"
                      key={item}
                    >
                      {item}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </Card>

        <Card className="p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-blue-400">
            Campos detectados
          </p>
          <div className="mt-4 grid gap-3.5">
            {plantillaFields.map((field) => (
              <label className="block" key={field.id}>
                <span className="text-xs font-black tracking-wide text-[#464554]">
                  {field.label}
                </span>
                <input
                  className="field mt-2 h-10 px-3.5 text-sm"
                  onChange={(event) => updateField(field.id, event.target.value)}
                  value={info[field.id]}
                />
              </label>
            ))}
          </div>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e5e2e1]/80 bg-white/45 px-5 py-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-400">
              Generador
            </p>
            <h3 className="text-lg font-black text-[#1c1b1b]">Plantillas disponibles</h3>
          </div>
          <Button disabled={!output.trim()} onClick={copyOutput} variant="primary">
            <Copy className="h-4 w-4" />
            Copiar
          </Button>
        </div>

        <div className="p-5">
          <div className="grid gap-2 sm:grid-cols-3">
            {templateOptions.map((option) => (
              <Button
                disabled={!infoOk}
                key={option.id}
                onClick={() => selectTemplate(option.id)}
                variant={activeTemplate === option.id ? "primary" : "secondary"}
              >
                <FileText className="h-4 w-4" />
                {option.label}
              </Button>
            ))}
          </div>

          <textarea
            className="field mt-5 min-h-[680px] select-all border border-[#e5e2e1] bg-white p-4 font-mono text-sm leading-relaxed text-[#0f766e]"
            onChange={(event) => setOutput(event.target.value)}
            placeholder={
              infoOk
                ? "Selecciona una plantilla para generar texto..."
                : "Primero pega informacion y confirma Informacion ok."
            }
            value={output}
          />
          <div className="mt-4 rounded-2xl border border-[#e5e2e1] bg-[#f6f3f2] p-4 text-xs font-medium leading-relaxed text-[#464554]">
            La salida es editable antes de copiar. Esta herramienta no guarda datos al recargar.
          </div>
        </div>
      </Card>
    </div>
  );
}
