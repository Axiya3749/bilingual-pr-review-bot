# Bilingual PR Review Bot

A GitHub Action that reviews pull requests using OpenAI and posts feedback in
**English, Simplified Chinese, and Traditional Chinese** (both Chinese
sections collapsed by default to keep comments short).

Most AI PR-review bots are English-only. This one is aimed at open source
projects with Chinese-speaking maintainers or contributors — covering both
Simplified (mainland China) and Traditional (Taiwan/Hong Kong) so nobody has
to translate feedback themselves.

## What it does

On every pull request, the bot:
1. Reads the code diff.
2. Sends it to OpenAI, asking for a short review (bugs, breaking changes, missing tests/docs).
3. Posts the review as a PR comment: English visible, 简体中文 and 繁體中文 each in a collapsible section.

## Project structure

```
pr-review-bot/
├── action.yml            # Defines the action's inputs and entry point
├── src/index.ts           # The actual bot logic (edit this)
├── dist/index.js          # Compiled/bundled version GitHub actually runs
├── .github/workflows/
│   └── example-usage.yml  # Example of how another repo would use this
├── package.json
├── tsconfig.json
└── LICENSE
```

## Setup (one-time)

1. **Get an OpenAI API key**: https://platform.openai.com/api-keys
2. **Create a new GitHub repo** (e.g. `bilingual-pr-review-bot`) and push this
   folder's contents to it.
3. **Never commit your API key.** It gets added as a secret in step 5 below.

## How to build after making changes

Whenever you edit `src/index.ts`, you must rebuild `dist/index.js` before
committing — GitHub Actions runs the compiled file, not the TypeScript source:

```bash
npm install
npm run build
git add dist/index.js
git commit -m "rebuild dist"
```

## Publishing it so other repos can use it

1. Push to GitHub, then tag a release: `git tag v1 && git push origin v1`
2. Anyone can now reference it in their own workflow as:
   `uses: Axiya3749/bilingual-pr-review-bot@v1`
   (see `.github/workflows/example-usage.yml` for a full example)

## How a maintainer would install it on THEIR repo

1. Add `OPENAI_API_KEY` as a repo secret (Settings → Secrets and variables → Actions).
2. Copy `example-usage.yml` into their own `.github/workflows/` folder.
3. Open a test PR — the bot comments automatically.

## Ideas for making it stand out further

- Auto-detect the PR's language (if the description/commits are in Chinese, lead with 中文 first)
- Skip review on trivial changes (typos, formatting-only diffs) to save API costs
- Let maintainers configure severity (only comment on high-risk changes)

## License

MIT — see [LICENSE](./LICENSE).

## Security

`@v1` is a floating tag and can be moved to a different commit later. For production use, pin to a specific commit SHA instead:

```yaml
uses: Axiya3749/bilingual-pr-review-bot@b8be2f727057cd0163765a5c481bc0901db378e3 # v1
```

Check the [commits on the v1 tag](https://github.com/Axiya3749/bilingual-pr-review-bot/commits/v1) for the latest SHA if this one has since moved.

## Security

`@v1` is a floating tag and can be moved to a different commit later. For production use, pin to a specific commit SHA instead:

```yaml
uses: Axiya3749/bilingual-pr-review-bot@b8be2f727057cd0163765a5c481bc0901db378e3 # v1
```

Check the [commits on the v1 tag](https://github.com/Axiya3749/bilingual-pr-review-bot/commits/v1) for the latest SHA if this one has since moved.
