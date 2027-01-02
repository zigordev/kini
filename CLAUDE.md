# kini

Kini is a product of the zigordev platform. A football quiniela that a group of friends plays as a team. It is an API on its own PostgreSQL and a web app, with a phone app, made on 2027-01-01 from toolkit's product template at v1.126.0. The template's examples are gone, its own pages start with the teams and come one pull request at a time, and it is not deployed yet. [Record 0001](docs/adr/0001-kini-starts-from-the-product-template.md) says why it starts this way, [record 0002](docs/adr/0002-the-templates-examples-go-before-kinis-own-pages-come.md) what went and what stayed, and [How Kini reaches production](docs/cloud-first-deploy.md) what is missing until it is live. The table at the top of the [README](README.md) says where everything lives. The core rules in `.claude/rules/core.md` apply here as everywhere.

## Commands

- `pnpm install` installs the dependencies and the git hooks.
- `pnpm check` runs what CI runs: lint, build, type check, and tests with coverage. Docker has to run, because the API's tests start a real PostgreSQL and a real Kafka. With OrbStack, put `DOCKER_HOST="unix://$HOME/.orbstack/run/docker.sock"` before the command.
- `pnpm check:quick` runs the same without coverage and without the tests that need a container. The push hook runs it.
- `pnpm local:up` starts the shared services and the product in containers, at `http://kini.localhost`. `pnpm local:down` stops the product only.
- `pnpm dev api` or `pnpm dev web` runs that one app on this Mac with hot reload, beside the containers.
- `pnpm check:contract` builds both images and holds them, and the compose files, to the platform contract.
- `pnpm build && pnpm test:browser` runs the web app's browser tests, which cover every `*.client.tsx` against the floor, and then the page check, which opens every page in Chromium in both languages and both colour schemes, with axe.
- `pnpm test:journeys` walks the web app's journeys in Chromium against the containers that `pnpm local:up` starts.
- `pnpm --dir apps/kini-mobile run ios`, or `run android`, builds the phone app and opens it on this Mac's simulator or emulator. `run test:screens` walks its screens with Maestro.
- `pnpm --dir apps/kini-api run db:generate --name <change>` writes the SQL of a change to the API's schema. `run openapi` rewrites its `openapi.json`, and `pnpm --dir packages/kini-api-client run generate` the client's types from it.
- `pnpm exec zigordev logo` writes every size of the logo again after a change to `logo/mark.svg`.
- `pnpm exec zigordev check` runs the rules a machine can check, and `pnpm exec zigordev sync` copies the shared files again.

## Rules of this repo

- The repo keeps the template's shape. A change that the template should have too goes to toolkit first.
- Once the Deploy job exists, a merge to `main` deploys. A change that should not be live yet ships behind a flag with a removal date.
- A new secret is a new line `NAME=` in `.env.production.example` and a line on the page [How Kini reaches production](docs/cloud-first-deploy.md). Its value is the owner's to store in Parameter Store before the merge that needs it.
- The PostgreSQL of this product listens on `127.0.0.1:5437` on the laptop. No other product uses that port.
- Browser monitoring sends from every page to `/rum`. A new interaction joins `apps/kini-web/src/lib/interactions.ts` in the pull request that records it.
- A write that changes what an open page shows sends its notice through `notifyChange` of `@zigordev/live`, inside the same transaction, as `tellPerson` does for a new team. The shell of the `(app)` pages takes the time before its first read and hands it on through `DrawnAt`. A page that shows what can change draws `LivePage`, and a page with a form draws none, so nothing moves while a person types.
- Only its members reach a team, as record 0003 says. A new route of a team goes inside the plugin with the hook `onlyMembers`, and a new page starts with `requireTeam`. No address, log line, metric or trace carries a team's name.
- Spanish is the first language: Spanish at `/account`, English at `/en/account`. The order of `locales` in `apps/kini-web/src/i18n/locales.ts` decides it, and tests hold the code to that list. The README, the user manual and this file say it in words, which no test reads.
- A text of the web app changes in every file of `apps/kini-web/messages/` together. A commit that changes only files in a `messages/` folder may come from Fink, the translators' editor, and keeps its translator as author.
- A shared file is changed in toolkit, never here. `pnpm check` fails while a copy differs.
