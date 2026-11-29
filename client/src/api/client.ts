import { handle, mockDownload, type MockError } from './mock/backend';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}

function isMockError(e: unknown): e is MockError {
  return typeof e === 'object' && e !== null && (e as { __mockError?: boolean }).__mockError === true;
}

/**
 * All data now comes from the in-browser mock backend (constant demo data).
 * The database connection and the Express `/api` layer are no longer used by
 * the client — the app runs fully standalone for demos and UI testing.
 */
async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  try {
    return (await handle(method, path, body)) as T;
  } catch (e) {
    if (isMockError(e)) throw new ApiError(e.status, e.code, e.message, e.fields);
    throw new ApiError(500, 'error', e instanceof Error ? e.message : 'Erreur');
  }
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
  del: <T>(path: string) => request<T>('DELETE', path),
};

/** Trigger a CSV download from a (mock) report endpoint. */
export async function downloadFile(path: string, filename: string): Promise<void> {
  const blob = await mockDownload(path);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
