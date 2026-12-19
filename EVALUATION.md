# Evaluator walkthrough

Use Node 22 or later. Run `npm ci`, `npm run build`, then `npm start`. Open http://127.0.0.1:4173/runs/2026 in a fresh browser profile. No key is required.

1. Open the Node.js public example in Graph. Search for “Node”, click a dot or line and open its evidence.
2. Return to My workspace. For an independent import test, paste the following in the import dialog. Keep the private default.

   ```text
   2026-03-04: Exhausted after launch meetings.
   2026-03-04: Client review lasted five hours.
   2026-04-01: Focus helped us make progress.
   2026-05-01: PRIVATE-SENTINEL tired after work.
   ```

3. In Sources make only the first three entries shareable. In Graph look for the shared March date. Inspect the originals.
4. In Reflections ask “Which months drained me most?”, then “Why?”, then “I disagree”. Mark strain under review. Open Plan and select the comparison experiment.
5. Preview the selected experiment and export Markdown. Verify the comparison appears, the unselected experiment is absent and PRIVATE-SENTINEL cannot be found. Mark the March journal entry private and export again to verify the entry disappears.

For a hosted Node demo set APP_HOST=0.0.0.0 and use the platform PORT. Leave GEMINI_API_KEY unset for public demos. For a protected deployment behind authentication, set APP_ORIGIN to the exact HTTPS origin without a trailing slash and supply the key as a server secret. Origin checking alone does not protect a paid API. The app has no built-in authentication or rate limits.

Records are stored unencrypted per browser origin. Plan selections and challenges last for the current session and reset on source or year changes. Local findings use English keywords. Gemini extraction is optional and runs once per pending shareable source on request. Search uses graph and text matching, without vector embeddings.
