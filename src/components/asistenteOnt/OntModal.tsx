import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import type { ReactNode } from "react";

/** Modal de vidrio con el marco índigo del menú. Se cierra con Esc, con la X o con clic fuera. */
export function OntModal({
  titulo,
  eyebrow = "Asistente ONT",
  onCerrar,
  children,
  pie,
  ancho = 640,
}: {
  titulo: string;
  eyebrow?: string;
  onCerrar: () => void;
  children: ReactNode;
  pie?: ReactNode;
  ancho?: number;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const cerrar = useRef(onCerrar);

  useEffect(() => {
    cerrar.current = onCerrar;
  }, [onCerrar]);

  useEffect(() => {
    const tecla = (event: KeyboardEvent) => {
      if (event.key === "Escape") cerrar.current();
    };
    window.addEventListener("keydown", tecla);
    const t = window.setTimeout(() => {
      const destino =
        panel.current?.querySelector<HTMLElement>("[data-autofocus]") ??
        panel.current?.querySelector<HTMLElement>("[data-modal-body] textarea, [data-modal-body] input") ??
        panel.current?.querySelector<HTMLElement>("button");
      destino?.focus();
    }, 60);
    return () => {
      window.removeEventListener("keydown", tecla);
      window.clearTimeout(t);
    };
  }, []);

  // Se dibuja en <body> para cubrir toda la ventana aunque un contenedor tenga vidrio (backdrop-filter).
  return createPortal(
    <div
      className="glass-backdrop ont-fade-in fixed inset-0 z-50 grid place-items-center p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCerrar();
      }}
    >
      <div
        aria-label={titulo}
        aria-modal="true"
        className="glass-panel glass-panel-solid ont-modal-in flex max-h-[calc(100dvh-32px)] w-full flex-col rounded-[2rem] text-[#1c1b1b]"
        ref={panel}
        role="dialog"
        style={{ maxWidth: ancho }}
      >
        <div className="flex items-start justify-between gap-4 px-6 pt-6">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#4648d4]">{eyebrow}</p>
            <h2 className="mt-1 text-2xl font-black tracking-tight">{titulo}</h2>
          </div>
          <button
            aria-label="Cerrar"
            className="glass-chip flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#464554] transition hover:rotate-90 hover:text-[#1c1b1b]"
            onClick={onCerrar}
            type="button"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="scrollbar-thin grid gap-5 overflow-auto px-6 pb-2 pt-5" data-modal-body>
          {children}
        </div>
        {pie ? (
          <div className="mt-3 flex flex-wrap items-center justify-end gap-3 border-t border-[#a5a6ff]/50 px-6 py-5">{pie}</div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
