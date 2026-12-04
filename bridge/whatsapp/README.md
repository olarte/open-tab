# WhatsApp bridge

Lucho listens to one family group through a linked device. This process is a normal Node program. It has to stay running on a computer that stays on. It does not run on Vercel. Vercel only hosts the web app and `POST /api/agent/whatsapp`.

The bridge signs in with WhatsApp multi-device (the same path as WhatsApp > Linked devices). It saves the session in `auth/`. That folder is gitignored. Do not commit it, and do not put a private key in this folder.

## Run

1. On the Next app, set `BRIDGE_SHARED_SECRET` to a long random string and restart the app.
2. From this folder:

```bash
npm install
cp .env.example .env
```

3. Edit `.env`:

- `BRIDGE_SHARED_SECRET` — the same string as the app
- `OPEN_TAB_API_URL` — default `http://127.0.0.1:3000`
- `WHATSAPP_FAMILY_GROUP_JID` or `WHATSAPP_FAMILY_GROUP_NAME` — the family group
- `WHATSAPP_DM_ALLOWLIST` — optional comma-separated phone numbers that may message Lucho directly

4. Start it:

```bash
npm start
```

5. On the phone: WhatsApp > Linked devices > Link a device. Scan the QR printed in this terminal.

The bridge forwards messages from that group, and from allowlisted direct chats, to `POST /api/agent/whatsapp`. Lucho writes down needs and stays quiet in the group. He replies only when the message says "Lucho", or when the message is a direct chat from an allowlisted number. Payments use the same cap as the web chat.

If the process stops, start it again on the same machine. The saved session skips the QR until WhatsApp unlinks the device.
