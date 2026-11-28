export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (typeof options.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  let response: Response;
  try {
    response = await fetch(path, { ...options, headers });
  } catch {
    throw new Error('No se pudo conectar con la API de Pladin.');
  }
  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = payload?.detail;
    const message = typeof detail === 'string' ? detail : Array.isArray(detail)
      ? detail.map(e => `${e.loc?.at(-1) ?? 'campo'}: ${e.msg}`).join('; ')
      : '';
    throw new Error(message || `La API no completó la operación (${response.status}).`);
  }
  if (payload === null) throw new Error('La API no devolvió datos válidos.');
  return payload as T;
}

/** Descarga un archivo (p.ej. evidencia) como blob binario. */
export async function apiBlob(path: string, options: RequestInit = {}): Promise<Blob> {
  const headers = new Headers(options.headers);
  let response: Response;
  try {
    response = await fetch(path, { ...options, headers });
  } catch {
    throw new Error('No se pudo conectar con la API de Pladin.');
  }
  if (!response.ok) {
    throw new Error(`No se pudo descargar el archivo (${response.status}).`);
  }
  return await response.blob();
}

export function apiError(error: unknown) {
  return error instanceof Error ? error.message : 'No se completó la operación.';
}
