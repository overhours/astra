# ASTRA race server

Race a friend needs a tiny relay so two games can find each other by code. It runs free on Cloudflare Workers. It only passes messages between the two players of a race and stores nothing.

## Deploy (once)

1. Make a free account at https://dash.cloudflare.com/sign-up.
2. In this folder:

   ```
   npm install
   npx wrangler login
   npm run deploy
   ```

   `wrangler login` opens your browser to approve access. `deploy` prints the address, like `https://astra-race.<your-name>.workers.dev`.
3. Put that address in `src/versus.js`, with `wss://` instead of `https://`:

   ```js
   export const RELAY_URL='wss://astra-race.<your-name>.workers.dev'
   ```
4. Rebuild the game (`npm run build:app` for the EXE, `node build.mjs` for `index.html`) and send your friend the new build.

## Test locally

`npm run dev` here runs the relay at `ws://127.0.0.1:8787`. Open the game with `?relay=ws://127.0.0.1:8787` on the address, and run `node test/relay.mjs` or `node test/versus.mjs` from the project root.

## Limits

The free plan allows 100,000 requests a day. One race uses a few hundred, so this covers casual play many times over.
