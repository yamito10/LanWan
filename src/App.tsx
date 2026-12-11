import {
  CalendarCheck,
  ClipboardList,
  Copy,
  Network,
  SpellCheck,
  StickyNote,
  Terminal,
} from "lucide-react";
import type { ReactNode } from "react";
import { lazy, Suspense, useCallback, useEffect, useMemo, useState, useTransition } from "react";

type View = "olt" | "mesaOnt" | "care" | "disponibilidad" | "corrector" | "notes";

const viewLoaders = {
  olt: () =>
    import("./components/OltCommandsView").then((module) => ({
      default: module.OltCommandsView,
    })),
  mesaOnt: () =>
    import("./components/MesaAyudaOntView").then((module) => ({
      default: module.MesaAyudaOntView,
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
  notes: () =>
    import("./components/NotesView").then((module) => ({
      default: module.NotesView,
    })),
} satisfies Record<View, () => Promise<{ default: (props: { onToast: (message: string) => void }) => ReactNode }>>;

const LazyOltCommandsView = lazy(viewLoaders.olt);
const LazyMesaAyudaOntView = lazy(viewLoaders.mesaOnt);
const LazyResumenCareView = lazy(viewLoaders.care);
const LazyDisponibilidadView = lazy(viewLoaders.disponibilidad);
const LazyCorrectorView = lazy(viewLoaders.corrector);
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
    icon: ReactNode;
  }>>(
    () => [
      {
        id: "olt",
        label: "Comandos OLT",
        description: "Diagnostico Huawei",
        icon: <Terminal className="h-4 w-4" />,
      },
      {
        id: "mesaOnt",
        label: "Mesa Ayuda ONT",
        description: "Plantilla tecnica",
        icon: <Copy className="h-4 w-4" />,
      },
      {
        id: "care",
        label: "Resumen CARE",
        description: "Resumen de cliente",
        icon: <ClipboardList className="h-4 w-4" />,
      },
      {
        id: "disponibilidad",
        label: "PL Disponibilidad",
        description: "Fecha y turno",
        icon: <CalendarCheck className="h-4 w-4" />,
      },
      {
        id: "corrector",
        label: "Corrector",
        description: "Ortografia y redaccion",
        icon: <SpellCheck className="h-4 w-4" />,
      },
      {
        id: "notes",
        label: "Notas",
        description: "Tablero visual",
        icon: <StickyNote className="h-4 w-4" />,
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
        <aside className="border-b border-white/80 bg-white/70 p-5 shadow-[0_10px_30px_rgba(0,0,0,0.04)] backdrop-blur-xl lg:sticky lg:top-6 lg:h-[calc(100vh-48px)] lg:w-[290px] lg:shrink-0 lg:rounded-[2rem] lg:border">
          <div className="relative flex items-start justify-between gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#4648d4] text-[#ffffff] shadow-[0_10px_30px_rgba(70,72,212,0.28)]">
              <Network className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#4648d4]">
                  NOC Toolkit
                </p>
                <h1 className="flex items-center gap-2 text-lg font-black tracking-tight text-[#1c1b1b]">
                  LANWAN By RC
                  <span className="rounded-full bg-[#e1e0ff] px-2.5 py-0.5 font-mono text-xs font-black text-[#07006c]">
                    v2.0
                  </span>
                </h1>
              </div>
            </div>
          </div>

          <nav className="mt-8 grid gap-2">
            {navItems.map((item) => (
              <button
                className={classNames(
                  "group flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-all duration-200",
                  activeView === item.id
                    ? "border-[#c0c1ff] bg-[#e1e0ff] text-[#4648d4] shadow-[0_10px_30px_rgba(70,72,212,0.08)]"
                    : "border-transparent text-[#464554] hover:bg-[#ebe7e7] hover:text-[#1c1b1b]",
                )}
                key={item.id}
                onClick={() => changeView(item.id)}
                type="button"
              >
                <span
                  className={classNames(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition",
                    activeView === item.id
                      ? "bg-[#4648d4] text-[#ffffff]"
                      : "bg-[#f6f3f2] text-[#767586] group-hover:text-[#4648d4]",
                  )}
                >
                  {item.icon}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-black">{item.label}</span>
                  <span className="block truncate text-[10px] font-black uppercase tracking-wider opacity-55">
                    {item.description}
                  </span>
                </span>
              </button>
            ))}
          </nav>

          <div className="mt-8 rounded-3xl border border-white/80 bg-[#f6f3f2]/80 p-4">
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
              <div className="view-fade-in rounded-[2rem] border border-white/80 bg-white/70 p-8 text-sm font-black text-[#464554] shadow-[0_10px_30px_rgba(0,0,0,0.045)] backdrop-blur-xl">
                Cargando modulo...
              </div>
            }
          >
            {activeView === "olt" ? <LazyOltCommandsView onToast={notify} /> : null}
            {activeView === "mesaOnt" ? <LazyMesaAyudaOntView onToast={notify} /> : null}
            {activeView === "care" ? <LazyResumenCareView onToast={notify} /> : null}
            {activeView === "disponibilidad" ? <LazyDisponibilidadView onToast={notify} /> : null}
            {activeView === "corrector" ? <LazyCorrectorView onToast={notify} /> : null}
            {activeView === "notes" ? <LazyNotesView onToast={notify} /> : null}
          </Suspense>
        </main>
      </div>

      {/* Futuristic Glowing Toast Notification */}
      {toast ? (
        <div className="fixed bottom-6 right-6 z-50 flex max-w-sm items-center gap-3 rounded-2xl border border-white/80 bg-white/90 px-5 py-3.5 text-xs font-black text-[#1c1b1b] shadow-[0_18px_45px_rgba(49,48,48,0.14)] backdrop-blur-xl">
          <div className="h-2 w-2 rounded-full bg-[#4648d4]" />
          <span>{toast}</span>
        </div>
      ) : null}
    </div>
  );
}

export default App;
