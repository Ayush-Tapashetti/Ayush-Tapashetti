# Setup

1. Create a repo named exactly like your username (`<username>/<username>`), and make it public.
2. Copy this whole folder into it and push to `main`.
3. Edit `src/config.ts`: your name, nation, club, Lichess/Chess.com names, fetch fields.
4. (Recommended) Create a classic personal access token with the `read:user` scope, then add it as a repo secret named `GH_STATS_TOKEN`. This lets private contributions count.
5. Repo > Actions > gitskin > Run workflow. The cards appear in `assets/` and your profile updates.

## Local preview (no token needed)

    npm install
    npm run preview     # synthetic data, writes assets/*.svg
    GH_TOKEN=ghp_xxx npm run build   # real data
