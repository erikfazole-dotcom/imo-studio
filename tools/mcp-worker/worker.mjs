// Private, single-Studio relay. The Worker secret must match the app's token.
// No storage, request logging, OAuth, or unauthenticated MCP calls.
const endpoint = /^\/__mcp\/([0-9a-f]{16})(?:\/mcp)?$/;
const fail = (status) => new Response(null, { status });
const maxBytes = 4 * 1024 * 1024;

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!/^[a-f0-9]{32}$/.test(env.STUDIO_TOKEN || "")) return fail(503);
    if (url.pathname === "/__mcp_ws") {
      if (req.headers.get("Upgrade")?.toLowerCase() !== "websocket") return fail(426);
      if (req.headers.has("Origin")) return fail(403);
    } else {
      if (!endpoint.test(url.pathname)) return fail(404);
      if (req.headers.get("Authorization") !== "Bearer " + env.STUDIO_TOKEN) return fail(401);
      if (req.method !== "POST") return fail(405);
      if (req.headers.has("Origin")) return fail(403);
      if (Number(req.headers.get("content-length")) > maxBytes) return fail(413);
    }
    return env.RELAY.get(env.RELAY.idFromName("studio")).fetch(req);
  }
};

export class Relay {
  constructor(state, env) {
    this.token = env.STUDIO_TOKEN;
    this.pending = new Map();
  }

  disconnect(ws) {
    if (ws !== this.socket) return;
    this.socket = null;
    this.session = null;
    for (const finish of this.pending.values()) finish(fail(503));
  }

  receive(ws, origin, data) {
    const msg = JSON.parse(data);
    if (msg.type === "register") {
      if (msg.token !== this.token || !/^[a-f0-9]{16}$/.test(msg.session)) {
        ws.send(JSON.stringify({type:"error", message:"Check the Worker token"}));
        ws.close(1008, "Unauthorized");
        return;
      }
      if (this.socket && ws !== this.socket) {
        const old = this.socket;
        this.disconnect(old);
        old.close(1000, "Replaced");
      }
      this.socket = ws;
      this.session = msg.session;
      ws.send(JSON.stringify({type:"registered", mcp_url:origin + "/__mcp/" + msg.session}));
    } else if (ws === this.socket) {
      if (msg.type === "ping") ws.send('{"type":"pong"}');
      if (msg.type === "settings" && msg.token !== this.token) {
        this.disconnect(ws);
        ws.close(1008, "Update Worker token");
      }
      if (msg.type === "response") {
        this.pending.get(msg.id)?.(msg.response == null ? fail(202) : Response.json(msg.response));
      }
    }
  }

  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === "/__mcp_ws") {
      const [client, ws] = Object.values(new WebSocketPair());
      ws.accept();
      const timer = setTimeout(() => ws.close(1008, "Register first"), 8000);
      ws.addEventListener("message", ({data}) => {
        try {
          this.receive(ws, url.origin, data);
          if (ws === this.socket) clearTimeout(timer);
        } catch {
          this.disconnect(ws);
          ws.close(1008, "Invalid message");
        }
      });
      const close = () => { clearTimeout(timer); this.disconnect(ws); };
      ws.addEventListener("close", close);
      ws.addEventListener("error", close);
      return new Response(null, {status:101, webSocket:client});
    }
    const session = endpoint.exec(url.pathname)?.[1];
    if (!this.socket || session !== this.session) return fail(503);
    const body = await req.text();
    if (body.length > maxBytes) return fail(413);
    let message;
    try { message = JSON.parse(body); } catch { return fail(400); }
    if (message?.jsonrpc !== "2.0" || typeof message.method !== "string") return fail(400);
    if (!this.socket || session !== this.session) return fail(503);
    if (this.pending.size >= 16) return fail(429);
    const id = crypto.randomUUID();
    return new Promise(resolve => {
      const finish = result => {
        clearTimeout(timer);
        this.pending.delete(id);
        resolve(result);
      };
      const timer = setTimeout(() => finish(fail(504)), 55000);
      this.pending.set(id, finish);
      try {
        this.socket.send(JSON.stringify({type:"request", client:"Private MCP", id, message}));
      } catch { finish(fail(503)); }
    });
  }
}
