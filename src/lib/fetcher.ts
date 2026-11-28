import i18n from "../i18n";

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`Request failed: ${status}`);
    this.status = status;
  }
}

export async function fetcher(url: string, init?: RequestInit) {
  const base = import.meta.env.VITE_BACKEND_URL?.trim().replace(/\/+$/, "");
  if (!base) throw new Error(i18n.t("errors.backendUrl"));
  const response = await fetch(base + url, init);
  if (!response.ok) throw new ApiError(response.status);
  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw new Error(i18n.t("errors.backendResponse"));
  }
  return response.json();
}
