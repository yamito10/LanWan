import { createClient, type Session } from "@supabase/supabase-js";
import type { Note, NoteTone } from "./notes";

// Datos públicos del proyecto Supabase "lanwan". La clave publicable está hecha
// para usarse en el navegador: la seguridad la ponen las reglas (RLS) de la base,
// que solo dejan escribir a los usuarios de la tabla note_admins.
const SUPABASE_URL =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? "https://xjgpknlmpsrbzjitxqsf.supabase.co";
const SUPABASE_KEY =
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) ??
  "sb_publishable_QD7XHr1drG2aQrBsQ4_1mg_wXhFl4GU";

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true },
});

type NoteRow = {
  id: string;
  title: string;
  body: string;
  tone: NoteTone;
  pinned: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

const columns = "id,title,body,tone,pinned,sort_order,created_at,updated_at";

function rowToNote(row: NoteRow): Note {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    tone: row.tone,
    pinned: row.pinned,
    order: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function noteToRow(note: Note): NoteRow {
  return {
    id: note.id,
    title: note.title,
    body: note.body,
    tone: note.tone,
    pinned: note.pinned,
    sort_order: note.order,
    created_at: note.createdAt,
    updated_at: note.updatedAt,
  };
}

function toError(error: { message: string; code?: string }, fallback: string) {
  if (error.code === "42501") return new Error("Tu cuenta no tiene permiso para modificar las notas.");
  if (/fetch|network/i.test(error.message)) return new Error("Sin conexión con la base de datos. Revisa tu internet.");
  return new Error(`${fallback} (${error.message})`);
}

export async function fetchNotes(): Promise<Note[]> {
  const { data, error } = await supabase.from("notes").select(columns).order("sort_order");
  if (error) throw toError(error, "No se pudieron cargar las notas");
  return (data as NoteRow[]).map(rowToNote);
}

export async function insertNote(note: Note) {
  const { error } = await supabase.from("notes").insert(noteToRow(note));
  if (error) throw toError(error, "No se pudo crear la nota");
}

export async function saveNote(note: Note) {
  const { id, ...changes } = noteToRow(note);
  const { data, error } = await supabase.from("notes").update(changes).eq("id", id).select("id");
  if (error) throw toError(error, "No se pudo guardar la nota");
  if (!data?.length) throw new Error("La nota ya no existe o no tienes permiso para editarla.");
}

export async function deleteNoteById(id: string) {
  const { error } = await supabase.from("notes").delete().eq("id", id);
  if (error) throw toError(error, "No se pudo eliminar la nota");
}

/** Guarda varias notas completas de una vez (orden manual o importación). */
export async function upsertNotes(notes: Note[], { ignoreExisting = false } = {}) {
  if (!notes.length) return;
  const { error } = await supabase
    .from("notes")
    .upsert(notes.map(noteToRow), { onConflict: "id", ignoreDuplicates: ignoreExisting });
  if (error) throw toError(error, "No se pudieron guardar las notas");
}

/** Avisa cada vez que alguien cambia las notas (para refrescar en vivo). */
export function subscribeToNotes(onChange: () => void) {
  const channel = supabase
    .channel("lanwan-notas")
    .on("postgres_changes", { event: "*", schema: "public", table: "notes" }, onChange)
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

export async function getSession(): Promise<Session | null> {
  const { data } = await supabase.auth.getSession();
  return data.session;
}

export function onSessionChange(callback: (session: Session | null) => void) {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => callback(session));
  return () => data.subscription.unsubscribe();
}

export async function checkIsAdmin(): Promise<boolean> {
  const { data, error } = await supabase.rpc("is_note_admin");
  if (error) return false;
  return data === true;
}

export async function signIn(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (!error) return;
  if (/invalid login credentials/i.test(error.message)) throw new Error("Correo o contraseña incorrectos.");
  if (/email not confirmed/i.test(error.message)) throw new Error("El correo de esta cuenta no está confirmado.");
  throw toError(error, "No se pudo iniciar sesión");
}

export async function signOut() {
  await supabase.auth.signOut();
}

// Notas que existían solo en el navegador (antes de la base compartida).
const importedFlagKey = "lanwan-notas-importadas-v1";

export function wereLocalNotesImported() {
  try {
    return window.localStorage.getItem(importedFlagKey) === "1";
  } catch {
    return false;
  }
}

export function markLocalNotesImported() {
  try {
    window.localStorage.setItem(importedFlagKey, "1");
  } catch {
    // Sin almacenamiento local: solo se volvería a ofrecer la importación.
  }
}
