export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string | null;
    csrfToken?: string | null;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Accept': 'application/json',
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }
  if (options.csrfToken) {
    headers['X-CSRF-Token'] = options.csrfToken;
  }

  const response = await fetch(path, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await response.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    data = {};
  }

  if (!response.ok) {
    throw new ApiError(String(data.error ?? 'حدث خطأ في الاتصال بالخادم'), response.status);
  }
  return data as T;
}

export function formatCurrency(amount: number, currency = 'ر.س'): string {
  return `${Number(amount).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${currency}`;
}
