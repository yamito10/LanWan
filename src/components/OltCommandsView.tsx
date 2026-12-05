import {
  ClipboardPaste,
  Copy,
  Eraser,
  Hash,
  MapPin,
  Network,
  Search,
  Terminal,
} from "lucide-react";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Card } from "./Card";
import {
  describeOltPaste,
  emptyOltInputs,
  flattenOltCommands,
  generateOltCommands,
  isOltReady,
  parseOltPastedData,
  type OltInputs,
} from "../lib/oltCommands";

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

export function OltCommandsView({ onToast }: { onToast: (message: string) => void }) {
  const [inputs, setInputs] = useState<OltInputs>(emptyOltInputs);
  const commands = useMemo(() => generateOltCommands(inputs), [inputs]);
  const allCommands = useMemo(() => flattenOltCommands(commands), [commands]);
  const ready = isOltReady(inputs);

  useEffect(() => {
    function handlePaste(event: ClipboardEvent) {
      const activeElement = document.activeElement;
      const isInputFocused = activeElement?.tagName === "INPUT";
      const text = event.clipboardData?.getData("text") || "";
      if (!text) return;

      const lines = text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

      if (isInputFocused && lines.length === 1) return;

      const parsed = parseOltPastedData(text, inputs);
      if (!parsed.updated) return;

      event.preventDefault();
      setInputs(parsed.inputs);
      onToast(
        parsed.found.length ? describeOltPaste(parsed.found) : "Datos OLT detectados desde el portapapeles.",
      );
    }

    document.addEventListener("paste", handlePaste);
    return () => document.removeEventListener("paste", handlePaste);
  }, [inputs, onToast]);

  async function pasteFromClipboard() {
    let text: string;
    try {
      text = await navigator.clipboard.readText();
    } catch {
      onToast("No pude leer el portapapeles. Permite el acceso o usa Ctrl+V.");
      return;
    }
    if (!text.trim()) {
      onToast("El portapapeles está vacío.");
      return;
    }
    const parsed = parseOltPastedData(text, inputs);
    if (parsed.updated) setInputs(parsed.inputs);
    onToast(describeOltPaste(parsed.found));
  }

  function updateInput(key: keyof OltInputs, value: string) {
    setInputs((current) => ({
      ...current,
      [key]: key === "sn" ? value.toUpperCase() : value,
    }));
  }

  async function copyCommand(text: string) {
    const copied = await copyText(text);
    onToast(copied ? "Comando copiado al portapapeles." : "No pude copiar el comando.");
  }

  async function copyAll() {
    const copied = await copyText(allCommands);
    onToast(copied ? "Comandos OLT copiados." : "No pude copiar los comandos.");
  }

  return (
    <div className="view-fade-in grid gap-6 xl:grid-cols-[380px_1fr]">
      <Card className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-400">
              Comandos OLT
            </p>
            <h3 className="mt-1 text-xl font-black text-[#1c1b1b]">Datos de entrada</h3>
            <p className="mt-2 text-xs font-medium leading-relaxed text-[#464554]">
              Usa "Pegar" o Ctrl+V con el bloque técnico para llenar SN, IP OLT y posición, o
              escríbelos a mano.
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2">
            <Badge variant={ready ? "success" : "warning"}>
              {ready ? "Listo" : "Esperando"}
            </Badge>
            <button
              aria-label="Pegar datos desde el portapapeles"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#c0c1ff] bg-[#e1e0ff] px-3 py-1 text-[#4648d4] transition hover:bg-[#c0c1ff] active:bg-[#b3b4f7] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#4648d4]/15"
              onClick={pasteFromClipboard}
              title="Leer el portapapeles y llenar SN, IP OLT y posición"
              type="button"
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              {/* El texto va en un span: la regla global "button { font: inherit }"
                  ganaría a las clases de tamaño y grosor puestas en el botón. */}
              <span className="text-[10px] font-black uppercase leading-4 tracking-wider">
                Pegar
              </span>
            </button>
          </div>
        </div>

        <div className="mt-6 space-y-4">
          <OltField
            icon={<Network className="h-4 w-4" />}
            label="IP de OLT"
            onChange={(value) => updateInput("ip", value)}
            placeholder="Ej: 10.20.30.40"
            value={inputs.ip}
          />
          <OltField
            icon={<Hash className="h-4 w-4" />}
            label="Serial Number (SN)"
            onChange={(value) => updateInput("sn", value)}
            placeholder="16 caracteres hexadecimales"
            value={inputs.sn}
          />
          <OltField
            icon={<MapPin className="h-4 w-4" />}
            label="Posición F/S/P/O"
            onChange={(value) => updateInput("position", value)}
            placeholder="Ej: 0/1/2/30"
            value={inputs.position}
          />
          <OltField
            icon={<Search className="h-4 w-4" />}
            label="IP a verificar (duplicidad)"
            onChange={(value) => updateInput("clientIp", value)}
            placeholder="Ej: 192.168.1.50"
            value={inputs.clientIp}
          />
        </div>

        <div className="mt-6 grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
          <Button onClick={() => setInputs(emptyOltInputs)} variant="secondary">
            <Eraser className="h-4 w-4" />
            Limpiar campos
          </Button>
          <Button disabled={!allCommands} onClick={copyAll} variant="primary">
            <Copy className="h-4 w-4" />
            Copiar todo
          </Button>
        </div>
      </Card>

      <Card className="self-start overflow-hidden">
        <div className="flex items-center justify-between gap-4 border-b border-[#e5e2e1]/80 bg-white/45 px-5 py-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-400">
              Salida
            </p>
            <h3 className="text-lg font-black text-[#1c1b1b]">Comandos generados</h3>
          </div>
          <Badge variant={commands.length ? "primary" : "neutral"}>
            {commands.length ? `${commands.length} comandos` : "Sin datos"}
          </Badge>
        </div>

        <div className="scrollbar-thin space-y-4 overflow-visible bg-[#f6f3f2]/70 p-5">
          {commands.length ? (
            commands.map((command) => (
              <div
                className="flex items-center justify-between gap-4 rounded-2xl border border-[#e5e2e1] bg-white/70 p-4 shadow-[0_10px_30px_rgba(0,0,0,0.035)] transition duration-200 hover:border-[#c0c1ff] hover:bg-white"
                key={command.id}
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-black uppercase tracking-wider text-[#4648d4]">
                    {command.title}
                  </p>
                  <div className="mt-2 space-y-1.5">
                    {command.lines.map((line) => (
                      <code
                        className="inline-block w-fit max-w-full select-all break-all rounded-xl border border-[#e5e2e1] bg-white px-3.5 py-2.5 font-mono text-sm text-[#0f766e]"
                        key={line}
                      >
                        {line}
                      </code>
                    ))}
                  </div>
                </div>
                <Button
                  className="shrink-0 px-3 min-h-10"
                  onClick={() => copyCommand(command.lines.join("\n"))}
                  variant="secondary"
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            ))
          ) : (
            <div className="flex min-h-[460px] items-center justify-center text-center text-[#767586]">
              <div>
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#c0c1ff] bg-[#e1e0ff] text-[#4648d4]">
                  <Terminal className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-lg font-black text-[#1c1b1b]">
                  Esperando datos completos
                </h3>
                <p className="mt-2 max-w-sm text-xs font-medium leading-relaxed text-[#464554]">
                  Ingresa o pega la IP de la OLT, el número de serie (SN) y la posición en el panel izquierdo para generar los comandos automáticamente.
                </p>
              </div>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

function OltField({
  icon,
  label,
  placeholder,
  value,
  onChange,
}: {
  icon: ReactNode;
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="text-xs font-black tracking-wide text-[#464554]">{label}</span>
      <span className="relative mt-2 block">
        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#4648d4]/70">
          {icon}
        </span>
        <input
          className="field h-11 pl-10 pr-3.5"
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          value={value}
        />
      </span>
    </label>
  );
}
