import { LanWanLogo } from "./components/LanWanLogo";
import { MenuIcon } from "./components/MenuIcon";
import type { ReactNode } from "react";
import { lazy, Suspense, useCallback, useEffect, useMemo, useState, useTransition } from "react";

type View = "olt" | "mesaOnt" | "asistenteOnt" | "care" | "disponibilidad" | "corrector" | "correo" | "notes";

const viewLoaders = {
  olt: () =>
    import("./components/OltCommandsView").then((module) => ({
      default: module.OltCommandsView,
    })),
  mesaOnt: () =>
    import("./components/MesaAyudaOntView").then((module) => ({
      default: module.MesaAyudaOntView,
    })),
  asistenteOnt: () =>
    import("./components/AsistenteOntView").then((module) => ({
      default: module.AsistenteOntView,
    })),
  care: () =>
    import("./components/ResumenCareView").then((module) => ({
      default: module.ResumenCareView,
    })),
  disponibilidad: () =>
    import("./components/DisponibilidadView").then((module) => ({
      default: module.DisponibilidadView,
    })),
  corrector: () =>
    import("./components/CorrectorView").then((module) => ({
      default: module.CorrectorView,
    })),
  correo: () =>
    import("./components/CorreoView").then((module) => ({
      default: module.CorreoView,
    })),
  notes: () =>
    import("./components/NotesView").then((module) => ({
      default: module.NotesView,
    })),
} satisfies Record<View, () => Promise<{ default: (props: { onToast: (message: string) => void }) => ReactNode }>>;

const LazyOltCommandsView = lazy(viewLoaders.olt);
const LazyMesaAyudaOntView = lazy(viewLoaders.mesaOnt);
const LazyAsistenteOntView = lazy(viewLoaders.asistenteOnt);
const LazyResumenCareView = lazy(viewLoaders.care);
const LazyDisponibilidadView = lazy(viewLoaders.disponibilidad);
const LazyCorrectorView = lazy(viewLoaders.corrector);
const LazyCorreoView = lazy(viewLoaders.correo);
const LazyNotesView = lazy(viewLoaders.notes);

function classNames(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

function App() {
  const [activeView, setActiveView] = useState<View>("olt");
  const [, startTransition] = useTransition();
  const [toast, setToast] = useState("");
  const navItems = useMemo<Array<{
    id: View;
    label: string;
    description: string;
  }>>(
    () => [
      {
        id: "olt",
        label: "Comandos OLT",
        description: "Diagnostico Huawei",
      },
      {
        id: "mesaOnt",
        label: "Mesa Ayuda ONT",
        description: "Plantilla tecnica",
      },
      {
        id: "asistenteOnt",
        label: "Asistente ONT",
        description: "Modo, VLAN y scripts",
      },
      {
        id: "care",
        label: "Resumen CARE",
        description: "Resumen de cliente",
      },
      {
        id: "disponibilidad",
        label: "PL Disponibilidad",
        description: "Fecha y turno",
      },
      {
        id: "corrector",
        label: "Corrector",
        description: "Ortografia y redaccion",
      },
      {
        id: "correo",
        label: "Correo",
        description: "Escalar a post venta",
      },
      {
        id: "notes",
        label: "Notas",
        description: "Tablero visual",
      },
    ],
    [],
  );

  useEffect(() => {
    if (toast) {
      const timeout = window.setTimeout(() => setToast(""), 3500);
      return () => window.clearTimeout(timeout);
    }
  }, [toast]);

  const notify = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      Object.entries(viewLoaders).forEach(([view, load]) => {
        if (view !== activeView) void load();
      });
    }, 600);
    return () => window.clearTimeout(timeout);
  }, [activeView]);

  function changeView(view: View) {
    startTransition(() => setActiveView(view));
  }

  return (
    <div className="app-shell min-h-screen font-sans selection:bg-[#e1e0ff] selection:text-[#07006c]">
      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-[1500px] flex-col gap-0 lg:flex-row lg:p-6">
        <aside className="glass-panel rounded-b-[2rem] border-x-0 border-t-0 p-5 lg:sticky lg:top-6 lg:flex lg:h-[calc(100vh-48px)] lg:w-[290px] lg:shrink-0 lg:flex-col lg:overflow-y-auto lg:rounded-[2rem] lg:border-x-[1.5px] lg:border-t-[1.5px] scrollbar-thin">
          <div className="relative flex items-start justify-between gap-3">
            <LanWanLogo className="h-12 w-12 shrink-0 drop-shadow-[0_10px_18px_rgba(47,46,190,0.3)]" />
            <div className="min-w-0 flex-1">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#4648d4]">
                  NOC Toolkit
                </p>
                <h1 className="flex items-center gap-2 text-lg font-black tracking-tight text-[#1c1b1b]">
                  LanWan
                  <span className="rounded-full bg-[#e1e0ff] px-2.5 py-0.5 font-mono text-xs font-black text-[#07006c]">
                    v2.0
                  </span>
                </h1>
              </div>
            </div>
          </div>

          <nav className="mt-8 grid gap-2 lg:mb-6" aria-label="Módulos">
            {navItems.map((item) => (
              <button
                aria-current={activeView === item.id ? "page" : undefined}
                className={classNames(
                  "group relative flex w-full items-center gap-3 rounded-2xl text-left transition-all duration-200",
                  activeView === item.id
                    ? "border-2 border-[#4648d4] bg-white/80 py-[11px] pl-[19px] pr-[15px] text-[#2f2ebe] shadow-[0_8px_22px_rgba(70,72,212,0.2)]"
                    : "border border-white/75 bg-white/30 px-4 py-3 text-[#464554] hover:border-[#a5a6ff] hover:bg-white/65 hover:text-[#1c1b1b]",
                )}
                key={item.id}
                onClick={() => changeView(item.id)}
                type="button"
              >
                {activeView === item.id ? (
                  <span aria-hidden="true" className="mint-bar absolute bottom-3 left-[5px] top-3 w-1 rounded-full" />
                ) : null}
                <MenuIcon
                  className={classNames(
                    "h-9 w-9 shrink-0 transition duration-200",
                    activeView === item.id
                      ? "drop-shadow-[0_6px_12px_rgba(47,46,190,0.35)]"
                      : "group-hover:-translate-y-px group-hover:drop-shadow-[0_6px_12px_rgba(47,46,190,0.25)]",
                  )}
                  name={item.id}
                />
                <span className="min-w-0">
                  <span className="block text-sm font-black">{item.label}</span>
                  <span className="block truncate text-[10px] font-black uppercase tracking-wider opacity-55">
                    {item.description}
                  </span>
                </span>
              </button>
            ))}
          </nav>

          <div className="mt-8 rounded-3xl border-[1.5px] border-[#4648d4]/45 bg-white/40 p-4 lg:mt-auto">
            <p className="text-[10px] font-black uppercase tracking-widest text-[#767586]">
              Consola local LAN/WAN
            </p>
            <p className="mt-2 text-xs font-medium leading-relaxed text-[#464554]">
              Herramientas sin persistencia para diagnostico y notas operativas.
            </p>
          </div>

        </aside>

        <main className="flex-1 px-5 py-6 lg:px-8">
          <Suspense
            fallback={
              <div className="view-fade-in glass-card rounded-[2rem] p-8 text-sm font-black text-[#464554]">
                Cargando modulo...
              </div>
            }
          >
            {activeView === "olt" ? <LazyOltCommandsView onToast={notify} /> : null}
            {activeView === "mesaOnt" ? <LazyMesaAyudaOntView onToast={notify} /> : null}
            {activeView === "asistenteOnt" ? <LazyAsistenteOntView onToast={notify} /> : null}
            {activeView === "care" ? <LazyResumenCareView onToast={notify} /> : null}
            {activeView === "disponibilidad" ? <LazyDisponibilidadView onToast={notify} /> : null}
            {activeView === "corrector" ? <LazyCorrectorView onToast={notify} /> : null}
            {activeView === "correo" ? <LazyCorreoView onToast={notify} /> : null}
            {activeView === "notes" ? <LazyNotesView onToast={notify} /> : null}
          </Suspense>
        </main>
      </div>

      {/* Aviso flotante con el marco índigo del menú */}
      {toast ? (
        <div
          className="glass-panel fixed bottom-6 right-6 z-[60] flex max-w-sm items-center gap-3 rounded-2xl px-5 py-3.5 text-xs font-black text-[#1c1b1b]"
          role="status"
        >
          <div className="mint-bar h-2.5 w-2.5 shrink-0 rounded-full" />
          <span>{toast}</span>
        </div>
      ) : null}
    </div>
  );
}

export default App;
