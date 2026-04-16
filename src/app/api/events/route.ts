import { eventBus, type RealtimeEvent } from "@/lib/event-bus";

export const maxDuration = 60;

export async function GET() {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      // Send a heartbeat every 15s to keep connection alive
      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": heartbeat\n\n"));
        } catch {
          clearInterval(heartbeat);
        }
      }, 15000);

      const unsubscribe = eventBus.onAny((event: RealtimeEvent) => {
        try {
          const data = JSON.stringify(event);
          controller.enqueue(encoder.encode(`data: ${data}\n\n`));
        } catch {
          // Connection closed
        }
      });

      // Clean up when the stream is cancelled
      const originalCancel = controller.close.bind(controller);
      void originalCancel; // reference to avoid lint

      // Use AbortController pattern for cleanup
      const cleanup = () => {
        clearInterval(heartbeat);
        unsubscribe();
      };

      // Store cleanup for when stream ends
      (controller as unknown as { _cleanup: () => void })._cleanup = cleanup;
    },
    cancel(controller) {
      const c = controller as unknown as { _cleanup?: () => void };
      c._cleanup?.();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
