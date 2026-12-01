import { BlobPreconditionFailedError, get, put } from "@vercel/blob";

/**
 * Comandos OLT personalizados, compartidos entre todos los equipos.
 *
 * Se guardan como un único JSON en Vercel Blob. Las escrituras usan el ETag
 * del archivo (ifMatch) para no pisar cambios que otra persona haya guardado
 * al mismo tiempo.
 *
 *   GET    /api/olt-commands            -> { commands }
 *   POST   /api/olt-commands            { title, template } -> { command, commands }
 *   DELETE /api/olt-commands?id=<id>    -> { commands }
 */

type CustomOltCommand = {
  id: string;
  title: string;
  template: string;
  createdAt: string;
};

const PATHNAME = "olt/custom-commands.json";
const ACCESS = process.env.OLT_BLOB_ACCESS === "public" ? "public" : "private";
const MAX_COMMANDS = 200;
const MAX_TITLE = 60;
const MAX_TEMPLATE = 300;
const MAX_TEMPLATE_LINES = 5;
const MAX_BODY_BYTES = 4_000;
const WRITE_ATTEMPTS = 4;

// Debe coincidir con OLT_TEMPLATE_VARIABLES en src/lib/oltCommands.ts.
const ALLOWED_VARIABLES = new Set([
  "ip",
  "sn",
  "posicion",
  "fsp",
  "fs",
  "puerto_ont",
  "fsp_o",
  "fsp_ont",
  "ip_cliente",
]);

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function ensureConfigured() {
  if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID) {
    throw new HttpError(
      503,
      "El almacenamiento de comandos no está configurado en Vercel (falta el Blob store).",
    );
  }
}

function isCommand(value: unknown): value is CustomOltCommand {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    typeof item.title === "string" &&
    typeof item.template === "string" &&
    typeof item.createdAt === "string"
  );
}

async function readCommands(): Promise<{ commands: CustomOltCommand[]; etag?: string }> {
  const result = await get(PATHNAME, { access: ACCESS, useCache: false });
  if (!result || result.statusCode !== 200) return { commands: [] };

  const text = await new Response(result.stream).text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new HttpError(500, "El archivo de comandos guardado está dañado.");
  }
  const commands = Array.isArray(parsed) ? parsed.filter(isCommand) : [];
  return { commands, etag: result.blob.etag };
}

async function updateCommands(
  mutate: (commands: CustomOltCommand[]) => CustomOltCommand[],
): Promise<CustomOltCommand[]> {
  for (let attempt = 1; attempt <= WRITE_ATTEMPTS; attempt += 1) {
    const { commands, etag } = await readCommands();
    const next = mutate(commands);
    try {
      await put(PATHNAME, JSON.stringify(next, null, 2), {
        access: ACCESS,
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: "application/json",
        cacheControlMaxAge: 60,
        ...(etag ? { ifMatch: etag } : {}),
      });
      return next;
    } catch (error) {
      // Otra persona guardó entre la lectura y la escritura: reintentar.
      if (error instanceof BlobPreconditionFailedError && attempt < WRITE_ATTEMPTS) continue;
      throw error;
    }
  }
  throw new HttpError(409, "No se pudo guardar por cambios simultáneos. Intenta de nuevo.");
}

function cleanTitle(value: unknown) {
  if (typeof value !== "string") throw new HttpError(400, "Falta el nombre del comando.");
  const title = value
    .replace(/\p{Cc}/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!title) throw new HttpError(400, "Falta el nombre del comando.");
  if (title.length > MAX_TITLE) {
    throw new HttpError(400, `El nombre no puede pasar de ${MAX_TITLE} caracteres.`);
  }
  return title;
}

function cleanTemplate(value: unknown) {
  if (typeof value !== "string") throw new HttpError(400, "Falta el comando.");
  const lines = value
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/\p{Cc}/gu, " ").trim())
    .filter(Boolean);
  const template = lines.join("\n");

  if (!template) throw new HttpError(400, "Falta el comando.");
  if (template.length > MAX_TEMPLATE) {
    throw new HttpError(400, `El comando no puede pasar de ${MAX_TEMPLATE} caracteres.`);
  }
  if (lines.length > MAX_TEMPLATE_LINES) {
    throw new HttpError(400, `El comando no puede tener más de ${MAX_TEMPLATE_LINES} líneas.`);
  }

  const unknown = [...template.matchAll(/\{([^{}\s]+)\}/g)]
    .map((match) => match[1])
    .filter((name) => !ALLOWED_VARIABLES.has(name));
  if (unknown.length) {
    throw new HttpError(400, `Variable no reconocida: {${unknown[0]}}.`);
  }
  return template;
}

async function readBody(request: Request) {
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) throw new HttpError(413, "La solicitud es demasiado grande.");
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new HttpError(400, "La solicitud no es JSON válido.");
  }
}

async function handle(run: () => Promise<Response>) {
  try {
    ensureConfigured();
    return await run();
  } catch (error) {
    if (error instanceof HttpError) return json(error.status, { error: error.message });
    console.error("olt-commands error", error);
    return json(500, { error: "Error interno al acceder a los comandos guardados." });
  }
}

export function GET() {
  return handle(async () => {
    const { commands } = await readCommands();
    return json(200, { commands });
  });
}

export function POST(request: Request) {
  return handle(async () => {
    const body = await readBody(request);
    const title = cleanTitle(body.title);
    const template = cleanTemplate(body.template);
    const command: CustomOltCommand = {
      id: crypto.randomUUID(),
      title,
      template,
      createdAt: new Date().toISOString(),
    };

    const commands = await updateCommands((current) => {
      if (current.length >= MAX_COMMANDS) {
        throw new HttpError(400, `Se alcanzó el máximo de ${MAX_COMMANDS} comandos guardados.`);
      }
      if (current.some((item) => item.title.toLowerCase() === title.toLowerCase())) {
        throw new HttpError(409, `Ya existe un comando llamado "${title}".`);
      }
      return [...current, command];
    });

    return json(201, { command, commands });
  });
}

export function DELETE(request: Request) {
  return handle(async () => {
    const id = new URL(request.url).searchParams.get("id");
    if (!id) throw new HttpError(400, "Falta el id del comando.");

    const commands = await updateCommands((current) => {
      if (!current.some((item) => item.id === id)) {
        throw new HttpError(404, "Ese comando ya no existe.");
      }
      return current.filter((item) => item.id !== id);
    });

    return json(200, { commands });
  });
}
