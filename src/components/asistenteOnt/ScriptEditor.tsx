import { ArrowDown, ArrowUp, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "../Button";
import { OntModal } from "./OntModal";
import {
  CAMPOS_SCRIPT,
  SCRIPTS,
  armarScript,
  sonOriginales,
  type OntCliente,
  type OntScript,
} from "../../lib/asistenteOntScripts";

const copia = (lista: OntScript[]) => lista.map((s) => ({ ...s }));

/** Modal para editar, agregar, ordenar o quitar scripts sin tocar código. Se monta al abrirse. */
export function ScriptEditor({
  scripts,
  cliente,
  onCerrar,
  onGuardar,
}: {
  scripts: OntScript[];
  cliente: OntCliente;
  onCerrar: () => void;
  onGuardar: (lista: OntScript[]) => void;
}) {
  const [lista, setLista] = useState(() => copia(scripts));
  const [sel, setSel] = useState(() => scripts[0]?.id);
  const [confirmar, setConfirmar] = useState<"borrar" | "restaurar" | null>(null);
  const texto = useRef<HTMLTextAreaElement>(null);

  const actual = lista.find((s) => s.id === sel) || lista[0];
  const cambiar = (campo: "nombre" | "texto", valor: string) =>
    setLista((l) => l.map((s) => (s.id === actual?.id ? { ...s, [campo]: valor } : s)));
  const vacios = lista.filter((s) => !s.nombre.trim() || !s.texto.trim());

  const agregar = () => {
    let n = lista.length + 1;
    while (lista.some((s) => s.id === `c${n}`)) n += 1;
    const nuevo = { id: `c${n}`, nombre: "Nuevo script", texto: "" };
    setLista((l) => [...l, nuevo]);
    setSel(nuevo.id);
    setConfirmar(null);
    window.setTimeout(() => texto.current?.focus(), 50);
  };

  const borrar = () => {
    if (!actual) return;
    if (confirmar !== "borrar") {
      setConfirmar("borrar");
      return;
    }
    const resto = lista.filter((s) => s.id !== actual.id);
    setLista(resto);
    setSel(resto[0]?.id);
    setConfirmar(null);
  };

  const restaurar = () => {
    if (confirmar !== "restaurar") {
      setConfirmar("restaurar");
      return;
    }
    setLista(copia(SCRIPTS));
    setSel(SCRIPTS[0].id);
    setConfirmar(null);
  };

  const mover = (d: number) => {
    if (!actual) return;
    const i = lista.findIndex((s) => s.id === actual.id);
    const j = i + d;
    if (j < 0 || j >= lista.length) return;
    const l = [...lista];
    [l[i], l[j]] = [l[j], l[i]];
    setLista(l);
  };

  const insertarCampo = (k: string) => {
    if (!actual) return;
    const el = texto.current;
    const marca = `{${k}}`;
    if (!el) {
      cambiar("texto", actual.texto + marca);
      return;
    }
    const ini = el.selectionStart ?? actual.texto.length;
    const fin = el.selectionEnd ?? ini;
    cambiar("texto", actual.texto.slice(0, ini) + marca + actual.texto.slice(fin));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(ini + marca.length, ini + marca.length);
    });
  };

  const guardar = () => {
    if (vacios.length || !lista.length) return;
    onGuardar(lista.map((s) => ({ ...s, nombre: s.nombre.trim(), texto: s.texto.trim() })));
  };

  return (
    <OntModal
      ancho={900}
      onCerrar={onCerrar}
      pie={
        <>
          <Button
            className={confirmar === "restaurar" ? "border-[#ba1a1a]! text-[#ba1a1a]!" : ""}
            disabled={sonOriginales(lista)}
            onClick={restaurar}
            variant="secondary"
          >
            <RotateCcw className="h-4 w-4" />
            {confirmar === "restaurar" ? "¿Seguro? Restaurar originales" : "Restaurar originales"}
          </Button>
          <span className="hidden flex-1 sm:block" />
          <Button onClick={onCerrar} variant="secondary">
            Cancelar
          </Button>
          <Button disabled={vacios.length > 0 || !lista.length} onClick={guardar}>
            Guardar scripts
          </Button>
        </>
      }
      titulo="Editar scripts"
    >
      <div className="grid gap-5 md:grid-cols-[220px_minmax(0,1fr)] md:items-start">
        <div aria-label="Scripts" className="grid grid-cols-2 gap-2 md:grid-cols-1" role="listbox">
          {lista.map((s) => {
            const elegido = s.id === actual?.id;
            const mal = !s.nombre.trim() || !s.texto.trim();
            return (
              <button
                aria-selected={elegido}
                className={[
                  "relative rounded-xl px-3 py-2.5 text-left text-sm font-black transition",
                  elegido
                    ? "border-2 border-[#4648d4] bg-white/90 pl-[19px] text-[#2f2ebe] shadow-[0_6px_16px_rgba(70,72,212,0.16)]"
                    : mal
                      ? "border border-[#ffb4ab] bg-white/55 text-[#93000a]"
                      : "border border-white/90 bg-white/45 text-[#464554] hover:border-[#a5a6ff] hover:bg-white/75",
                ].join(" ")}
                key={s.id}
                onClick={() => {
                  setSel(s.id);
                  setConfirmar(null);
                }}
                role="option"
                type="button"
              >
                {elegido ? (
                  <span aria-hidden="true" className="mint-bar absolute bottom-2.5 left-[5px] top-2.5 w-1 rounded-full" />
                ) : null}
                {s.nombre.trim() || "Sin nombre"}
              </button>
            );
          })}
          <Button className="col-span-2 mt-1 md:col-span-1" onClick={agregar} variant="secondary">
            <Plus className="h-4 w-4" />
            Agregar script
          </Button>
        </div>

        {actual ? (
          <div className="grid gap-4">
            <label className="block">
              <span className="text-[11px] font-black uppercase tracking-wider text-[#464554]">Nombre del botón</span>
              <input
                autoComplete="off"
                className="field field-strong mt-2 h-11"
                id="ont-ed-nombre"
                onChange={(event) => cambiar("nombre", event.target.value)}
                value={actual.nombre}
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-black uppercase tracking-wider text-[#464554]">Texto del script</span>
              <textarea
                className="field mt-2 min-h-36 text-sm leading-relaxed"
                id="ont-ed-texto"
                onChange={(event) => cambiar("texto", event.target.value)}
                placeholder="Cliente reporta…"
                ref={texto}
                rows={6}
                value={actual.texto}
              />
            </label>
            <div>
              <p className="text-[11px] font-black uppercase tracking-wider text-[#464554]">Insertar dato del cliente</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {CAMPOS_SCRIPT.map((c) => (
                  <button
                    className="glass-chip rounded-full px-3 py-1.5 font-mono text-xs font-bold text-[#2f2ebe]"
                    key={c.k}
                    onClick={() => insertarCampo(c.k)}
                    title={c.d}
                    type="button"
                  >
                    {`{${c.k}}`}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs font-medium text-[#767586]">
                Se rellenan solos al copiar. Si el dato no está capturado, queda vacío.
              </p>
            </div>
            <div className="rounded-2xl border border-[#10b981]/50 bg-[#dff5ea]/70 px-4 py-3">
              <p className="text-[11px] font-black uppercase tracking-wider text-[#14532d]">
                Así se copiará con el cliente actual
              </p>
              <p className="mt-1.5 text-sm font-medium leading-relaxed text-[#1c1b1b]" data-ont-vista>
                {armarScript(actual.texto, cliente) || "Escribe el texto del script."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button disabled={lista[0]?.id === actual.id} onClick={() => mover(-1)} variant="secondary">
                <ArrowUp className="h-4 w-4" />
                Subir
              </Button>
              <Button disabled={lista[lista.length - 1]?.id === actual.id} onClick={() => mover(1)} variant="secondary">
                <ArrowDown className="h-4 w-4" />
                Bajar
              </Button>
              <span className="flex-1" />
              <Button
                className={confirmar === "borrar" ? "border-[#ba1a1a]! bg-[#ffdad6]! text-[#93000a]!" : ""}
                onClick={borrar}
                variant="secondary"
              >
                <Trash2 className="h-4 w-4" />
                {confirmar === "borrar" ? "¿Seguro? Eliminar" : "Eliminar script"}
              </Button>
            </div>
            {vacios.length ? (
              <p className="text-sm font-bold text-[#ba1a1a]">Cada script necesita nombre y texto para poder guardar.</p>
            ) : null}
          </div>
        ) : (
          <p className="text-sm font-medium text-[#464554]">No hay scripts. Agrega uno o restaura los originales.</p>
        )}
      </div>
    </OntModal>
  );
}
