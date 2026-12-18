import {
  CalendarDays,
  Check,
  Copy,
  Edit3,
  Filter,
  Lock,
  LogOut,
  Pin,
  Plus,
  Search,
  ShieldCheck,
  SortDesc,
  Star,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  createNote,
  emptyNoteDraft,
  loadNotes,
  noteToDraft,
  noteTones,
  updateNote,
  type Note,
  type NoteDraft,
  type NoteTone,
} from "../lib/notes";
import {
  checkIsAdmin,
  deleteNoteById,
  fetchNotes,
  insertNote,
  markLocalNotesImported,
  onSessionChange,
  saveNote,
  signIn,
  signOut,
  subscribeToNotes,
  upsertNotes,
  wereLocalNotesImported,
} from "../lib/notesDb";

type SortMode = "manual" | "updated" | "created" | "title";
type FilterMode = "all" | NoteTone | "pinned";

const toneStyles: Record<NoteTone, string> = {
  operacion: "bg-[#e1e0ff] text-[#07006c]",
  cliente: "bg-[#dff5ea] text-[#14532d]",
  tecnico: "bg-[#dff3ff] text-[#075985]",
  personal: "bg-[#e5e1ea] text-[#48464d]",
};

const noteGlows: Record<NoteTone, string> = {
  operacion: "from-[#e1e0ff]",
  cliente: "from-[#dff5ea]",
  tecnico: "from-[#dff3ff]",
  personal: "from-[#e5e1ea]",
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("es-MX", {
    day: "2-digit",
    month: "short",
  }).format(new Date(value));
}

function findToneLabel(tone: NoteTone) {
  return noteTones.find((item) => item.id === tone)?.label ?? "Nota";
}

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

/** Copia al portapapeles; si el navegador no deja, usa el método clásico. */
async function copyText(text: string) {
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

function getMexicoCentralTime(date = new Date()) {
  return new Intl.DateTimeFormat("es-MX", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "America/Mexico_City",
  }).format(date);
}

export function NotesView({ onToast }: { onToast: (message: string) => void }) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState("");
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [localNotes, setLocalNotes] = useState<Note[]>(() =>
    wereLocalNotesImported() ? [] : loadNotes(),
  );
  const [importing, setImporting] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<NoteDraft>(emptyNoteDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterMode>("all");
  const [sortMode, setSortMode] = useState<SortMode>("manual");
  const [composerOpen, setComposerOpen] = useState(false);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [clockDate, setClockDate] = useState(() => new Date());
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const reloadNotes = useCallback(async () => {
    try {
      const next = await fetchNotes();
      setNotes(next);
      setLoadState("ready");
      setLoadError("");
    } catch (error) {
      setLoadError(errorMessage(error, "No se pudieron cargar las notas."));
      setLoadState((current) => (current === "ready" ? "ready" : "error"));
    }
  }, []);

  // Carga inicial + cambios en vivo de cualquier administrador.
  useEffect(() => {
    let timer: number | undefined;
    const initial = window.setTimeout(() => void reloadNotes(), 0);
    const unsubscribe = subscribeToNotes(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void reloadNotes(), 250);
    });
    const onVisible = () => {
      if (document.visibilityState === "visible") void reloadNotes();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(initial);
      window.clearTimeout(timer);
      unsubscribe();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [reloadNotes]);

  // Sesión del administrador (se conserva en este navegador).
  useEffect(() => {
    let active = true;
    const unsubscribe = onSessionChange((next) => {
      // Fuera del callback de Supabase para no bloquear su cola de sesión.
      window.setTimeout(async () => {
        const admin = next ? await checkIsAdmin() : false;
        if (!active) return;
        setSession(next);
        setIsAdmin(admin);
      }, 0);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => setClockDate(new Date()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  const filteredNotes = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const next = notes.filter((note) => {
      const matchesFilter =
        filter === "all" ||
        (filter === "pinned" && note.pinned) ||
        (filter !== "pinned" && note.tone === filter);
      const matchesQuery =
        !normalizedQuery ||
        `${note.title} ${note.body}`.toLowerCase().includes(normalizedQuery);
      return matchesFilter && matchesQuery;
    });

    next.sort((a, b) => {
      if (sortMode === "manual") return a.order - b.order;
      if (sortMode === "title") return a.title.localeCompare(b.title, "es");
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      const field = sortMode === "created" ? "createdAt" : "updatedAt";
      return new Date(b[field]).getTime() - new Date(a[field]).getTime();
    });

    return next;
  }, [filter, notes, query, sortMode]);

  const editingNote = editingId ? notes.find((note) => note.id === editingId) : null;
  const viewingNote = viewingId ? notes.find((note) => note.id === viewingId) : null;

  function openNewComposer() {
    setEditingId(null);
    setDraft(emptyNoteDraft);
    setComposerOpen(true);
  }

  function closeComposer() {
    setComposerOpen(false);
    setEditingId(null);
    setDraft(emptyNoteDraft);
  }

  // Aplica el cambio en pantalla de inmediato y lo guarda en Supabase.
  // Si falla, avisa y vuelve a cargar lo que realmente hay en la base.
  function persist(action: () => Promise<void>, success?: string) {
    action()
      .then(() => {
        if (success) onToast(success);
      })
      .catch((error: unknown) => {
        onToast(errorMessage(error, "No se pudo guardar el cambio."));
        void reloadNotes();
      });
  }

  function submitNote() {
    if (!isAdmin) return;
    if (!draft.title.trim() && !draft.body.trim()) {
      onToast("Agrega titulo o contenido para guardar la nota.");
      return;
    }

    if (editingNote) {
      const updated = updateNote(editingNote, draft);
      setNotes((current) => current.map((note) => (note.id === updated.id ? updated : note)));
      persist(() => saveNote(updated), "Nota actualizada.");
    } else {
      const minOrder = Math.min(0, ...notes.map((note) => note.order));
      const created = { ...createNote(draft), order: minOrder - 1 };
      setNotes((current) => [created, ...current]);
      setSortMode("manual");
      persist(() => insertNote(created), "Nota agregada.");
    }

    closeComposer();
  }

  function editNote(note: Note) {
    setViewingId(null);
    setEditingId(note.id);
    setDraft(noteToDraft(note));
    setComposerOpen(true);
  }

  function deleteNote(id: string) {
    if (!isAdmin) return;
    if (!window.confirm("¿Eliminar esta nota? Se borrará para todo el equipo.")) return;
    setNotes((current) => current.filter((note) => note.id !== id));
    if (editingId === id) closeComposer();
    if (viewingId === id) setViewingId(null);
    persist(() => deleteNoteById(id), "Nota eliminada.");
  }

  function togglePinned(note: Note) {
    if (!isAdmin) return;
    const updated = { ...note, pinned: !note.pinned, updatedAt: new Date().toISOString() };
    setNotes((current) => current.map((item) => (item.id === note.id ? updated : item)));
    persist(() => saveNote(updated));
  }

  async function importLocalNotes() {
    if (!isAdmin || !localNotes.length) return;
    setImporting(true);
    try {
      const maxOrder = Math.max(0, ...notes.map((note) => note.order));
      const prepared = [...localNotes]
        .sort((a, b) => a.order - b.order)
        .map((note, index) => ({
          ...note,
          id: uuidPattern.test(note.id) ? note.id : crypto.randomUUID(),
          title: note.title.trim().slice(0, 300) || "Nota sin titulo",
          body: note.body.slice(0, 20000),
          order: maxOrder + 1 + index,
        }));
      await upsertNotes(prepared, { ignoreExisting: true });
      markLocalNotesImported();
      setLocalNotes([]);
      onToast(`${prepared.length} notas subidas para todo el equipo.`);
      await reloadNotes();
    } catch (error) {
      onToast(errorMessage(error, "No se pudieron subir las notas."));
    } finally {
      setImporting(false);
    }
  }

  // Copia todo el contenido de la nota (o el título si no tiene contenido).
  async function copyNote(note: Note) {
    const text = note.body.trim() ? note.body : note.title;
    if (await copyText(text)) {
      setCopiedId(note.id);
      window.setTimeout(() => setCopiedId((current) => (current === note.id ? null : current)), 1500);
      onToast("Nota copiada.");
    } else {
      onToast("No se pudo copiar la nota.");
    }
  }

  function dismissLocalNotes() {
    markLocalNotesImported();
    setLocalNotes([]);
  }

  async function logout() {
    await signOut();
    closeComposer();
    onToast("Sesión cerrada.");
  }

  function reorderNotes(targetId: string) {
    if (!isAdmin || !draggingId || draggingId === targetId) return;
    const visibleIds = filteredNotes.map((note) => note.id);
    const draggedVisibleIndex = visibleIds.indexOf(draggingId);
    const targetVisibleIndex = visibleIds.indexOf(targetId);
    if (draggedVisibleIndex < 0 || targetVisibleIndex < 0) return;

    const [movedId] = visibleIds.splice(draggedVisibleIndex, 1);
    visibleIds.splice(targetVisibleIndex, 0, movedId);

    const byId = new Map(notes.map((note) => [note.id, note]));
    const visibleSet = new Set(visibleIds);
    const movedVisibleNotes = visibleIds
      .map((id) => byId.get(id))
      .filter((note): note is Note => Boolean(note));
    const hiddenNotes = notes
      .filter((note) => !visibleSet.has(note.id))
      .sort((a, b) => a.order - b.order);
    const next = [...movedVisibleNotes, ...hiddenNotes].map((note, index) => ({
      ...note,
      order: index,
    }));
    const changed = next.filter((note) => byId.get(note.id)?.order !== note.order);

    setNotes(next);
    setSortMode("manual");
    persist(() => upsertNotes(changed), "Orden de notas actualizado.");
  }

  function finishDrag() {
    setDraggingId(null);
    setDragOverId(null);
  }

  return (
    <div className="view-fade-in -mx-5 -my-6 min-h-[calc(100vh-48px)] bg-[#fcf9f8] px-5 py-8 text-[#1c1b1b] lg:-mx-8 lg:px-10">
      <div className="mx-auto max-w-[1240px]">
        <header className="flex flex-col gap-6 pb-12 2xl:flex-row 2xl:items-end 2xl:justify-between">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:gap-10">
            <div className="lg:w-[13.5rem] lg:shrink-0">
              <p className="text-lg font-medium text-[#464554]">
                {loadState === "loading"
                  ? "Cargando notas del equipo..."
                  : loadState === "error"
                    ? "Sin conexión con las notas del equipo."
                    : notes.length
                    ? `Tienes ${notes.length} notas listas para consulta.`
                    : isAdmin
                      ? "Crea la primera nota operativa para el equipo."
                      : "Aún no hay notas publicadas."}
              </p>
              <div className="mt-4">
                {isAdmin ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#dff5ea] px-3 py-1 text-xs font-black text-[#14532d]">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Administrador
                    </span>
                    <button
                      className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[#767586] transition hover:bg-[#ebe7e7] hover:text-[#1c1b1b]"
                      onClick={() => void logout()}
                      type="button"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span className="text-xs font-black">Salir</span>
                    </button>
                  </div>
                ) : session ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ffdad6] px-3 py-1 text-xs font-black text-[#93000a]">
                      Sin permiso de edición
                    </span>
                    <button
                      className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[#767586] transition hover:bg-[#ebe7e7] hover:text-[#1c1b1b]"
                      onClick={() => void logout()}
                      type="button"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span className="text-xs font-black">Salir</span>
                    </button>
                  </div>
                ) : (
                  <button
                    className="inline-flex items-center gap-2 rounded-full bg-[#ebe7e7] px-3 py-1.5 text-[#464554] transition hover:bg-[#e1e0ff] hover:text-[#4648d4]"
                    onClick={() => setLoginOpen(true)}
                    type="button"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    <span className="text-xs font-black">Acceso administrador</span>
                  </button>
                )}
              </div>
            </div>

            <div className="rounded-[1.75rem] border border-white/80 bg-white/70 px-6 py-4 shadow-[0_10px_30px_rgba(0,0,0,0.04)] backdrop-blur-xl">
              <p className="text-xs font-black uppercase tracking-[0.18em] text-[#767586]">
                Centro de México
              </p>
              <p className="mt-1 font-mono text-5xl font-black leading-none tracking-tight text-[#4648d4] md:text-6xl">
                {getMexicoCentralTime(clockDate)}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="flex h-12 min-w-[280px] items-center gap-3 rounded-2xl border border-white/80 bg-white/70 px-4 shadow-[0_10px_30px_rgba(0,0,0,0.04)] backdrop-blur-xl transition focus-within:bg-white focus-within:ring-4 focus-within:ring-[#4648d4]/10">
              <Search className="h-4 w-4 text-[#767586]" />
              <input
                className="w-full border-0 bg-transparent text-sm font-semibold text-[#1c1b1b] outline-none placeholder:text-[#767586]"
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar notas..."
                value={query}
              />
            </label>

            <label className="flex h-12 items-center gap-2 rounded-2xl bg-[#ebe7e7] px-4 text-sm font-bold text-[#1c1b1b] transition hover:bg-[#e5e2e1]">
              <Filter className="h-4 w-4" />
              <select
                className="border-0 bg-transparent font-bold outline-none"
                onChange={(event) => setFilter(event.target.value as FilterMode)}
                value={filter}
              >
                <option value="all">Todas</option>
                <option value="pinned">Fijadas</option>
                {noteTones.map((tone) => (
                  <option key={tone.id} value={tone.id}>
                    {tone.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex h-12 items-center gap-2 rounded-2xl bg-[#ebe7e7] px-4 text-sm font-bold text-[#1c1b1b] transition hover:bg-[#e5e2e1]">
              <SortDesc className="h-4 w-4" />
              <select
                className="border-0 bg-transparent font-bold outline-none"
                onChange={(event) => setSortMode(event.target.value as SortMode)}
                value={sortMode}
              >
                <option value="manual">Manual</option>
                <option value="updated">Recientes</option>
                <option value="created">Creadas</option>
                <option value="title">Titulo</option>
              </select>
            </label>
          </div>
        </header>

        {isAdmin && localNotes.length && loadState === "ready" ? (
          <div className="mb-6 flex flex-col gap-3 rounded-[1.5rem] border border-[#c0c1ff] bg-[#f7f6ff] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm font-semibold text-[#464554]">
              Tienes <strong className="font-black text-[#1c1b1b]">{localNotes.length} notas</strong>{" "}
              guardadas solo en este navegador. ¿Quieres subirlas para que las vea todo el equipo?
            </p>
            <div className="flex shrink-0 items-center gap-2">
              <button
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#4648d4] px-4 text-[#ffffff] transition hover:bg-[#3537c4] disabled:opacity-60"
                disabled={importing}
                onClick={() => void importLocalNotes()}
                type="button"
              >
                <UploadCloud className="h-4 w-4" />
                <span className="text-sm font-black">{importing ? "Subiendo..." : "Subir notas"}</span>
              </button>
              <button
                className="inline-flex h-10 items-center rounded-full px-3 text-[#767586] transition hover:bg-[#ebe7e7] hover:text-[#1c1b1b]"
                disabled={importing}
                onClick={dismissLocalNotes}
                type="button"
              >
                <span className="text-sm font-black">No, gracias</span>
              </button>
            </div>
          </div>
        ) : null}

        {loadState === "loading" ? (
          <div className="flex min-h-[300px] items-center justify-center rounded-[2rem] border border-white/80 bg-white/55 p-8 text-center text-sm font-black uppercase tracking-wider text-[#767586] shadow-[0_10px_30px_rgba(0,0,0,0.035)]">
            Cargando notas...
          </div>
        ) : loadState === "error" ? (
          <div className="flex min-h-[300px] flex-col items-center justify-center gap-4 rounded-[2rem] border border-dashed border-[#ffb4ab] bg-white/55 p-8 text-center">
            <h3 className="text-2xl font-black text-[#1c1b1b]">No se pudieron cargar las notas</h3>
            <p className="max-w-md text-sm font-medium text-[#464554]">{loadError}</p>
            <button
              className="inline-flex h-11 items-center rounded-full bg-[#4648d4] px-5 text-[#ffffff] transition hover:bg-[#3537c4]"
              onClick={() => {
                setLoadState("loading");
                void reloadNotes();
              }}
              type="button"
            >
              <span className="text-sm font-black">Reintentar</span>
            </button>
          </div>
        ) : (
        <section className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {filteredNotes.map((note, index) => (
            <article
              className={[
                "group relative flex min-h-[300px] flex-col overflow-hidden rounded-[2rem] border border-white/80 bg-white/70 p-7 shadow-[0_10px_30px_rgba(0,0,0,0.045)] backdrop-blur-xl transition duration-300 hover:-translate-y-1 hover:scale-[1.015] hover:border-[#4648d4]/30 hover:shadow-[0_20px_40px_-10px_rgba(70,72,212,0.18)]",
                draggingId === note.id ? "scale-95 opacity-45 shadow-none" : "",
                dragOverId === note.id && draggingId !== note.id
                  ? "border-[#4648d4]/60 bg-[#f7f6ff] ring-2 ring-[#4648d4]/15"
                  : "",
                index === 0 ? "xl:col-span-2" : "",
              ].join(" ")}
              draggable={isAdmin}
              onDragEnd={finishDrag}
              onDragEnter={() => {
                if (draggingId && draggingId !== note.id) setDragOverId(note.id);
              }}
              onDragOver={(event) => {
                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
              }}
              onDragStart={(event) => {
                if (!isAdmin) return;
                setDraggingId(note.id);
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("text/plain", note.id);
              }}
              onDoubleClick={() => setViewingId(note.id)}
              onDrop={(event) => {
                event.preventDefault();
                reorderNotes(note.id);
                finishDrag();
              }}
              key={note.id}
            >
              <div
                className={`pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-gradient-to-br ${noteGlows[note.tone]} to-transparent opacity-70 blur-2xl transition group-hover:opacity-100`}
              />

              <div className="relative flex items-start justify-between gap-4">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-black uppercase tracking-wider ${toneStyles[note.tone]}`}
                >
                  {findToneLabel(note.tone)}
                </span>
                <span className="inline-flex items-center gap-2 text-xs font-black text-[#464554]">
                  {note.pinned ? <Star className="h-4 w-4 fill-[#4648d4] text-[#4648d4]" /> : null}
                  {formatDate(note.updatedAt)}
                </span>
              </div>

              <div className="relative mt-8 flex-1">
                <h3 className="line-clamp-3 text-3xl font-black leading-tight tracking-tight text-[#1c1b1b] transition group-hover:text-[#4648d4]">
                  {note.title}
                </h3>
                <p className="mt-5 line-clamp-6 whitespace-pre-line text-base font-semibold leading-7 text-[#464554]">
                  {note.body || "Sin contenido adicional."}
                </p>
              </div>

              <div className="relative mt-8 flex items-center justify-between gap-3">
                {isAdmin ? (
                <button
                  className="inline-flex h-10 items-center gap-2 rounded-full px-2 text-[#464554] transition hover:text-[#4648d4]"
                  onClick={(event) => {
                    event.stopPropagation();
                    togglePinned(note);
                  }}
                  type="button"
                >
                  <Pin className="h-4 w-4" />
                  <span className="text-xs font-black">{note.pinned ? "Fijada" : "Fijar"}</span>
                </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-1 opacity-75 transition group-hover:opacity-100">
                  <button
                    aria-label="Copiar nota"
                    className={[
                      "inline-flex h-9 items-center gap-1.5 rounded-full px-3 transition",
                      copiedId === note.id
                        ? "bg-[#dff5ea] text-[#14532d]"
                        : "text-[#464554] hover:bg-[#e1e0ff] hover:text-[#4648d4]",
                    ].join(" ")}
                    onClick={(event) => {
                      event.stopPropagation();
                      void copyNote(note);
                    }}
                    onDoubleClick={(event) => event.stopPropagation()}
                    title="Copiar el contenido de la nota"
                    type="button"
                  >
                    {copiedId === note.id ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    <span className="text-xs font-black">{copiedId === note.id ? "Copiada" : "Copiar"}</span>
                  </button>
                  {isAdmin ? (
                  <>
                  <button
                    aria-label="Editar nota"
                    className="rounded-full p-2.5 text-[#464554] transition hover:bg-[#e1e0ff] hover:text-[#4648d4]"
                    onClick={(event) => {
                      event.stopPropagation();
                      editNote(note);
                    }}
                    type="button"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    aria-label="Eliminar nota"
                    className="rounded-full p-2.5 text-[#767586] transition hover:bg-[#ffdad6] hover:text-[#93000a]"
                    onClick={(event) => {
                      event.stopPropagation();
                      deleteNote(note.id);
                    }}
                    type="button"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                  </>
                  ) : null}
                </div>
              </div>
            </article>
          ))}

          {!filteredNotes.length ? (
            <div className="flex min-h-[360px] items-center justify-center rounded-[2rem] border border-dashed border-[#c7c4d7] bg-white/55 p-8 text-center shadow-[0_10px_30px_rgba(0,0,0,0.035)] md:col-span-2 xl:col-span-3">
              <div>
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#e1e0ff] text-[#4648d4]">
                  <CalendarDays className="h-6 w-6" />
                </div>
                <h3 className="mt-5 text-2xl font-black text-[#1c1b1b]">Sin notas visibles</h3>
                <p className="mt-2 max-w-md text-sm font-medium leading-relaxed text-[#464554]">
                  {isAdmin
                    ? "Ajusta filtros o usa el boton + para crear una nueva nota."
                    : notes.length
                      ? "Ninguna nota coincide con tu búsqueda o filtro."
                      : "Cuando el administrador publique notas, aparecerán aquí."}
                </p>
              </div>
            </div>
          ) : null}
        </section>
        )}
      </div>

      {isAdmin ? (
      <button
        aria-label="Crear nueva nota"
        className="fixed bottom-8 right-8 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#4648d4] text-[#ffffff] shadow-[0_10px_30px_rgba(70,72,212,0.38)] transition hover:-translate-y-1 hover:shadow-[0_15px_40px_rgba(70,72,212,0.5)] active:scale-95"
        onClick={openNewComposer}
        type="button"
      >
        <Plus className="h-7 w-7" />
      </button>
      ) : null}

      {loginOpen ? (
        <LoginDialog
          onClose={() => setLoginOpen(false)}
          onSuccess={() => {
            setLoginOpen(false);
            onToast("Sesión iniciada.");
          }}
        />
      ) : null}

      {viewingNote ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1c1b1b]/20 p-4 backdrop-blur-md sm:p-8">
          <article className="relative flex h-[min(82vh,760px)] w-full max-w-5xl flex-col overflow-hidden rounded-[2rem] border border-white/80 bg-white/82 text-[#1c1b1b] shadow-[0_28px_90px_rgba(49,48,48,0.24)] backdrop-blur-2xl">
            <div
              className={`pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-gradient-to-br ${noteGlows[viewingNote.tone]} to-transparent opacity-80 blur-3xl`}
            />
            <div className="relative flex flex-wrap items-start justify-between gap-4 border-b border-[#e5e2e1]/80 px-7 py-6 sm:px-9">
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-black uppercase tracking-wider ${toneStyles[viewingNote.tone]}`}
                  >
                    {findToneLabel(viewingNote.tone)}
                  </span>
                  <span className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#767586]">
                    <CalendarDays className="h-4 w-4" />
                    Actualizada {formatDate(viewingNote.updatedAt)}
                  </span>
                  {viewingNote.pinned ? (
                    <span className="inline-flex items-center gap-2 rounded-full bg-[#e1e0ff] px-3 py-1 text-xs font-black uppercase tracking-wider text-[#07006c]">
                      <Star className="h-4 w-4 fill-current" />
                      Fijada
                    </span>
                  ) : null}
                </div>
                <h2 className="mt-5 max-w-4xl text-4xl font-black leading-tight tracking-tight text-[#1c1b1b] md:text-5xl">
                  {viewingNote.title}
                </h2>
              </div>

              <div className="flex items-center gap-2">
                {isAdmin ? (
                <button
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#4648d4] px-5 text-sm font-black text-[#ffffff] shadow-[0_10px_30px_rgba(70,72,212,0.22)] transition hover:-translate-y-0.5 hover:bg-[#3537c4]"
                  onClick={() => editNote(viewingNote)}
                  type="button"
                >
                  <Edit3 className="h-4 w-4" />
                  Editar
                </button>
                ) : null}
                <button
                  aria-label="Cerrar nota"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-[#ebe7e7] text-[#464554] transition hover:bg-[#e5e2e1] hover:text-[#1c1b1b]"
                  onClick={() => setViewingId(null)}
                  type="button"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="relative flex-1 overflow-auto px-7 py-7 sm:px-9">
              <div className="min-h-full rounded-[1.75rem] border border-white/80 bg-white/62 p-6 shadow-[inset_0_0_0_1px_rgba(199,196,215,0.18)] sm:p-8">
                <p className="whitespace-pre-line text-xl font-semibold leading-9 text-[#464554]">
                  {viewingNote.body || "Sin contenido adicional."}
                </p>
              </div>
            </div>
          </article>
        </div>
      ) : null}

      {composerOpen && isAdmin ? (
        <div className="fixed inset-0 z-50 flex items-end justify-end bg-[#1c1b1b]/20 p-4 backdrop-blur-sm sm:p-8">
          <div className="w-full max-w-[520px] rounded-[2rem] border border-white/80 bg-white/85 p-6 text-[#1c1b1b] shadow-[0_24px_80px_rgba(49,48,48,0.22)] backdrop-blur-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.18em] text-[#4648d4]">
                  {editingNote ? "Editar nota" : "Nueva nota"}
                </p>
                <h3 className="mt-2 text-2xl font-black tracking-tight">
                  {editingNote ? "Actualiza tu nota" : "Crear una nota"}
                </h3>
              </div>
              <button
                aria-label="Cerrar menu de nota"
                className="rounded-full p-2 text-[#464554] transition hover:bg-[#ebe7e7] hover:text-[#1c1b1b]"
                onClick={closeComposer}
                type="button"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-6 space-y-4">
              <label className="block">
                <span className="text-xs font-black uppercase tracking-wider text-[#464554]">
                  Titulo
                </span>
                <input
                  className="mt-2 h-12 w-full rounded-2xl border-0 bg-[#f6f3f2] px-4 text-sm font-bold text-[#1c1b1b] outline-none transition placeholder:text-[#767586] focus:bg-white focus:ring-4 focus:ring-[#4648d4]/10"
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, title: event.target.value }))
                  }
                  placeholder="Ej. Cliente pide llamada a las 5"
                  value={draft.title}
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                <label className="block">
                  <span className="text-xs font-black uppercase tracking-wider text-[#464554]">
                    Categoria
                  </span>
                  <select
                    className="mt-2 h-12 w-full rounded-2xl border-0 bg-[#f6f3f2] px-4 text-sm font-bold text-[#1c1b1b] outline-none transition focus:bg-white focus:ring-4 focus:ring-[#4648d4]/10"
                    onChange={(event) =>
                      setDraft((current) => ({ ...current, tone: event.target.value as NoteTone }))
                    }
                    value={draft.tone}
                  >
                    {noteTones.map((tone) => (
                      <option key={tone.id} value={tone.id}>
                        {tone.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="mt-7 flex h-12 items-center gap-3 rounded-2xl bg-[#f6f3f2] px-4 text-sm font-black text-[#464554]">
                  <input
                    checked={draft.pinned}
                    className="h-4 w-4 accent-[#4648d4]"
                    onChange={(event) =>
                      setDraft((current) => ({ ...current, pinned: event.target.checked }))
                    }
                    type="checkbox"
                  />
                  Fijar
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-black uppercase tracking-wider text-[#464554]">
                  Contenido
                </span>
                <textarea
                  className="mt-2 min-h-56 w-full rounded-3xl border-0 bg-[#f6f3f2] p-4 text-sm font-semibold leading-7 text-[#1c1b1b] outline-none transition placeholder:text-[#767586] focus:bg-white focus:ring-4 focus:ring-[#4648d4]/10"
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, body: event.target.value }))
                  }
                  placeholder="Pega o escribe la informacion que quieres conservar..."
                  value={draft.body}
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#4648d4] px-5 text-sm font-black text-[#ffffff] shadow-[0_10px_30px_rgba(70,72,212,0.28)] transition hover:-translate-y-0.5 hover:bg-[#3537c4]"
                  onClick={submitNote}
                  type="button"
                >
                  <Check className="h-4 w-4" />
                  {editingNote ? "Guardar cambios" : "Crear nota"}
                </button>
                <button
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#ebe7e7] px-5 text-sm font-black text-[#464554] transition hover:bg-[#e5e2e1]"
                  onClick={closeComposer}
                  type="button"
                >
                  <X className="h-4 w-4" />
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function LoginDialog({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError("Escribe tu correo y tu contraseña.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await signIn(email, password);
      onSuccess();
    } catch (caught) {
      setError(errorMessage(caught, "No se pudo iniciar sesión."));
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1c1b1b]/20 p-4 backdrop-blur-sm">
      <form
        className="w-full max-w-[400px] rounded-[2rem] border border-white/80 bg-white/90 p-6 text-[#1c1b1b] shadow-[0_24px_80px_rgba(49,48,48,0.22)] backdrop-blur-2xl"
        onSubmit={(event) => void submit(event)}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-[#4648d4]">Notas del equipo</p>
            <h3 className="mt-2 text-2xl font-black tracking-tight">Acceso administrador</h3>
            <p className="mt-1 text-sm font-medium text-[#464554]">
              Inicia sesión para crear, editar y borrar notas.
            </p>
          </div>
          <button
            aria-label="Cerrar acceso administrador"
            className="rounded-full p-2 text-[#464554] transition hover:bg-[#ebe7e7] hover:text-[#1c1b1b]"
            onClick={onClose}
            type="button"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-6 space-y-4">
          <label className="block">
            <span className="text-xs font-black uppercase tracking-wider text-[#464554]">Correo</span>
            <input
              autoComplete="username"
              autoFocus
              className="mt-2 h-12 w-full rounded-2xl border-0 bg-[#f6f3f2] px-4 text-sm font-bold text-[#1c1b1b] outline-none transition focus:bg-white focus:ring-4 focus:ring-[#4648d4]/10"
              id="notas-admin-correo"
              onChange={(event) => setEmail(event.target.value)}
              type="email"
              value={email}
            />
          </label>
          <label className="block">
            <span className="text-xs font-black uppercase tracking-wider text-[#464554]">Contraseña</span>
            <input
              autoComplete="current-password"
              className="mt-2 h-12 w-full rounded-2xl border-0 bg-[#f6f3f2] px-4 text-sm font-bold text-[#1c1b1b] outline-none transition focus:bg-white focus:ring-4 focus:ring-[#4648d4]/10"
              id="notas-admin-contrasena"
              onChange={(event) => setPassword(event.target.value)}
              type="password"
              value={password}
            />
          </label>

          {error ? (
            <p className="rounded-2xl bg-[#ffdad6] px-4 py-3 text-sm font-bold text-[#93000a]" role="alert">
              {error}
            </p>
          ) : null}

          <button
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#4648d4] px-5 text-[#ffffff] shadow-[0_10px_30px_rgba(70,72,212,0.28)] transition hover:bg-[#3537c4] disabled:opacity-60"
            disabled={busy}
            type="submit"
          >
            <Lock className="h-4 w-4" />
            <span className="text-sm font-black">{busy ? "Entrando..." : "Entrar"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
