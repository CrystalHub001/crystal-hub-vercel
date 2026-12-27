# Crystal Hub Vercel

## Deploy
1. Import this folder into Vercel (Root Directory must be the folder containing `vercel.json`).
2. Use the Node.js runtime version 18 or newer.
3. Deploy. The static homepage is `/` and `/panel`.
4. The panel submits to `POST /api/send-panel`.

## Discord Interactions
Set the Vercel environment variable `DISCORD_PUBLIC_KEY` to the public key from the Discord Developer Portal. Set the Discord application's Interactions Endpoint URL to `https://YOUR-DOMAIN/api/interactions`.

## Notes
- Do not commit webhook URLs or bot tokens.
- The interactions endpoint disables Vercel's JSON body parser because Discord signature verification requires the original raw request body.
- `/panel` is rewritten to the same homepage as `/` so both paths show the same UI.
