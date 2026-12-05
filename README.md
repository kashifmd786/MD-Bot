# Shaheen MD Bot

A Baileys-based WhatsApp bot with Telegram pairing, group tools, downloads, media utilities, Islamic commands, AI support, and individual Textmaker commands.

## Security
Never upload `.env`, `auth_info/`, or `data/` to GitHub. This project ignores them. If an old Telegram token was ever exposed, revoke it in `@BotFather` and create a new one.

## Run locally

Use Node.js 20.x and npm 10.x.

```bash
npm ci
cp .env.example .env
# Edit .env and add your own values
npm run check
npm start
```

Open `http://localhost:3000/health` to confirm the HTTP server is alive.

## Upload to GitHub

Create a new repository and upload the project files. Do not upload `.env`, `auth_info/`, `data/`, or `node_modules/`. Keep `package.json`, `package-lock.json`, `railway.json`, `nixpacks.toml`, `.node-version`, `commands/`, and `lib/`.

```bash
git init
git add .
git commit -m "Prepare Shaheen MD Bot for Railway"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
git push -u origin main
```

## Deploy on Railway

1. Create a Railway project and select **Deploy from GitHub repo**.
2. Select this repository. Railway uses `railway.json` and runs `npm ci --omit=dev`, then `npm start`.
3. In Railway **Variables**, add:

| Variable | Required | Value |
|---|---:|---|
| `TELEGRAM_BOT_TOKEN` | Yes | A new token from `@BotFather` |
| `OWNER_NUMBER` | Yes | WhatsApp owner number with country code, digits only, e.g. `923001234567` |
| `NODE_ENV` | Recommended | `production` |
| `CLUSTER` | Recommended | `false` |
| `MAX_SESSIONS` | Recommended | `1` |
| `QUEUE_CONCURRENCY` | Recommended | `3` |
| `OPENAI_API_KEY` | Optional | Only for `.ai` |
| `AI_BASE_URL` | Optional | `https://api.openai.com/v1` |
| `AI_MODEL` | Optional | `gpt-4o-mini` |

Do not set a fixed `PORT`; Railway supplies it automatically. The bot listens on `process.env.PORT` and exposes `/health` for the Railway health check.

4. Add a Railway **Volume** mounted at `/app/auth_info` and another mounted at `/app/data`. These folders contain WhatsApp pairing credentials and bot settings. Without persistent storage, the bot may require pairing again after a restart or redeploy.
5. Deploy and open the Railway domain followed by `/health`. A successful response includes `"status":"ok"`.
6. Open your Telegram bot, send `/start`, provide the WhatsApp number, and use the pairing code.

## Textmaker commands

After pairing, send `.menu` in WhatsApp. Commands are individually registered:

`.1917`, `.arena`, `.birthday`, `.bday`, `.happybirthday`, `.blackpink`, `.devil`, `.fire`, `.glitch`, `.hacker`, `.ice`, `.impressive`, `.leaves`, `.light`, `.matrix`, `.metallic`, `.neon`, `.purple`, `.sand`, `.snow`, `.thunder`

Examples:

```text
.neon Shaheen TV
.birthday Ali
.fire Shaheen
```

## Included deployment files

- `railway.json` — Railway build, start, health check, and restart settings.
- `nixpacks.toml` — Node 20 build configuration.
- `.node-version` — pins Node 20.19.1.
- `.env.example` — safe variable template with no secret.
- `scripts/preflight.js` — loads command modules to catch missing dependencies before deployment.

## Troubleshooting

- **Telegram token missing:** add `TELEGRAM_BOT_TOKEN` in Railway Variables and redeploy.
- **Bot pairs again after restart:** add the volumes and verify mount paths are exactly `/app/auth_info` and `/app/data`.
- **Build fails:** confirm `package-lock.json` is uploaded and Railway is building from the repository root.
- **Textmaker error:** deploy the latest repository version. The current Textmaker client handles dynamic ePhoto tokens, build servers, cookies, full image URLs, and a fallback template.
- **Health check fails:** open `/health`; do not use `/` as the health check endpoint.

External APIs and third-party services can change independently of this code. Use only accounts and tokens you control.
