/**
 * Appels à l'API (fetch + React Query).
 * Chaque requête envoie le token Firebase dans Authorization: Bearer, c'est comme ça que le serveur sait qui appelle.
 */
import { QueryClient, QueryFunction } from "@tanstack/react-query";
import { auth } from "./firebase";

/** Erreur HTTP avec le message renvoyé par l'API. */
export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    let message = res.statusText;
    try {
      const body = await res.json();
      message = body.message ?? message;
    } catch {
      /* corps vide ou non JSON */
    }
    throw new ApiError(res.status, message);
  }
}

/** Token Firebase de l'utilisateur connecté (le SDK le renouvelle tout seul). */
async function authHeaders(): Promise<Record<string, string>> {
  const token = await auth.currentUser?.getIdToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function apiRequest(method: string, url: string, data?: unknown): Promise<Response> {
  const res = await fetch(url, {
    method,
    headers: {
      ...(data !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(await authHeaders()),
    },
    body: data !== undefined ? JSON.stringify(data) : undefined,
  });
  await throwIfResNotOk(res);
  return res;
}

/** Pareil mais renvoie directement le JSON (null si 204). */
export async function apiJson<T>(method: string, url: string, data?: unknown): Promise<T> {
  const res = await apiRequest(method, url, data);
  return res.status === 204 ? (null as T) : res.json();
}

/** Requêtes de l'espace employé : avec le JWT employé gardé en sessionStorage (effacé à la fermeture de l'onglet). */
export const EMPLOYEE_TOKEN_KEY = "employee_token";

export async function employeeRequest<T>(method: string, url: string, data?: unknown): Promise<T> {
  const token = sessionStorage.getItem(EMPLOYEE_TOKEN_KEY);
  const res = await fetch(url, {
    method,
    headers: {
      ...(data !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: data !== undefined ? JSON.stringify(data) : undefined,
  });
  await throwIfResNotOk(res);
  return res.status === 204 ? (null as T) : res.json();
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: { on401: UnauthorizedBehavior }) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const res = await fetch(queryKey[0] as string, { headers: await authHeaders() });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: 30_000,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
