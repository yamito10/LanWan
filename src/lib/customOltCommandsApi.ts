import type { CustomOltCommand } from "./oltCommands";

const ENDPOINT = "/api/olt-commands";

async function request(input: string, init?: RequestInit) {
  let response: Response;
  try {
    response = await fetch(input, {
      ...init,
      headers: { Accept: "application/json", ...(init?.headers || {}) },
      cache: "no-store",
    });
  } catch {
    throw new Error("Sin conexión con el servidor.");
  }

  let data: { commands?: CustomOltCommand[]; command?: CustomOltCommand; error?: string } | null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok || !data || !Array.isArray(data.commands)) {
    throw new Error(data?.error || `El servidor respondió con error ${response.status}.`);
  }
  return data as { commands: CustomOltCommand[]; command?: CustomOltCommand };
}

export async function fetchCustomOltCommands() {
  return (await request(ENDPOINT)).commands;
}

export async function createCustomOltCommand(title: string, template: string) {
  return request(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title, template }),
  });
}

export async function deleteCustomOltCommand(id: string) {
  return (await request(`${ENDPOINT}?id=${encodeURIComponent(id)}`, { method: "DELETE" })).commands;
}
