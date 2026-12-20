import { useEffect, useRef, useState } from "react";
import type { ClipboardEvent, ReactNode } from "react";
import { OntCheck } from "./OntCheck";

export type EstadoPegado = "none" | "ok" | "warn";

const reducido = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const estilos: Record<EstadoPegado, string> = {
  none: "border-2 border-dashed border-[#a5a6ff] bg-white/45 hover:border-solid hover:border-[#4648d4] hover:bg-white/85",
  ok: "border-2 border-[#10b981] bg-[#dff5ea]/80",
  warn: "border-2 border-[#f0b44c] bg-[#fff8eb]/90",
};

const detalleColor: Record<EstadoPegado, string> = {
  none: "text-[#464554]",
  ok: "text-[#14532d]",
  warn: "text-[#8a5208]",
};

/**
 * Botón que pega lo que hay en el portapapeles con un clic.
 * Si el navegador no deja leer el portapapeles, muestra un recuadro para pegar con Ctrl+V.
 */
export function PasteButton({
  id,
  icono,
  estado = "none",
  etiqueta,
  detalle,
  texto,
  onPegar,
  onQuitar,
  autoFocus,
}: {
  id: string;
  icono: ReactNode;
  estado?: EstadoPegado;
  etiqueta: string;
  detalle: string;
  texto: string;
  onPegar: (texto: string) => void;
  onQuitar: () => void;
  autoFocus?: boolean;
}) {
  const [pegados, setPegados] = useState(0); // cuenta los pegados para repetir la animación
  const [manual, setManual] = useState(false);
  const [error, setError] = useState("");
  const [ver, setVer] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const animado = useRef(0);

  const animar = (cuadros: Keyframe[], ms: number) => {
    if (!caja.current?.animate || reducido()) return;
    caja.current.animate(cuadros, { duration: ms, easing: "cubic-bezier(.2, .8, .2, 1)" });
  };

  // Pulso verde (o ámbar si no se reconoció el texto) cada vez que se pega
  useEffect(() => {
    if (!pegados || animado.current === pegados) return;
    animado.current = pegados;
    if (!caja.current?.animate || reducido()) return;
    const c = estado === "ok" ? "16, 185, 129" : "217, 119, 6";
    caja.current.animate(
      [
        { transform: "scale(1)", boxShadow: `0 0 0 0 rgba(${c}, .45)` },
        { transform: "scale(1.025)", offset: 0.35 },
        { transform: "scale(1)", boxShadow: `0 0 0 14px rgba(${c}, 0)` },
      ],
      { duration: 560, easing: "cubic-bezier(.2, .8, .2, 1)" },
    );
  }, [pegados, estado]);

  const fallo = (mensaje: string) => {
    setError(mensaje);
    animar(
      [
        { transform: "translateX(0)" },
        { transform: "translateX(-7px)" },
        { transform: "translateX(6px)" },
        { transform: "translateX(-4px)" },
        { transform: "translateX(2px)" },
        { transform: "translateX(0)" },
      ],
      380,
    );
  };

  const aceptar = (t: string | null | undefined) => {
    if (!t || !t.trim()) {
      fallo("El portapapeles está vacío: copia primero el texto en la NCE.");
      return;
    }
    setError("");
    setManual(false);
    setVer(false);
    setPegados((x) => x + 1);
    onPegar(t.replace(/\r\n?/g, "\n"));
  };

  const leer = async () => {
    if (!navigator.clipboard?.readText) {
      setManual(true);
      setError("Este navegador no deja pegar con un clic. Pega aquí con Ctrl+V.");
      return;
    }
    try {
      aceptar(await navigator.clipboard.readText());
    } catch {
      setManual(true);
      setError("El navegador no dio permiso para leer el portapapeles. Pega aquí con Ctrl+V.");
    }
  };

  // Ctrl+V con el botón seleccionado, o en el recuadro de respaldo
  const alPegar = (event: ClipboardEvent<HTMLDivElement>) => {
    const t = event.clipboardData?.getData("text");
    if (t == null) return;
    event.preventDefault();
    aceptar(t);
  };

  return (
    <div className="grid min-w-0 content-start gap-2 rounded-2xl" data-pegado={estado} onPaste={alPegar} ref={caja}>
      <button
        className={`relative flex w-full items-center gap-3 overflow-hidden rounded-2xl px-4 py-3.5 text-left transition duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#4648d4]/20 active:scale-[0.98] ${estilos[estado]}`}
        data-autofocus={autoFocus ? "" : undefined}
        id={id}
        onClick={() => void leer()}
        type="button"
      >
        {pegados ? <span aria-hidden="true" className="ont-brillo" key={pegados} /> : null}
        <span
          aria-hidden="true"
          className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${estado === "none" ? "bg-[#e1e0ff] text-[#4648d4]" : ""}`}
        >
          {estado === "none" ? (
            <svg
              className="h-6 w-6"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.8"
              viewBox="0 0 24 24"
            >
              {icono}
            </svg>
          ) : (
            <OntCheck estado={estado} firma={String(pegados)} size={30} />
          )}
        </span>
        <span className="grid min-w-0">
          <span className="text-sm font-black text-[#1c1b1b]">{etiqueta}</span>
          <span className={`text-xs font-semibold [overflow-wrap:anywhere] ${detalleColor[estado]}`}>{detalle}</span>
        </span>
      </button>

      {texto ? (
        <div className="flex gap-4 px-1">
          <button
            className="text-xs font-black text-[#4648d4] underline underline-offset-2"
            onClick={() => setVer((v) => !v)}
            type="button"
          >
            {ver ? "Ocultar texto" : "Ver texto"}
          </button>
          <button
            className="text-xs font-black text-[#4648d4] underline underline-offset-2"
            onClick={() => {
              setVer(false);
              onQuitar();
            }}
            type="button"
          >
            Quitar
          </button>
        </div>
      ) : null}

      {error ? (
        <p className="px-1 text-xs font-bold text-[#ba1a1a]" role="alert">
          {error}
        </p>
      ) : null}
      {manual ? (
        <textarea
          aria-label="Pegar texto"
          autoFocus
          className="field min-h-20 font-mono text-sm"
          onChange={() => {}}
          placeholder="Pega aquí con Ctrl+V"
          rows={3}
          spellCheck={false}
          value=""
        />
      ) : null}
      {ver && texto ? (
        <pre className="glass-code ont-fade-in scrollbar-thin max-h-44 overflow-auto whitespace-pre-wrap rounded-xl px-3 py-2.5 font-mono text-xs leading-relaxed [overflow-wrap:anywhere]">
          {texto}
        </pre>
      ) : null}
    </div>
  );
}
