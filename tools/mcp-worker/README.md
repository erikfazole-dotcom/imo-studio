# Private Cloudflare relay for IMO Studio

One mobile Studio session and one trusted client group per Worker. Each owner deploys their own copy. The Worker receives your tools, results and bearer token. Only configure an origin you control. The bundled Worker supports HTTPS POST clients with custom bearer headers. It does not offer OAuth sign-in or an SSE stream. Requests time out after 55 seconds. Keep Studio open.

1. In this directory run `npx wrangler login` and `npx wrangler deploy`. Copy your HTTPS workers.dev origin. The relay rejects requests until a secret is configured.
2. In the mobile MCP tab open Settings. Paste the origin under Cloud MCP relay and tap Apply. Changing the origin disables MCP and generates a fresh token and session. Copy the **new** bearer token from Authentication.
3. Run `npx wrangler secret put STUDIO_TOKEN` in this directory. Paste the token into the prompt. Never commit it. The Worker always requires this secret.
4. Turn on MCP and check for Connected. Copy Endpoint URL into your client and add the Authorization header with the value `Bearer YOUR_TOKEN`. Grant only the tool groups you need.
5. After rotating the token, repeat step 3 and reconnect. After choosing New URL, update the client URL. Use default restores the built-in relay with new credentials.

For laptop clients on the same computer use the local endpoint shown in MCP Settings. No Worker is required. Other mobile servers can implement the register, settings, ping, request and response frames used by the native transport at /__mcp_ws and the HTTPS endpoint at /__mcp/SESSION.

Run `node --test test.mjs` for an offline protocol check.
