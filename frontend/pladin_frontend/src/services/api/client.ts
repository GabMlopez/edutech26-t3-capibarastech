export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  const token = sessionStorage.getItem('pladin.server.token.v1');
  if (token) headers.set('Authorization', 'Bearer ' + token);
  if (typeof options.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  let response: Response;
  try {
    response = await fetch(path, { ...options, headers });
  } catch {
    throw new Error(
      'No se pudo conectar con la API de Pladin. Comprueba que el backend está iniciado y que el proxy apunta al puerto correcto.'
    );
  }
  if (response.status === 401)
    throw new Error(
      'Sesión vencida o clave de servicio sin configurar. Inicia sesión nuevamente y revisa el servidor.'
    );
  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = payload?.detail;
    const message =
      typeof detail === 'string'
        ? detail
        : Array.isArray(detail)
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
  const token = sessionStorage.getItem('pladin.server.token.v1');
  if (token) headers.set('Authorization', 'Bearer ' + token);
  let response: Response;
  try {
    response = await fetch(path, { ...options, headers });
  } catch {
    throw new Error(
      'No se pudo conectar con la API de Pladin. Comprueba que el backend está iniciado y que el proxy apunta al puerto correcto.'
    );
  }
  if (!response.ok) {
    throw new Error(`No se pudo descargar el archivo (${response.status}).`);
  }
  return await response.blob();
}

export function apiError(error: unknown) {
  return error instanceof Error ? error.message : 'No se completó la operación.';
}
