export type NoteTone = "operacion" | "cliente" | "tecnico" | "personal";

export type Note = {
  id: string;
  title: string;
  body: string;
  tone: NoteTone;
  pinned: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
};

export type NoteDraft = {
  title: string;
  body: string;
  tone: NoteTone;
  pinned: boolean;
};

export const notesStorageKey = "folios-pro-notes-v1";

export const noteTones: Array<{ id: NoteTone; label: string }> = [
  { id: "operacion", label: "Operacion" },
  { id: "cliente", label: "Cliente" },
  { id: "tecnico", label: "Tecnico" },
  { id: "personal", label: "Personal" },
];

export const emptyNoteDraft: NoteDraft = {
  title: "",
  body: "",
  tone: "operacion",
  pinned: false,
};

export function loadNotes(): Note[] {
  if (typeof window === "undefined") return [];

  try {
    const raw = window.localStorage.getItem(notesStorageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isNoteLike).map((note, index) => ({
      ...note,
      order: typeof note.order === "number" ? note.order : index,
    }));
  } catch {
    return [];
  }
}

export function saveNotes(notes: Note[]) {
  window.localStorage.setItem(notesStorageKey, JSON.stringify(notes));
}

export function createNote(draft: NoteDraft): Note {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    title: draft.title.trim() || "Nota sin titulo",
    body: draft.body.trim(),
    tone: draft.tone,
    pinned: draft.pinned,
    order: Date.now(),
    createdAt: now,
    updatedAt: now,
  };
}

export function updateNote(note: Note, draft: NoteDraft): Note {
  return {
    ...note,
    title: draft.title.trim() || "Nota sin titulo",
    body: draft.body.trim(),
    tone: draft.tone,
    pinned: draft.pinned,
    updatedAt: new Date().toISOString(),
  };
}

export function noteToDraft(note: Note): NoteDraft {
  return {
    title: note.title,
    body: note.body,
    tone: note.tone,
    pinned: note.pinned,
  };
}

type StoredNote = Omit<Note, "order"> & { order?: number };

function isNoteLike(value: unknown): value is StoredNote {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<StoredNote>;
  return Boolean(
    candidate.id &&
      typeof candidate.title === "string" &&
      typeof candidate.body === "string" &&
      isNoteTone(candidate.tone) &&
      typeof candidate.pinned === "boolean" &&
      (candidate.order === undefined || typeof candidate.order === "number") &&
      typeof candidate.createdAt === "string" &&
      typeof candidate.updatedAt === "string",
  );
}

function isNoteTone(value: unknown): value is NoteTone {
  return value === "operacion" || value === "cliente" || value === "tecnico" || value === "personal";
}
