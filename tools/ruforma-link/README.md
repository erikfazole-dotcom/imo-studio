# IMO × RuForma

Use a free, one-time code for each model. You only need to sign in to Roblox in IMO Studio. RuForma never asks for your Roblox password or a separate connection password.

1. In IMO Studio open **MCP → RuForma → Create & copy IMO code**. The code lasts 15 minutes.
2. In RuForma open **IMO → Paste IMO code** on Android, or paste into the code field on desktop. Choose **Send to IMO**. You can also explicitly allow a connected AI to send once.
3. Return to **MCP → RuForma** in IMO. The tab checks for the model while visible and focused. Review the counts and choose **Insert into Workspace**. This keeps the meshes local.
4. To get Roblox IDs, choose **Review Roblox mesh & texture uploads**. Check the owner and assets, then confirm **Upload and Replace**. The review includes only imported meshes and images used by this model. Matching references elsewhere in the place also receive the new IDs. Undo restores the local references. It cannot remove uploads from Roblox.

The relay accepts a visible GLB scene up to 16 MiB. Local GLB, RBXM and RBXMX import supports up to 40 MiB. A rig can include visual geometry and baked motion without a Roblox Humanoid. Uploading individual assets does not publish the place or the assembled model. Roblox permissions and moderation still apply.

Keep the send code private. The first sender fills the inbox. Only IMO has the separate read token. Stopping the wait discards the local tokens. The HTTPS relay temporarily stores the model and does not independently verify Roblox identities. Transfers are not end-to-end encrypted. The scheduled cleanup removes expired pairs.

Run `node --test tools/ruforma-link/test.mjs` with Node 24. The Worker requires D1 DB with schema.sql, CREATE_LIMIT and LIMIT rate limit bindings, and a scheduled cleanup trigger.
