/**
 * WebSocketClient — thin wrapper around the native WebSocket API.
 *
 * Features:
 *   - Exponential backoff reconnect (1s → 2s → 4s … capped at 30s)
 *   - JWT token injected as ?token= query param (WS handshake has no custom headers)
 *   - Typed message callbacks
 *   - Clean teardown via close()
 */

const WS_BASE =
  process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:8000";

type MessageHandler = (data: unknown) => void;

export class WebSocketClient {
  private ws: WebSocket | null = null;
  private retryDelay = 1_000;      // ms; doubles on each failed reconnect
  private readonly maxDelay = 30_000;
  private shouldReconnect = true;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly symbol: string,
    private readonly getToken: () => string | null,
    private readonly onMessage: MessageHandler,
    private readonly onStatusChange?: (connected: boolean) => void
  ) {}

  /** Open the WebSocket connection (or schedule a reconnect). */
  connect(): void {
    const token = this.getToken();
    if (!token) return; // not authenticated — do not attempt

    const url = `${WS_BASE}/api/v1/ws/prices/${encodeURIComponent(this.symbol)}?token=${encodeURIComponent(token)}`;

    this.ws = new WebSocket(url);

    this.ws.onopen = () => {
      this.retryDelay = 1_000; // reset backoff on successful connection
      this.onStatusChange?.(true);
    };

    this.ws.onmessage = (event: MessageEvent) => {
      try {
        const data = JSON.parse(event.data as string);
        this.onMessage(data);
      } catch {
        // Ignore malformed messages — never crash the UI
      }
    };

    this.ws.onclose = (event) => {
      this.onStatusChange?.(false);
      // Code 4001 means the server rejected the token — don't retry
      if (event.code === 4001 || !this.shouldReconnect) return;
      this._scheduleReconnect();
    };

    this.ws.onerror = () => {
      // onerror is always followed by onclose; reconnect logic is there
    };
  }

  private _scheduleReconnect(): void {
    this.reconnectTimer = setTimeout(() => {
      this.retryDelay = Math.min(this.retryDelay * 2, this.maxDelay);
      this.connect();
    }, this.retryDelay);
  }

  /** Cleanly close the connection without triggering a reconnect. */
  close(): void {
    this.shouldReconnect = false;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.ws?.close();
    this.ws = null;
  }

  get isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }
}
