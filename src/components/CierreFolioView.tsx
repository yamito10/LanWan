import { Copy, MailCheck, Save, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Card } from "./Card";
import {
  buildCierreFolioEmail,
  cierreFolioFields,
  emptyCierreFolioData,
  parseCierreFolioTemplate,
  type CierreFolioData,
} from "../lib/cierreFolio";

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

export function CierreFolioView({ onToast }: { onToast: (message: string) => void }) {
  const [rawText, setRawText] = useState("");
  const [data, setData] = useState<CierreFolioData>(emptyCierreFolioData);
  const [emailText, setEmailText] = useState(() =>
    buildCierreFolioEmail(emptyCierreFolioData),
  );
  const detectedCount = useMemo(
    () =>
      [data.cliente, data.falla, data.telefonos, data.cuenta, data.titular, data.folio]
        .filter(Boolean).length,
    [data],
  );

  function processTemplate() {
    const parsed = parseCierreFolioTemplate(rawText);
    const usefulFields = Object.entries(parsed).filter(
      ([key, value]) => key !== "telefonoAtencion" && Boolean(value),
    ).length;

    if (!rawText.trim()) {
      onToast("Pega la plantilla general para procesar el cierre.");
      return;
    }

    if (!usefulFields) {
      onToast("No detecte datos utiles en la plantilla.");
      return;
    }

    const next = { ...data, ...parsed };
    setData(next);
    setEmailText(buildCierreFolioEmail(next));
    onToast(`${usefulFields} datos de cierre extraidos correctamente.`);
  }

  function updateField(key: keyof CierreFolioData, value: string) {
    const next = { ...data, [key]: value };
    setData(next);
    setEmailText(buildCierreFolioEmail(next));
  }

  async function copyEmail() {
    const copied = await copyText(emailText);
    onToast(copied ? "Correo de cierre copiado." : "No pude copiar el correo.");
  }

  function clearAll() {
    setRawText("");
    setData(emptyCierreFolioData);
    setEmailText(buildCierreFolioEmail(emptyCierreFolioData));
    onToast("Cierre de folio limpiado.");
  }

  return (
    <div className="view-fade-in grid gap-6 xl:grid-cols-[420px_1fr]">
      <div className="space-y-6">
        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-blue-400">
                Cierre de Folio
              </p>
              <h3 className="mt-1 text-xl font-black text-[#1c1b1b]">
                Pegar plantilla general
              </h3>
              <p className="mt-2 text-xs font-medium leading-relaxed text-[#464554]">
                Extrae cliente, falla y numeros de contacto para generar el correo de cierre por no contacto.
              </p>
            </div>
            <Badge variant={detectedCount >= 3 ? "success" : "warning"}>
              {detectedCount >= 3 ? "Datos listos" : "Pendiente"}
            </Badge>
          </div>

          <textarea
            className="field mt-5 min-h-72 p-4 font-mono text-xs leading-relaxed"
            onChange={(event) => setRawText(event.target.value)}
            placeholder="Pega aqui la plantilla general: Cuenta, Razon social/Titular, Nombre de quien se comunica, Telefonos, Que falla presenta, Nota..."
            value={rawText}
          />

          <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
            <Button onClick={processTemplate} variant="primary">
              <Save className="h-4 w-4" />
              Procesar cierre
            </Button>
            <Button onClick={clearAll} variant="secondary">
              <X className="h-4 w-4" />
              Limpiar
            </Button>
          </div>
        </Card>

        <Card className="p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-blue-400">
            Datos detectados
          </p>
          <div className="mt-4 grid gap-3.5">
            {cierreFolioFields.map((field) => (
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
            <h3 className="text-lg font-black text-[#1c1b1b]">
              Correo para cierre de folio
            </h3>
          </div>
          <Button onClick={copyEmail} variant="primary">
            <Copy className="h-4 w-4" />
            Copiar correo
          </Button>
        </div>

        <div className="p-5">
          <textarea
            className="field min-h-[740px] select-all border border-[#e5e2e1] bg-white p-4 font-mono text-sm leading-relaxed text-[#0f766e]"
            onChange={(event) => setEmailText(event.target.value)}
            value={emailText}
          />
          <div className="mt-4 flex items-start gap-3 rounded-2xl border border-[#e5e2e1] bg-[#f6f3f2] p-4 text-xs font-medium leading-relaxed text-[#464554]">
            <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#4648d4]" />
            <p>
              Puedes ajustar manualmente el correo antes de copiarlo. Esta herramienta no guarda datos al recargar la pagina.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
