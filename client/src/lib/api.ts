/**
 * ShopScale Client API Service
 * Centralized fetch client that intercepts responses to extract the
 * X-Upstream-Server header and latency for real-time load balancer telemetry.
 */

export interface UpstreamServerInfo {
  server: string;
  statusCode: number;
  url: string;
  latencyMs: number;
  timestamp: string;
}

type UpstreamListener = (info: UpstreamServerInfo) => void;
const upstreamListeners: Set<UpstreamListener> = new Set();

export const subscribeToUpstreamUpdates = (listener: UpstreamListener): (() => void) => {
  upstreamListeners.add(listener);
  return () => upstreamListeners.delete(listener);
};

export const notifyUpstream = (info: UpstreamServerInfo) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem('shopscale_last_upstream', JSON.stringify(info));
  }
  upstreamListeners.forEach((fn) => {
    try {
      fn(info);
    } catch (e) {
      // ignore
    }
  });
};

export const getStoredUpstreamInfo = (): UpstreamServerInfo | null => {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem('shopscale_last_upstream');
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || '/api/v1';

export async function apiClient<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<{ data: T; upstream: UpstreamServerInfo }> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('shopscale_token') : null;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const url = endpoint.startsWith('http') ? endpoint : `${BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  const startTime = Date.now();
  let response: Response;

  try {
    response = await fetch(url, {
      ...options,
      headers,
    });
  } catch (netErr: any) {
    const info: UpstreamServerInfo = {
      server: 'Network Error',
      statusCode: 0,
      url,
      latencyMs: Date.now() - startTime,
      timestamp: new Date().toLocaleTimeString(),
    };
    notifyUpstream(info);
    throw new Error(netErr.message || 'Network request failed');
  }

  const latencyMs = Date.now() - startTime;
  const upstreamServer =
    response.headers.get('x-upstream-server') ||
    response.headers.get('x-served-by') ||
    'nginx-load-balancer';

  const upstreamInfo: UpstreamServerInfo = {
    server: upstreamServer,
    statusCode: response.status,
    url: endpoint,
    latencyMs,
    timestamp: new Date().toLocaleTimeString(),
  };

  notifyUpstream(upstreamInfo);

  const resJson = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(resJson.message || `Request failed with status ${response.status}`);
  }

  return {
    data: resJson.data !== undefined ? resJson.data : resJson,
    upstream: upstreamInfo,
  };
}
