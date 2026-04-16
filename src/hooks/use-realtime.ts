"use client";

import { useEffect, useRef, useCallback } from "react";

export interface RealtimeEvent {
  type:
    | "message:created"
    | "message:updated"
    | "conversation:updated"
    | "conversation:created"
    | "contact:updated"
    | "kanban:card_moved"
    | "typing";
  payload: Record<string, unknown>;
  timestamp: number;
}

type EventCallback = (event: RealtimeEvent) => void;

/**
 * Hook for real-time events. Tries SSE first, falls back to polling.
 *
 * @param onEvent - callback invoked for each event
 * @param pollUrl - optional polling URL (defaults to null = no polling fallback)
 * @param pollIntervalMs - polling interval in ms (default 3000)
 */
export function useRealtime(
  onEvent: EventCallback,
  pollUrl?: string | null,
  pollIntervalMs = 3000
) {
  const callbackRef = useRef(onEvent);
  callbackRef.current = onEvent;

  const sseConnected = useRef(false);

  useEffect(() => {
    let eventSource: EventSource | null = null;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let lastPollTime = Date.now();
    let cancelled = false;

    function startSSE() {
      try {
        eventSource = new EventSource("/api/events");

        eventSource.onopen = () => {
          sseConnected.current = true;
          // Stop polling if SSE connects
          if (pollTimer) {
            clearInterval(pollTimer);
            pollTimer = null;
          }
        };

        eventSource.onmessage = (e) => {
          try {
            const event = JSON.parse(e.data) as RealtimeEvent;
            callbackRef.current(event);
          } catch {
            // ignore parse errors
          }
        };

        eventSource.onerror = () => {
          sseConnected.current = false;
          eventSource?.close();
          eventSource = null;

          // Fall back to polling
          if (!cancelled && pollUrl) {
            startPolling();
          }

          // Retry SSE after 5s
          if (!cancelled) {
            setTimeout(() => {
              if (!cancelled && !sseConnected.current) {
                startSSE();
              }
            }, 5000);
          }
        };
      } catch {
        // SSE not supported, use polling
        if (pollUrl) startPolling();
      }
    }

    function startPolling() {
      if (pollTimer || !pollUrl) return;

      pollTimer = setInterval(async () => {
        if (sseConnected.current) return;

        try {
          const separator = pollUrl.includes("?") ? "&" : "?";
          const url = `${pollUrl}${separator}since=${lastPollTime}`;
          const res = await fetch(url);
          if (!res.ok) return;

          const events = (await res.json()) as RealtimeEvent[];
          for (const event of events) {
            callbackRef.current(event);
          }
          lastPollTime = Date.now();
        } catch {
          // ignore poll errors
        }
      }, pollIntervalMs);
    }

    startSSE();

    return () => {
      cancelled = true;
      eventSource?.close();
      if (pollTimer) clearInterval(pollTimer);
    };
  }, [pollUrl, pollIntervalMs]);

  const connected = useCallback(() => sseConnected.current, []);

  return { connected };
}
