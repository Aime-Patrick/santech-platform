import type { Asset, AssetFolder, AssetFolderCreateInput, AssetUpdateInput, WebsiteEntry, WebsiteEntryInput, WebsiteEntryUpdateInput } from "../types";

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
  const body = (await response.json().catch(() => ({}))) as { data?: unknown; error?: string };
  if (!response.ok) throw new Error(body.error ?? "The website content request failed.");
  return body as T;
}

export async function listWebsiteEntries(contentType?: string | null) {
  const query = contentType ? "?contentType=" + encodeURIComponent(contentType) : "";
  return request<{ data: WebsiteEntry[] }>("/api/admin/website-content" + query, { cache: "no-store" });
}
export async function getWebsiteEntry(id: string) {
  return request<{ data: WebsiteEntry[] }>("/api/admin/website-content?id=" + encodeURIComponent(id), { cache: "no-store" });
}
export async function createWebsiteEntry(input: WebsiteEntryInput) {
  return request<{ data: WebsiteEntry }>("/api/admin/website-content", { method: "POST", body: JSON.stringify(input) });
}
export async function updateWebsiteEntry(input: WebsiteEntryUpdateInput) {
  return request<{ data: WebsiteEntry }>("/api/admin/website-content", { method: "PATCH", body: JSON.stringify(input) });
}
export async function deleteWebsiteEntry(id: string) {
  return request<{ ok: true }>("/api/admin/website-content?id=" + encodeURIComponent(id), { method: "DELETE" });
}
export type AssetPage = { data: Asset[]; page: number; pageSize: number; hasMore: boolean; nextPage: number | null };
export async function listAssets(folder?: string, page = 1, pageSize = 15) {
  const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (folder !== undefined) params.set("folder", folder);
  return request<AssetPage>("/api/admin/assets?" + params.toString());
}
export async function listAssetFolders(parent?: string, all = false) {
  const params = new URLSearchParams();
  if (parent !== undefined) params.set("parent", parent);
  if (all) params.set("all", "true");
  return request<{ data: AssetFolder[] }>(`/api/admin/assets/folders?${params.toString()}`);
}
export async function createAssetFolder(input: AssetFolderCreateInput) {
  return request<{ data: AssetFolder }>("/api/admin/assets/folders", { method: "POST", body: JSON.stringify(input) });
}
export type AssetUploadProgress = { loaded: number; total: number; percent: number };

export async function uploadAsset(
  file: File,
  folder?: string,
  onProgress?: (progress: AssetUploadProgress) => void,
) {
  const form = new FormData();
  form.append("file", file);
  form.append("appFolder", folder ?? "");
  return new Promise<{ data?: Asset; error?: string }>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", "/api/admin/assets");
    request.upload.addEventListener("progress", (event) => {
      if (!event.lengthComputable) return;
      const percent = Math.min(100, Math.round((event.loaded / event.total) * 100));
      onProgress?.({ loaded: event.loaded, total: event.total, percent });
    });
    request.addEventListener("load", () => {
      let body: { data?: Asset; error?: string } = {};
      try {
        body = JSON.parse(request.responseText) as { data?: Asset; error?: string };
      } catch {
        body = {};
      }
      if (request.status < 200 || request.status >= 300) {
        reject(new Error(body.error ?? "The asset upload failed."));
        return;
      }
      resolve(body);
    });
    request.addEventListener("error", () => reject(new Error("The asset upload failed. Check your connection and try again.")));
    request.addEventListener("abort", () => reject(new Error("The asset upload was cancelled.")));
    request.send(form);
  });
}
export async function replaceAsset(id: string, file: File) {
  const form = new FormData(); form.append("id", id); form.append("file", file);
  const response = await fetch("/api/admin/assets", { method: "PUT", body: form });
  const body = (await response.json().catch(() => ({}))) as { data?: Asset; error?: string };
  if (!response.ok) throw new Error(body.error ?? "The asset replacement failed.");
  return body;
}
export async function moveAssets(input: { ids: string[]; folder: string }) {
  return request<{ data: Asset[] }>("/api/admin/assets", { method: "PATCH", body: JSON.stringify({ action: "move", ...input }) });
}
export async function updateAsset(input: AssetUpdateInput) {
  return request<{ data: Asset }>("/api/admin/assets", { method: "PATCH", body: JSON.stringify(input) });
}
export async function deleteAsset(id: string) {
  return request<{ ok: true }>("/api/admin/assets?id=" + encodeURIComponent(id), { method: "DELETE" });
}
