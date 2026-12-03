"use client";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly unauthorized = status === 401
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** Small JSON fetch wrapper with a typed error. */
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) }
  });

  if (res.status === 401) throw new ApiError("Sesi berakhir. Silakan masuk lagi.", 401);

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    /* non-JSON (e.g. an empty body) */
  }
  if (!res.ok) {
    const msg = (data as { error?: string } | null)?.error ?? `HTTP ${res.status}`;
    throw new ApiError(msg, res.status);
  }
  return data as T;
}

export const post = <T>(path: string, body: unknown = {}) =>
  api<T>(path, { method: "POST", body: JSON.stringify(body) });
