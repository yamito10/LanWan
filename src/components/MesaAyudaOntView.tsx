import { Copy, Save, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Card } from "./Card";
import {
  buildMesaAyudaOntText,
  emptyMesaAyudaOntData,
  mesaAyudaFields,
  parseMesaAyudaOntText,
  type MesaAyudaOntData,
} from "../lib/mesaAyudaOnt";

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

export function MesaAyudaOntView({ onToast }: { onToast: (message: string) => void }) {
  const [rawText, setRawText] = useState("");
  const [data, setData] = useState<MesaAyudaOntData>(emptyMesaAyudaOntData);
  const preview = useMemo(() => buildMesaAyudaOntText(data), [data]);
  const detectedCount = Object.values(data).filter(Boolean).length;

  function processOntText() {
    const parsed = parseMesaAyudaOntText(rawText);
    const count = Object.keys(parsed).length;

    if (!rawText.trim()) {
      onToast("Pega texto de Mesa de Ayuda para procesar.");
      return;
    }

    if (!count) {
      onToast("No se reconocieron datos ONT.");
      return;
    }

    setData((current) => ({ ...current, ...parsed }));
    onToast(`${count} campos ONT extraídos correctamente.`);
  }

  function updateField(key: keyof MesaAyudaOntData, value: string) {
    setData((current) => ({ ...current, [key]: value }));
  }

  async function copyPreview() {
    const copied = await copyText(preview);
    onToast(copied ? "Plantilla Mesa Ayuda ONT copiada." : "No pude copiar la plantilla.");
  }

  return (
    <div className="view-fade-in grid gap-6 xl:grid-cols-[420px_1fr]">
      <div className="space-y-6">
        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-blue-400">
                Mesa Ayuda ONT
              </p>
              <h3 className="mt-1 text-xl font-black text-[#1c1b1b]">
                Importar bloque técnico
              </h3>
              <p className="mt-2 text-xs font-medium leading-relaxed text-[#464554]">
                Pega el bloque técnico completo para extraer cuenta, número de serie, vlan, plan contratado y modo de red.
              </p>
            </div>
            <Badge variant={detectedCount > 3 ? "success" : "warning"}>
              {detectedCount > 3 ? "Datos listos" : "Pendiente"}
            </Badge>
          </div>

          <textarea
            className="field mt-5 min-h-72 p-4 font-mono text-xs leading-relaxed"
            onChange={(event) => setRawText(event.target.value)}
            placeholder="Pega aquí el bloque con etiquetas: CUENTA, NOMBRE, N° SERIE, FRAME/SLOT/PUERTO/ONT ID, VAS PROFILE y VLANs..."
            value={rawText}
          />

          <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
            <Button onClick={processOntText} variant="primary">
              <Save className="h-4 w-4" />
              Procesar ONT
            </Button>
            <Button
              onClick={() => {
                setRawText("");
                setData(emptyMesaAyudaOntData);
                onToast("Mesa Ayuda ONT limpiada.");
              }}
              variant="secondary"
            >
              <X className="h-4 w-4" />
              Limpiar
            </Button>
          </div>
        </Card>

        <Card className="p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-blue-400">
            Campos detectados
          </p>
          <div className="mt-4 grid gap-3.5">
            {mesaAyudaFields.map((field) => (
              <label className="block" key={field.id}>
                <span className="text-xs font-black tracking-wide text-[#464554]">
                  {field.label}
                </span>
                <input
                  className="field mt-2 h-10 px-3.5 text-sm"
                  onChange={(event) => updateField(field.id, event.target.value)}
                  value={data[field.id]}
                />
              </label>
            ))}
          </div>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between gap-4 border-b border-[#e5e2e1]/80 bg-white/45 px-5 py-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-400">
              Vista previa
            </p>
            <h3 className="text-lg font-black text-[#1c1b1b]">Plantilla Mesa Ayuda ONT</h3>
          </div>
          <Button onClick={copyPreview} variant="primary">
            <Copy className="h-4 w-4" />
            Copiar plantilla
          </Button>
        </div>

        <div className="p-5">
          <textarea
            className="field min-h-[740px] select-all border border-[#e5e2e1] bg-white p-4 font-mono text-sm leading-relaxed text-[#0f766e]"
            readOnly
            value={preview}
          />
          <div className="mt-4 rounded-2xl border border-[#e5e2e1] bg-[#f6f3f2] p-4 text-xs font-medium leading-relaxed text-[#464554]">
            Los datos editados en los campos de la izquierda se actualizarán dinámicamente en esta plantilla. Recuerda que no se almacenan datos permanentemente al recargar la página.
          </div>
        </div>
      </Card>
    </div>
  );
}
