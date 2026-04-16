type EventHandler = (data: RealtimeEvent) => void;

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

class EventBus {
  private listeners = new Map<string, Set<EventHandler>>();
  private globalListeners = new Set<EventHandler>();

  on(event: string, handler: EventHandler) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(handler);
    return () => this.listeners.get(event)?.delete(handler);
  }

  onAny(handler: EventHandler) {
    this.globalListeners.add(handler);
    return () => this.globalListeners.delete(handler);
  }

  emit(event: RealtimeEvent) {
    const handlers = this.listeners.get(event.type);
    if (handlers) {
      for (const h of handlers) {
        try {
          h(event);
        } catch {
          // ignore handler errors
        }
      }
    }
    for (const h of this.globalListeners) {
      try {
        h(event);
      } catch {
        // ignore handler errors
      }
    }
  }
}

// Singleton — works within a single serverless invocation.
// Vercel serverless is stateless across requests, so SSE connections
// within the same invocation will receive events, but cross-invocation
// events rely on the polling fallback.
const globalForBus = globalThis as unknown as { eventBus: EventBus };
export const eventBus = globalForBus.eventBus || new EventBus();
if (process.env.NODE_ENV !== "production") globalForBus.eventBus = eventBus;
