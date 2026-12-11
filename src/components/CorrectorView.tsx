import { Copy, Eraser, Loader2, SpellCheck } from "lucide-react";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Card } from "./Card";
import {
  CORRECTOR_MAX_CHARS,
  findChangedTechnicalData,
  looksTruncated,
  requestCorrection,
} from "../lib/corrector";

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

type Correction = {
  /** Texto original tal como se envió a corregir. */
  source: string;
  corrected: string;
  changed: string[];
  truncated: boolean;
};

export function CorrectorView({ onToast }: { onToast: (message: string) => void }) {
  const [text, setText] = useState("");
  const [result, setResult] = useState<Correction | null>(null);
  const [output, setOutput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const controllerRef = useRef<AbortController | null>(null);

  // Si se sale del menú mientras corrige, se cancela la petición.
  useEffect(() => () => controllerRef.current?.abort(), []);

  const trimmed = text.trim();
  const tooLong = text.length > CORRECTOR_MAX_CHARS;
  const stale = result !== null && result.source !== trimmed;
  const unchanged = result !== null && result.corrected === result.source;

  async function correct() {
    if (loading) return;
    if (!trimmed) {
      onToast("Escribe o pega un texto para corregir.");
      return;
    }
    if (tooLong) {
      onToast(`El texto pasa de ${CORRECTOR_MAX_CHARS.toLocaleString("es-MX")} caracteres.`);
      return;
    }

    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError("");
    try {
      const { corrected } = await requestCorrection(trimmed, controller.signal);
      const correction: Correction = {
        source: trimmed,
        corrected,
        changed: findChangedTechnicalData(trimmed, corrected),
        truncated: looksTruncated(trimmed, corrected),
      };
      setResult(correction);
      setOutput(corrected);
      onToast(corrected === trimmed ? "El texto ya estaba bien escrito." : "Texto corregido.");
    } catch (caught) {
      if (controller.signal.aborted) return;
      setError(caught instanceof Error ? caught.message : "No se pudo corregir el texto.");
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        setLoading(false);
      }
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      void correct();
    }
  }

  function clearAll() {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setLoading(false);
    setText("");
    setResult(null);
    setOutput("");
    setError("");
    onToast("Campos limpiados.");
  }

  async function copyOutput() {
    const copied = await copyText(output);
    onToast(copied ? "Texto corregido copiado." : "No pude copiar el texto.");
  }

  return (
    <div className="view-fade-in grid gap-6 xl:grid-cols-2">
      <Card className="self-start p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-400">Corrector</p>
            <h3 className="mt-1 text-xl font-black text-[#1c1b1b]">Texto original</h3>
            <p className="mt-2 text-xs font-medium leading-relaxed text-[#464554]">
              Corrige ortografía, gramática y puntuación, y ordena la redacción. Los datos técnicos
              (cuentas, folios, IPs, SN, MACs, puertos) se conservan.
            </p>
          </div>
          <Badge variant="primary">Gemini</Badge>
        </div>

        <textarea
          aria-label="Texto original"
          className="field mt-5 min-h-72 p-4 text-sm leading-relaxed"
          onChange={(event) => setText(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Escribe o pega aquí el texto…"
          value={text}
        />
        <p
          className={`mt-2 text-right text-[11px] font-bold ${tooLong ? "text-[#ba1a1a]" : "text-[#767586]"}`}
        >
          {text.length.toLocaleString("es-MX")} / {CORRECTOR_MAX_CHARS.toLocaleString("es-MX")}
        </p>

        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <Button disabled={loading || !trimmed || tooLong} onClick={() => void correct()} variant="primary">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <SpellCheck className="h-4 w-4" />}
            {loading ? "Corrigiendo…" : "Corregir"}
          </Button>
          <Button onClick={clearAll} variant="secondary">
            <Eraser className="h-4 w-4" />
            Limpiar
          </Button>
        </div>
        <p className="mt-3 text-[11px] font-medium text-[#767586]">
          Atajo: Ctrl + Enter. El texto se envía a Gemini (Google) para corregirlo.
        </p>

        {error ? (
          <p className="mt-4 rounded-2xl bg-[#ffdad6] p-3 text-xs font-bold leading-relaxed text-[#93000a]" role="alert">
            {error}
          </p>
        ) : null}
      </Card>

      <Card className="self-start overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-[#e5e2e1]/80 bg-white/45 px-5 py-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-400">Salida</p>
            <h3 className="text-lg font-black text-[#1c1b1b]">Texto corregido</h3>
          </div>
          {result ? (
            <Badge variant={unchanged ? "neutral" : "success"}>{unchanged ? "Sin cambios" : "Corregido"}</Badge>
          ) : null}
        </div>

        <div className="p-5">
          {result ? (
            <>
              {result.changed.length || result.truncated || stale ? (
                <div className="mb-4 space-y-2">
                  {result.changed.length ? (
                    <p className="rounded-2xl bg-[#fff3cd] p-3 text-xs font-bold leading-relaxed text-[#7c4a03]">
                      Revisa estos datos: en la corrección no aparecen igual que en el original:{" "}
                      <span className="font-mono">{result.changed.join(", ")}</span>.
                    </p>
                  ) : null}
                  {result.truncated ? (
                    <p className="rounded-2xl bg-[#fff3cd] p-3 text-xs font-bold leading-relaxed text-[#7c4a03]">
                      La corrección quedó bastante más corta que el original. Revisa que no falte nada.
                    </p>
                  ) : null}
                  {stale ? (
                    <p className="rounded-2xl bg-[#ebe7e7] p-3 text-xs font-bold leading-relaxed text-[#464554]">
                      Cambiaste el texto original después de corregirlo. Presiona Corregir de nuevo para
                      actualizar.
                    </p>
                  ) : null}
                </div>
              ) : null}
              <textarea
                aria-label="Texto corregido"
                className="field min-h-72 p-4 text-sm leading-relaxed"
                data-testid="corrector-output"
                onChange={(event) => setOutput(event.target.value)}
                value={output}
              />
              <Button className="mt-4 w-full sm:w-auto" disabled={!output.trim()} onClick={copyOutput} variant="primary">
                <Copy className="h-4 w-4" />
                Copiar
              </Button>
            </>
          ) : (
            <div className="flex min-h-72 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[#c7c4d7] p-8 text-center">
              {loading ? (
                <Loader2 className="h-8 w-8 animate-spin text-[#4648d4]" />
              ) : (
                <SpellCheck className="h-8 w-8 text-[#4648d4]" />
              )}
              <p className="text-sm font-black text-[#1c1b1b]">
                {loading ? "Corrigiendo el texto…" : "Aquí aparecerá el texto corregido"}
              </p>
              <p className="max-w-xs text-xs font-medium text-[#767586]">
                Podrás editarlo antes de copiarlo.
              </p>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
