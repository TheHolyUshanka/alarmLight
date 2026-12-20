export class DeviceUnreachableError extends Error {
  constructor(message = 'The device did not respond.') {
    super(message);
    this.name = 'DeviceUnreachableError';
  }
}

export class RequestFailedError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'RequestFailedError';
    this.status = status;
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function stringField(record: Record<string, unknown>, key: string): string | null {
  const value = record[key];
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

export function parseIpv4(input: string): string | null {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(input.trim());
  if (!match) return null;
  const octets = match.slice(1).map(Number);
  if (octets.some((octet) => octet > 255)) return null;
  return octets.join('.');
}

function parseJsonBody(text: string): unknown {
  const trimmed = text.replace(/^\uFEFF/, '').trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.search(/[\[{]/);
    if (start > 0) {
      try {
        return JSON.parse(trimmed.slice(start));
      } catch {
        // The body is not JSON, even after dropping a prefix.
      }
    }
    throw new Error('The device sent an unexpected response.');
  }
}

export async function requestJson(url: string, init?: RequestInit, timeoutMs = 4000): Promise<unknown> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const parent = init?.signal;
  const onParentAbort = () => controller.abort();
  if (parent) {
    if (parent.aborted) controller.abort();
    else parent.addEventListener('abort', onParentAbort);
  }

  try {
    const response = await fetch(url, {
      ...init,
      cache: 'no-store',
      signal: controller.signal,
    });
    const text = await response.text();
    const body = text ? parseJsonBody(text) : null;
    if (!response.ok) {
      throw new RequestFailedError(`The device refused the request (${response.status}).`, response.status);
    }
    return body;
  } catch (error) {
    if (error instanceof RequestFailedError || (error instanceof Error && error.message === 'The device sent an unexpected response.')) {
      throw error;
    }
    if (error instanceof DeviceUnreachableError) throw error;
    throw new DeviceUnreachableError();
  } finally {
    clearTimeout(timeout);
    parent?.removeEventListener('abort', onParentAbort);
  }
}
