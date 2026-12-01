"use client";

import { useCallback, useEffect, useState } from "react";
import { demoPath } from "./demo";

export class RequestError extends Error {
  constructor(public status: number, message: string, public retryAfter?: number) {
    super(message);
  }
}

export async function api<T>(path: string, method = "GET", body?: unknown, signal?: AbortSignal): Promise<T> {
  if (demoPath(window.location.pathname)) {
    const { demoRequest } = await import("./demo-client");
    signal?.throwIfAborted();
    return demoRequest(path, method, body) as T;
  }
  const response = await fetch(`/api/${path}`, {
    method, signal,
    headers: method === "GET" ? undefined : { "Content-Type": "application/json" },
    body: method === "GET" ? undefined : JSON.stringify(body ?? {}),
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith("auth/")) window.location.replace(window.location.origin);
    throw new RequestError(response.status, data.message || "The request failed.", data.retryAfter);
  }
  return data as T;
}

export function errorMessage(error: unknown) {
  return error instanceof RequestError ? error.message : "We couldn’t connect. Please try again.";
}

export function useResource<T>(path: string | null) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<{ path: string; revision: number; data?: T; error?: string }>();
  const reload = useCallback(() => setRevision((current) => current + 1), []);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    api<T>(path, "GET", undefined, controller.signal)
      .then((data) => { if (!controller.signal.aborted) setState({ path, revision, data }); })
      .catch((error) => { if (!controller.signal.aborted) setState({ path, revision, error: errorMessage(error) }); });
    return () => controller.abort();
  }, [path, revision]);
  const current = state && state.path === path && state.revision === revision ? state : undefined;
  return { data: current?.data, error: current?.error, loading: !!path && !current, reload };
}
