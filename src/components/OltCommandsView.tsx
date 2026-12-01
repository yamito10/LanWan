import {
  Copy,
  Eraser,
  Hash,
  MapPin,
  Network,
  Plus,
  RefreshCw,
  Save,
  Search,
  Terminal,
  Trash2,
  X,
} from "lucide-react";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Card } from "./Card";
import {
  createCustomOltCommand,
  deleteCustomOltCommand,
  fetchCustomOltCommands,
} from "../lib/customOltCommandsApi";
import {
  type CustomOltCommand,
  emptyOltInputs,
  exampleOltInputs,
  findUnknownTemplateVariables,
  flattenOltCommands,
  generateCustomOltCommands,
  generateOltCommands,
  isOltReady,
  OLT_TEMPLATE_VARIABLES,
  type OltInputs,
  parseOltPastedData,
  renderOltTemplate,
} from "../lib/oltCommands";

type LoadState = "loading" | "ready" | "error";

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
  const [customCommands, setCustomCommands] = useState<CustomOltCommand[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [loadError, setLoadError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const commands = useMemo(
    () => [...generateOltCommands(inputs), ...generateCustomOltCommands(inputs, customCommands)],
    [customCommands, inputs],
  );
  const allCommands = useMemo(() => flattenOltCommands(commands), [commands]);
  const ready = isOltReady(inputs);

  const applyCustomCommands = useCallback((next: CustomOltCommand[]) => {
    setCustomCommands(next);
    setLoadState("ready");
    setLoadError("");
  }, []);

  const applyLoadError = useCallback((error: unknown) => {
    // Si ya había una lista cargada, se conserva aunque falle una actualización.
    setLoadState((current) => (current === "ready" ? current : "error"));
    setLoadError(error instanceof Error ? error.message : "No se pudieron cargar los comandos.");
  }, []);

  const refreshCustomCommands = useCallback(
    () => fetchCustomOltCommands().then(applyCustomCommands, applyLoadError),
    [applyCustomCommands, applyLoadError],
  );

  useEffect(() => {
    void refreshCustomCommands();
    // Al volver a la pestaña, traer los comandos que se hayan agregado desde otro equipo.
    function handleVisibility() {
      if (document.visibilityState === "visible") void refreshCustomCommands();
    }
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [refreshCustomCommands]);

  async function removeCustomCommand(command: CustomOltCommand) {
    if (!window.confirm(`¿Borrar el comando "${command.title}" para todos los equipos?`)) return;
    setDeletingId(command.id);
    try {
      setCustomCommands(await deleteCustomOltCommand(command.id));
      onToast(`Comando "${command.title}" borrado.`);
    } catch (error) {
      onToast(error instanceof Error ? error.message : "No pude borrar el comando.");
    } finally {
      setDeletingId(null);
    }
  }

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
      onToast("Datos OLT detectados desde el portapapeles.");
    }

    document.addEventListener("paste", handlePaste);
    return () => document.removeEventListener("paste", handlePaste);
  }, [inputs, onToast]);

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
      <div className="space-y-6">
        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-blue-400">
                Comandos OLT
              </p>
              <h3 className="mt-1 text-xl font-black text-[#1c1b1b]">Datos de entrada</h3>
              <p className="mt-2 text-xs font-medium leading-relaxed text-[#464554]">
                Pega la IP, el SN y la posición directamente en la pantalla para autocompletar.
              </p>
            </div>
            <Badge variant={ready ? "success" : "warning"}>{ready ? "Listo" : "Esperando"}</Badge>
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

        <CustomCommandsPanel
          commands={customCommands}
          deletingId={deletingId}
          inputs={inputs}
          loadError={loadError}
          loadState={loadState}
          onCreated={(next, created) => {
            setCustomCommands(next);
            onToast(`Comando "${created}" guardado para todos los equipos.`);
          }}
          onDelete={removeCustomCommand}
          onRetry={() => {
            setLoadState("loading");
            void refreshCustomCommands();
          }}
          onToast={onToast}
        />
      </div>

      <Card className="self-start overflow-hidden">
        <div className="flex items-center justify-between gap-4 border-b border-[#e5e2e1]/80 bg-white/45 px-5 py-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-400">Salida</p>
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
                  <p className="flex flex-wrap items-center gap-2 text-[10px] font-black uppercase tracking-wider text-[#4648d4]">
                    {command.title}
                    {command.id.startsWith("custom:") ? (
                      <span className="rounded-full bg-[#dff5ea] px-2 py-0.5 text-[9px] text-[#14532d]">
                        Personalizado
                      </span>
                    ) : null}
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
                  aria-label={`Copiar ${command.title}`}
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
                  Ingresa o pega la IP de la OLT, el número de serie (SN) y la posición en el panel
                  izquierdo para generar los comandos automáticamente.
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

function CustomCommandsPanel({
  commands,
  deletingId,
  inputs,
  loadError,
  loadState,
  onCreated,
  onDelete,
  onRetry,
  onToast,
}: {
  commands: CustomOltCommand[];
  deletingId: string | null;
  inputs: OltInputs;
  loadError: string;
  loadState: LoadState;
  onCreated: (commands: CustomOltCommand[], title: string) => void;
  onDelete: (command: CustomOltCommand) => void;
  onRetry: () => void;
  onToast: (message: string) => void;
}) {
  const [formOpen, setFormOpen] = useState(false);

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-blue-400">
            Personalizados
          </p>
          <h3 className="mt-1 text-xl font-black text-[#1c1b1b]">Mis comandos</h3>
          <p className="mt-2 text-xs font-medium leading-relaxed text-[#464554]">
            Se guardan en el servidor y aparecen en cualquier equipo.
          </p>
        </div>
        <Badge variant={commands.length ? "primary" : "neutral"}>{commands.length}</Badge>
      </div>

      {loadState === "loading" ? (
        <p className="mt-5 text-xs font-bold text-[#767586]">Cargando comandos guardados...</p>
      ) : null}

      {loadState === "error" ? (
        <div className="mt-5 rounded-2xl bg-[#ffdad6] p-3 text-xs font-bold leading-relaxed text-[#93000a]">
          <p>No se pudieron cargar los comandos guardados. {loadError}</p>
          <Button className="mt-3 min-h-9 px-3" onClick={onRetry} variant="secondary">
            <RefreshCw className="h-4 w-4" />
            Reintentar
          </Button>
        </div>
      ) : null}

      {loadState === "ready" && commands.length ? (
        <ul className="mt-5 space-y-2">
          {commands.map((command) => (
            <li
              className="flex items-start gap-3 rounded-2xl border border-[#e5e2e1] bg-white/70 p-3"
              key={command.id}
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-black text-[#1c1b1b]">{command.title}</p>
                <p className="mt-1 whitespace-pre-wrap break-all font-mono text-xs text-[#0f766e]">
                  {command.template}
                </p>
              </div>
              <Button
                aria-label={`Borrar ${command.title}`}
                className="min-h-9 shrink-0 px-3"
                disabled={deletingId === command.id}
                onClick={() => onDelete(command)}
                variant="ghost"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}

      {loadState === "ready" && !commands.length && !formOpen ? (
        <p className="mt-5 text-xs font-medium text-[#767586]">
          Aún no hay comandos personalizados.
        </p>
      ) : null}

      {formOpen ? (
        <CustomCommandForm
          existingTitles={commands.map((command) => command.title)}
          inputs={inputs}
          onCancel={() => setFormOpen(false)}
          onCreated={(next, title) => {
            setFormOpen(false);
            onCreated(next, title);
          }}
          onToast={onToast}
        />
      ) : (
        <Button
          className="mt-5 w-full"
          disabled={loadState !== "ready"}
          onClick={() => setFormOpen(true)}
          variant="secondary"
        >
          <Plus className="h-4 w-4" />
          Agregar comando
        </Button>
      )}
    </Card>
  );
}

function CustomCommandForm({
  existingTitles,
  inputs,
  onCancel,
  onCreated,
  onToast,
}: {
  existingTitles: string[];
  inputs: OltInputs;
  onCancel: () => void;
  onCreated: (commands: CustomOltCommand[], title: string) => void;
  onToast: (message: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [template, setTemplate] = useState("");
  const [saving, setSaving] = useState(false);
  const templateRef = useRef<HTMLTextAreaElement>(null);

  const trimmedTitle = title.trim();
  const trimmedTemplate = template.trim();
  const unknown = findUnknownTemplateVariables(trimmedTemplate);
  const duplicate = existingTitles.some(
    (existing) => existing.toLowerCase() === trimmedTitle.toLowerCase(),
  );
  const usingRealData = isOltReady(inputs);
  const preview = trimmedTemplate
    ? renderOltTemplate(trimmedTemplate, usingRealData ? inputs : exampleOltInputs())
    : "";

  let problem = "";
  if (unknown.length) problem = `Variable no reconocida: {${unknown[0]}}`;
  else if (duplicate) problem = "Ya existe un comando con ese nombre.";
  else if (trimmedTitle.length > 60) problem = "El nombre no puede pasar de 60 caracteres.";
  else if (trimmedTemplate.length > 300) problem = "El comando no puede pasar de 300 caracteres.";

  const canSave = Boolean(trimmedTitle && trimmedTemplate && !problem && !saving);

  function insertVariable(name: string) {
    const token = `{${name}}`;
    const element = templateRef.current;
    const start = element?.selectionStart ?? template.length;
    const end = element?.selectionEnd ?? template.length;
    const next = template.slice(0, start) + token + template.slice(end);
    setTemplate(next);
    window.requestAnimationFrame(() => {
      element?.focus();
      element?.setSelectionRange(start + token.length, start + token.length);
    });
  }

  async function save() {
    if (!canSave) return;
    setSaving(true);
    try {
      const result = await createCustomOltCommand(trimmedTitle, trimmedTemplate);
      onCreated(result.commands, result.command?.title || trimmedTitle);
    } catch (error) {
      onToast(error instanceof Error ? error.message : "No pude guardar el comando.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-5 space-y-4 rounded-3xl border border-[#c0c1ff] bg-white/80 p-4">
      <label className="block">
        <span className="text-xs font-black tracking-wide text-[#464554]">Nombre</span>
        <input
          className="field mt-2 h-11 px-3.5"
          maxLength={60}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Ej: Alarmas de la ONT"
          value={title}
        />
      </label>

      <label className="block">
        <span className="text-xs font-black tracking-wide text-[#464554]">Comando</span>
        <textarea
          className="field mt-2 min-h-24 px-3.5 py-3 font-mono text-sm"
          maxLength={300}
          onChange={(event) => setTemplate(event.target.value)}
          placeholder="Ej: display ont alarm-state {puerto_ont}"
          ref={templateRef}
          value={template}
        />
      </label>

      <div>
        <p className="text-[10px] font-black uppercase tracking-wider text-[#767586]">
          Insertar dato (se reemplaza al generar)
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {OLT_TEMPLATE_VARIABLES.map((variable) => (
            <button
              className="rounded-full border border-[#c0c1ff] bg-[#e1e0ff]/60 px-2.5 py-1 font-mono text-[11px] font-bold text-[#07006c] transition hover:bg-[#e1e0ff]"
              key={variable.name}
              onClick={() => insertVariable(variable.name)}
              title={`${variable.label} (ej: ${variable.example})`}
              type="button"
            >
              {`{${variable.name}}`}
            </button>
          ))}
        </div>
      </div>

      {trimmedTemplate ? (
        <div className="rounded-2xl bg-[#f6f3f2] p-3">
          <p className="text-[10px] font-black uppercase tracking-wider text-[#767586]">
            {usingRealData ? "Vista previa" : "Vista previa con datos de ejemplo"}
          </p>
          {preview ? (
            <code className="mt-2 block whitespace-pre-wrap break-all font-mono text-sm text-[#0f766e]">
              {preview}
            </code>
          ) : (
            <p className="mt-2 text-xs font-medium text-[#767586]">
              Falta llenar algún dato que usa este comando (por ejemplo, la IP a verificar).
            </p>
          )}
        </div>
      ) : null}

      {problem ? <p className="text-xs font-bold text-[#ba1a1a]">{problem}</p> : null}

      <div className="grid gap-2 sm:grid-cols-2">
        <Button disabled={saving} onClick={onCancel} variant="secondary">
          <X className="h-4 w-4" />
          Cancelar
        </Button>
        <Button disabled={!canSave} onClick={save} variant="primary">
          <Save className="h-4 w-4" />
          {saving ? "Guardando..." : "Guardar"}
        </Button>
      </div>
    </div>
  );
}
