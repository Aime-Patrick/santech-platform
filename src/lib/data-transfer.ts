export type ImportMode = "preview" | "import";

export async function uploadImportFile<TResponse>(options: {
  endpoint: string;
  file: File;
  mode: ImportMode;
  fields?: Record<string, string | null | undefined>;
}): Promise<TResponse> {
  const form = new FormData();
  form.set("file", options.file);
  form.set("mode", options.mode);
  for (const [key, value] of Object.entries(options.fields ?? {})) {
    if (value != null) form.set(key, value);
  }

  const response = await fetch(options.endpoint, { method: "POST", body: form });
  const payload = await response.json().catch(() => null) as ({ error?: string } & TResponse) | null;
  if (!response.ok) throw new Error(payload?.error || "The import could not be completed.");
  if (payload == null) throw new Error("The import service returned an invalid response.");
  return payload;
}

export function serializeCsv(rows: readonly (readonly unknown[])[]) {
  const cell = (value: unknown) => {
    const text = String(value ?? "");
    const safeText = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
    return `"${safeText.replaceAll('"', '""')}"`;
  };
  return `\uFEFF${rows.map((row) => row.map(cell).join(",")).join("\r\n")}`;
}
