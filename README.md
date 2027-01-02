# Kini

A football quiniela that a group of friends plays as a team.

It was made on 2027-01-01 as a copy of [toolkit](https://github.com/zigordev/toolkit)'s product template at v1.126.0, as [record 0001](docs/adr/0001-kini-starts-from-the-product-template.md) says. The template's examples are gone, as [record 0002](docs/adr/0002-the-templates-examples-go-before-kinis-own-pages-come.md) says. So far it holds a front page that says what Kini is, sign-in and the account, on the web and on the phone, and on the web the teams, which anyone with an account can make. Joining one comes next, then the rounds and the season, each in a pull request of its own.

## What it is

A product on the platform is an API and a web app that is one of its clients. This is the smallest product of that shape, wired with the shared packages, `@zigordev/*`.

| Path                             | What it holds                                                                                                                                                                                                                                                                                                           |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/kini-api`                  | The API: a Fastify service on `@zigordev/api` with sign-in, whose emails it sends to the notifications service over Kafka, the teams with their members and their activity, and the phones that receive push messages. Its flags in `flags.json`, its migrations in `drizzle/`, its `openapi.json` and its `Dockerfile` |
| `apps/kini-web`                  | The web app: a Next.js app with a front page for visitors, the sign-in pages, the pages of a team and the account, its texts in `messages/en.json` and `messages/es.json`, its inlang project in `project.inlang/`, and the `Dockerfile` of it                                                                          |
| `apps/kini-mobile`               | The mobile app: an Expo app for iOS and Android, one more client of the API, with one file per screen in `app/` and its screen tests in `maestro/flows`                                                                                                                                                                 |
| `packages/kini-api-client`       | The API's typed client: the types written from `openapi.json`, and `createKiniApiClient()` on openapi-fetch                                                                                                                                                                                                             |
| `packages/kini-client-generator` | The one package that writes those types, with openapi-typescript on its own TypeScript 5.9.3                                                                                                                                                                                                                            |
| `compose.yaml`                   | The whole product as it runs everywhere: both apps, the API's migrate job and the product's PostgreSQL, each with its limits and health check                                                                                                                                                                           |
| `compose.local.yaml`             | What differs on the laptop: the images are built here, and the address is `kini.localhost`                                                                                                                                                                                                                              |
| `compose.production.yaml`        | What differs in production: the address, and that the deploy runs the migrate job itself                                                                                                                                                                                                                                |
| `compose.test.ts`                | The test that holds the three compose files and the two Dockerfiles to the container rules                                                                                                                                                                                                                              |
| `package.json`                   | The scripts `local:up`, `local:down`, `local:reset`, `check:contract` and `test:journeys`                                                                                                                                                                                                                               |
| `.env.production.example`        | The names of the secrets that production needs. Only the names: the values live in AWS Parameter Store                                                                                                                                                                                                                  |
| `docs/user-manual.md`            | The user manual: every part of the app, screen by screen and flow by flow, as the people who use it see it                                                                                                                                                                                                              |
| `docs/local-first-start.md`      | From a laptop with nothing installed to the product running in containers                                                                                                                                                                                                                                               |
| `docs/cloud-first-deploy.md`     | How a merge reaches production, and the list of what is still missing until it does                                                                                                                                                                                                                                     |
| `.github/workflows/ci.yml`       | The product's caller: the pipeline on every pull request, then publish and, once the product is live, deploy on every merge to `main`                                                                                                                                                                                   |
| `.github/workflows/rerun.yml`    | Runs a pull request's jobs again when none of GitHub's machines picked them up, as toolkit's record 0095 says. toolkit holds the same file                                                                                                                                                                              |

Its product name is `kini`, and each app's name starts with it, such as `kini-api` and `kini-web`. Every app has one name, in its folder, its package, its compose service, its image and its telemetry.

## What it is built with

| Tool                             | What it does here                                                                                                                                                                                     |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node.js 26                       | Runs both apps. The API's TypeScript files run directly, with no build step                                                                                                                           |
| Fastify 5                        | Serves the API's routes                                                                                                                                                                               |
| Next.js 16                       | Builds the web app, and renders its page on the server at each request                                                                                                                                |
| React 19                         | The web app's pages                                                                                                                                                                                   |
| next-intl                        | Picks each request's language, and gives each page its texts in English or Spanish                                                                                                                    |
| `@zigordev/ui`                   | Every button, field, checkbox and message on the pages, from the design system, in light and in dark                                                                                                  |
| React Hook Form                  | Every form, checked by a Zod schema, with each problem shown under its field in the person's language                                                                                                 |
| TanStack Query                   | A page's calls to the API from the browser, through `openapi-react-query` on the typed client                                                                                                         |
| Playwright and axe               | Open every page in Chromium and check it for accessibility and for its content security policy, and walk the journeys against the containers                                                          |
| `@zigordev/rum`                  | Browser monitoring with Grafana Faro, once `RUM_URL` is set                                                                                                                                           |
| `@zigordev/live`                 | Tells the open pages of a person at once that their teams changed, so that they are drawn again. It also keeps an open page when such a refresh gets lost, and asks again once the app can be reached |
| Expo and React Native            | The mobile app, `apps/kini-mobile`, for iOS and Android, with one file per screen through Expo Router                                                                                                 |
| `@zigordev/ui-native`            | Every button, field, checkbox and message on the mobile app's screens, from the design system, in light and in dark                                                                                   |
| Better Auth's Expo client        | Sign-in on the mobile app. `expo-secure-store` keeps the session, and `expo-network` says when the phone's network is back                                                                            |
| The inlang CLI                   | Checks the texts inside `pnpm check`, through the `texts` rule of `zigordev check`                                                                                                                    |
| `@zigordev/config`               | Reads each app's settings from the environment once, and stops the app when one is wrong                                                                                                              |
| `@zigordev/otel`                 | Each app's traces, metrics and log lines, and the answer of its health route                                                                                                                          |
| `@zigordev/api`                  | The API's base: the error format, paging, sign-in checks, the OpenAPI pages, the database and the stop                                                                                                |
| PostgreSQL 18                    | The product's database, in a container of its own on a network of its own                                                                                                                             |
| Drizzle                          | The API's queries, and with drizzle-kit the SQL of each migration                                                                                                                                     |
| `@zigordev/test`                 | A real PostgreSQL for the API's tests, with one migrated copy per test file, and a real Kafka                                                                                                         |
| `@zigordev/events`               | Saves each email request in the API's own database, sends it on to Kafka, and reads what became of it                                                                                                 |
| `@zigordev/notifications-events` | The request and outcome events of the notifications service, and the names of their topics                                                                                                            |
| Docker Compose                   | Runs the product as one project of two containers, on the network of the shared services                                                                                                              |
| The Node.js image                | The official image on Alpine Linux, at the same Node.js version as `mise.toml`. Both images are built on                                                                                              |
| Vitest 5                         | Tests the routes and the page, each app once as a real process, and the compose files                                                                                                                 |

## Quick start

There are two ways to run it. The first is the product as it runs in production, in containers. The second is the two apps as plain processes, which needs no Docker.

### In containers, behind the shared services

It needs Docker. The shared services come with it: the ingress, the telemetry agent and Grafana are the package `@zigordev/stack`, which [platform](https://github.com/zigordev/platform) publishes and this folder takes from npm. From this folder:

```bash
pnpm local:up
```

The script has two halves. `zigordev-stack up` starts the shared services and waits until each one is healthy. When they already run, it changes nothing. `docker compose up` then builds both images, starts both containers, and returns when both are healthy. The first build takes a few minutes, most of them downloads.

| Address                             | Answers                                                                                                                                     |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `http://kini.localhost`             | The front page, which says what the product does                                                                                            |
| `http://kini.localhost/api/v1/docs` | The API's own pages, at the same address as the web app: every route, with its requests and its errors                                      |
| `http://kini.localhost/health`      | The web app's health: `ok` while the API is up, and `degraded` while it is down                                                             |
| `http://grafana.localhost`          | Grafana. The dashboard named App, in the folder zigordev, lists `kini-api` and `kini-web`                                                   |
| `http://mail.localhost`             | Mailpit, with the emails that sign-in sent, once the notifications service runs too, as [the emails](#the-emails-through-notifications) say |

`pnpm local:down` stops and removes the two containers, and leaves the shared services running, because other products use them. `pnpm local:reset` does the same, removes the product's volumes, and starts it again.

[The laptop platform](https://github.com/zigordev/toolkit/blob/main/docs/handbook/the-laptop-platform.md) explains the shared services and what an app does to be served. [Telemetry](https://github.com/zigordev/toolkit/blob/main/docs/handbook/telemetry.md) follows one request through Grafana, as a trace, a log line and a metric.

### While you edit one app: hot reload

With the product up in containers, run the one app you are editing on this Mac itself. From this folder:

```bash
pnpm dev web
pnpm dev api
```

| Command        | What runs                                                   | Its address             | A saved change                               |
| -------------- | ----------------------------------------------------------- | ----------------------- | -------------------------------------------- |
| `pnpm dev web` | `next dev`, the web app's dev server                        | `http://localhost:3001` | Shows on the next look at the page, at once  |
| `pnpm dev api` | The API under `node --watch`, which restarts it on a change | `http://127.0.0.1:3000` | The API answers with it about a second later |

No image is built, and the rest of the product keeps running in its containers, behind the shared services. `pnpm dev` alone says how to name the app.

By default the web app's dev server asks the API in its container, through the ingress at `http://kini.localhost`. So `pnpm local:up` has to run first. To see a change of the API on the page, run both: `pnpm dev api` in one terminal, and this in a second:

```bash
API_URL=http://127.0.0.1:3000 pnpm dev web
```

Each app reads its dev settings from its own `.env.development`. The file holds no secret, so it is committed. The app checks those settings with the same schema as in its container, and a variable set in the shell wins over the file. A missing setting stops the app with the same message as in its container. The API's watcher then waits for a change of a file before it tries again.

A dev process differs from its container in a few ways, all on purpose:

| What                | In its container                       | With `pnpm dev`                                                             |
| ------------------- | -------------------------------------- | --------------------------------------------------------------------------- |
| Where it listens    | Port 3000, reached through the ingress | `127.0.0.1` only, so nothing outside this Mac reaches it                    |
| Its version         | `local`                                | `dev`, so Grafana tells the two copies apart                                |
| Its log lines       | Read by the agent, and kept in Grafana | Printed in the terminal, where the agent does not read them                 |
| The API's telemetry | Sent to the agent at `alloy:4318`      | Sent to the agent at `127.0.0.1:4318`, giving up on a send after one second |
| The web's telemetry | Sent to the agent                      | None: `next dev` runs without `@zigordev/otel/register`, see below          |

The web app's dev server also keeps the browser's console out of its own log, with `logging.browserToTerminal: false` in `next.config.ts`. Next.js 16.4.6 writes each browser message into `.next/dev/logs`, and that write made the dev server rebuild and reload the page, which logged again, so every page reloaded forever.

It writes no instructions for AI agents into the app's folder either. `agentRules: false` keeps out Next.js's rules for agents. `experimental.agentUpgrade: false` keeps out the upgrade reminders that Next.js 16.5.1 writes into `AGENTS.md` at each start of `next dev`, and the request to npm for security notices that comes with them. The session rules of every repo come from `@zigordev/dev`, Renovate proposes each new version of Next.js, and the file's markers are comments, which the `comments` rule refuses.

The web app's dev server sends no traces and no metrics. `next dev` compiles a page the first time it is asked for, so its timings say nothing about the app. And the register entry turns every line printed to the console into a JSON line, which would hide the compiler's messages from the person reading the terminal. To see the web app's telemetry, run it in its container.

The API's dev process sends to the agent's port on this Mac, `127.0.0.1:4318`. The shared services publish it from `@zigordev/stack` 1.1.0 on. When the agent cannot be reached there, the dev API writes one error line a minute about it, and carries on. That happens while the shared services are stopped, or when they were last started by a product that holds an older `@zigordev/stack`. The short send timeout keeps a restart at about a second either way.

## The settings

| Variable                                             | Read by          | What it holds                                                                        | When it is not set                                                                |
| ---------------------------------------------------- | ---------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| `OTEL_SERVICE_NAME`                                  | Both             | The app's one name                                                                   | The app does not start                                                            |
| `OTEL_SERVICE_VERSION`                               | Both             | The version that runs, shown in its logs, traces and metrics                         | It is left out                                                                    |
| `LOG_LEVEL`                                          | Both             | `debug`, `info`, `warn` or `error`                                                   | `info`                                                                            |
| `PORT`                                               | Both             | The port the app listens on                                                          | 3000                                                                              |
| `HOST`                                               | The API          | The address it listens on                                                            | `0.0.0.0`, every one                                                              |
| `DATABASE_URL`                                       | The API, the job | The address of the app's database, as its own role                                   | The app does not start                                                            |
| `FLAGS_FILE`                                         | The API          | The path of its flags file                                                           | Its own `flags.json`, beside its `package.json`                                   |
| `AUTH_SECRET`, `AUTH_URL`                            | The API          | Sign-in's secret of at least 32 characters, and the origin browsers use              | Sign-in is off: no `/api/auth/*`, and a route that asks for a session answers 401 |
| `AUTH_GOOGLE_CLIENT_ID`, `AUTH_GOOGLE_CLIENT_SECRET` | The API          | A Google OAuth client, to offer Google                                               | Sign-in offers email and passkeys only                                            |
| `KAFKA_BROKERS`, `KAFKA_USERNAME`, `KAFKA_PASSWORD`  | The API          | The broker as `host:port`, and the API's Kafka user and password. All three, or none | Kafka is off, and sign-in cannot be turned on                                     |
| `DATABASE_ADMIN_URL`                                 | The job          | The superuser's address, to make the app's role and database                         | The job only migrates                                                             |
| `API_URL`                                            | The web          | Where the web app's server reaches the API                                           | The app does not start                                                            |
| `APP_URL`                                            | The web          | The address people open the web app at, such as `http://kini.localhost`              | The app does not start                                                            |
| `RUM_URL`                                            | The web          | The path on the product's own address where browser monitoring sends, such as `/rum` | Browser monitoring is off                                                         |
| `OTEL_EXPORTER_OTLP_ENDPOINT`                        | OpenTelemetry    | Where the telemetry goes. The compose file names the agent                           | `http://localhost:4318`                                                           |
| `OTEL_RESOURCE_ATTRIBUTES`                           | OpenTelemetry    | The environment the app runs in, as `local` or `production`                          | It is left out                                                                    |

The compose files set every one of them that a container needs. An app reads nothing but environment variables.

## The API

The API knows who is signed in, holds [the teams](#the-teams), and keeps the phones that receive push messages. Better Auth serves sign-in itself under `/api/auth/*`, as [sign-in](#sign-in) says.

| Method and path                         | Operation            | Answers                                                                         |
| --------------------------------------- | -------------------- | ------------------------------------------------------------------------------- |
| `GET /api/v1/me`                        | `getMe`              | 200 with the person who is signed in                                            |
| `GET /api/v1/teams`                     | `listTeams`          | 200 with a page of the person's own teams, the last one they joined first       |
| `POST /api/v1/teams`                    | `createTeam`         | 201 with the team and its `Location`, or 409 for a person who is in 50 teams    |
| `GET /api/v1/teams/{teamId}`            | `getTeam`            | 200 with the team, how many members it has and what the person is in it, or 404 |
| `GET /api/v1/teams/{teamId}/members`    | `listTeamMembers`    | 200 with a page of its members, whoever came first at the top, or 404           |
| `GET /api/v1/teams/{teamId}/activities` | `listTeamActivities` | 200 with a page of what happened in it, the newest first, or 404                |
| `POST /api/v1/devices`                  | `registerDevice`     | 201 with the device and its `Location`, or 200 for a known token                |
| `DELETE /api/v1/devices/{deviceId}`     | `removeDevice`       | 204, or 404 for a device that is not theirs                                     |

Each of them asks for the session of a person, in the cookie that sign-in sets, and answers 401 without one. The routes of one team answer 404 to anyone who is not in it. No program has a key to the API, as [record 0002](docs/adr/0002-the-templates-examples-go-before-kinis-own-pages-come.md) says. Every error is a problem in the platform's format, and the docs page at `/api/v1/docs` shows them all. One more route, `GET /api/v1/live`, is the stream of [the live updates](#live-updates).

### The database

The product's PostgreSQL runs as `kini-postgres`, on the network `kini`, which only the API and its job join. On the laptop it also answers at `127.0.0.1:5437`, so that `pnpm dev api` reaches it. The API connects as its own role, `kini_api`, to its own database, `kini_api`.

Before the API starts, the one-shot job `kini-api-migrate` runs on the API's own image: it makes the role and the database when they are missing, and applies the migrations in `apps/kini-api/drizzle/`. On the laptop the API waits for it. In production the deploy runs it once, before the new version starts, and stops when it fails. The handbook page [Data](https://github.com/zigordev/toolkit/blob/main/docs/handbook/data.md) explains why.

A change to the tables is a migration, and a change to a route regenerates the OpenAPI file:

```bash
pnpm --dir apps/kini-api run db:generate --name add_rounds
pnpm --dir apps/kini-api run openapi
```

The first writes the SQL of a schema change into `drizzle/`, which is read and committed as it is. The second writes `openapi.json`, and a test fails while the file and the code differ.

### The client

`packages/kini-api-client` is the typed client of the API. Its types are written from `openapi.json`, so a changed endpoint breaks the code that calls it when it compiles, not in production:

```ts
import { createKiniApiClient } from 'kini-api-client';

const api = createKiniApiClient({ baseUrl: 'http://kini-api:3000', headers: { cookie } });
const { data, error } = await api.GET('/api/v1/me');
```

The web app has the client twice. `serverApi()` in `apps/kini-web/src/lib/server-api.ts` is for a page while the server renders it, and calls the API with the person's cookie and the address they came from, so the API answers as that person and counts the call for them. `browserApi` in `browser-api.ts` beside it is for a form in the browser, and calls the page's own address through TanStack Query. The pages of the teams use both: they read on the server, and their form saves from the browser. The phone app has the client once, as `api` in `apps/kini-mobile/src/api-client.native.ts`, and uses it for its push token.

In containers the ingress sends `/api` to the API, so the browser's requests reach it at the page's own address. The dev server and the page check have no ingress, so `src/app/api/v1/[...path]/route.ts` of the web app hands those requests on to `API_URL`, as `src/app/api/auth/[...all]/route.ts` does for sign-in.

After a change to `openapi.json`, write the types again with `pnpm --dir packages/kini-api-client run generate`. A test fails while they differ from the file. The generator runs on TypeScript 5.9.3, because openapi-typescript does not run on TypeScript 7. [Record 0036](https://github.com/zigordev/toolkit/blob/main/docs/adr/0036-the-client-generator-runs-on-its-own-typescript-5.md) says why, and when that ends.

## The teams

A team, a peña in Spanish, is a group of people who play one quiniela together. Anyone with an account can make one, and is its owner. So far a team holds its maker alone: joining comes next, and then the rounds and the season. Until then the places Round and Stats of a team say what will show there.

| Table         | What a row is                                                                                                          |
| ------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `teams`       | One team: its name, and `short_id`, the eight characters in the address of its pages                                   |
| `memberships` | One person in one team, as `owner`, as `admin` or as `member`. The database lets a team have one owner only            |
| `activities`  | One line of what happened in a team: what, when, and who did it. It keeps no name, so an account that goes leaves none |

One person can be in 50 teams at most, `mostTeams` in `apps/kini-api/src/features/teams/schemas.ts`, so that nobody fills the server.

### Who reaches a team

Only its members, as [record 0003](docs/adr/0003-only-its-members-reach-a-team.md) says. The hook `onlyMembers` in `apps/kini-api/src/features/teams/membership.ts` runs before every route below `/api/v1/teams/{teamId}`, and answers anyone else with the 404 of a team that is not there. In the web app, `requireTeam()` in `src/lib/teams-api.ts` asks a visitor to sign in, and answers any other person with the 404 page.

Every page of a team starts with `/p/` and its short id, such as `/p/k7qp4dxm/team`. So a link opens the right team, and never tells its name. `teamPath()` in `apps/kini-web/src/lib/teams.ts` writes these addresses. The team that a person opened last stays in the cookie `kini.last-team` for a year. The front page leads there, or to the team they joined last, or to "Your teams" while they have none. The account and the pages to choose or make a team belong to no team, so the top bar and the navigation show that same one on them. The logo in the top bar leads to the round of the team in that window, or to "Your teams" while there is none.

### When an account goes

A team with nobody else in it goes too, with its activity. `deleteAccountOf()` in `src/features/account/deletion.ts` deletes the account and each team with nobody else in it in one transaction, so either both go or neither does. The account page says so beside the button. Once a team can have more than one person, the others will keep it, and its role of owner will pass on.

### The log of the teams

| Log event      | Level | Fields   | Written when                                    |
| -------------- | ----- | -------- | ----------------------------------------------- |
| `team.created` | info  | `teamId` | A person made a team                            |
| `team.deleted` | info  | `teamId` | The only member of a team deletes their account |

## Live updates

An open page shows what changes elsewhere without a reload: in another tab, on another device or through the API. [`@zigordev/live`](https://github.com/zigordev/toolkit/blob/main/packages/live/README.md) carries it, as [record 0044](https://github.com/zigordev/toolkit/blob/main/docs/adr/0044-live-updates-reach-pages-as-server-sent-events.md) says. The API adds `GET /api/v1/live` when sign-in is on, in `apps/kini-api/src/plugins/live.ts`, and a page hears the channel of the person who opened it:

| Channel       | Who hears it | What it says                       |
| ------------- | ------------ | ---------------------------------- |
| `person:<id>` | That person  | `team.created`, with the team's id |

- A write that changes what an open page shows runs in a transaction that also sends the notice, as `tellPerson()` in `src/features/teams/live.ts` does.
- `<LivePage />`, in `apps/kini-web/src/app/[locale]/(app)/live-page.client.tsx`, keeps a stream open and asks the server for the page again on any change. "Your teams" draws it, and the layout of a team's pages draws it once for all of them. The pages with a form, which make a team and hold the account, do not listen, so nothing moves while a person types.
- The shell of the `(app)` pages takes the time before it reads anything, and hands it on through `<DrawnAt>`. `<LivePage />` names that time when it opens its stream, so a change that came before, or while a page with a form was open, reaches the whole page, as [record 0105](https://github.com/zigordev/toolkit/blob/main/docs/adr/0105-a-live-page-says-when-it-was-drawn.md) says.
- The page check proves it on the built app: the stand-in API adds a team and gives one a new name, and each open page shows it.

## The phones for push

Kini keeps its people's phones, so that it can send them push messages through the notifications service, as [record 0070](https://github.com/zigordev/toolkit/blob/main/docs/adr/0070-push-uses-expo-notifications-and-a-firebase-project-per-product.md) says. The phone app registers a phone when its person turns notifications on, and removes it when they sign out. Kini sends no push yet: the first ones come with the rounds, to remind people of the matches they have not set.

A phone's push token belongs to the person who registered it last, and no answer and no log line ever carries it. Deleting a person deletes their phones. A token has the shape that the notifications service accepts, 1 to 4,096 visible ASCII characters, so a token the service would refuse is refused at registration.

The notifications service says what became of a push on the same topic as [the emails](#the-emails-through-notifications). When FCM, Firebase's push service, says that a phone's token is no longer registered, or is no token, as `unregistered` or `invalid_token`, the API's consumer deletes that phone in the same transaction. Every other failure stays a warning in the log.

| Log event           | Level | Fields                                                     | Written when                                                                                                                 |
| ------------------- | ----- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `device.registered` | info  | `deviceId`, `created`                                      | A phone is registered. `created` is false for a token that was known                                                         |
| `device.removed`    | info  | `deviceId`                                                 | A phone is removed, by its person                                                                                            |
| `push.sent`         | info  | `requestId`, `deviceId`, `attempts`                        | The notifications service says FCM took it                                                                                   |
| `push.failed`       | info  | `requestId`, `deviceId`, `attempts`, `reason`, `forgotten` | FCM says the phone is gone, once the phone's deletion is saved. `forgotten` says whether the API still had it and deleted it |
| `push.failed`       | warn  | `requestId`, `deviceId`, `attempts`, `reason`              | The notifications service says it will never send it, for any other reason                                                   |

Sent means that FCM took the push, not that the phone showed it: the phone may be off, or its notifications turned off.

An iPhone will get no push at first, because the notifications service sends through FCM only, which reaches Android. Its answer for an iPhone is `push.failed` with `not_configured`, a warning, until the service learns APNs, Apple's push service, as [record 0045](https://github.com/zigordev/toolkit/blob/main/docs/adr/0045-mobile-apps-are-built-with-expo-beside-the-web-app.md) plans.

On this Mac a push reaches a phone only when the laptop's notifications service has the key of the test project `zigordev-test`, at `~/.config/zigordev/firebase/zigordev-test.service-account.json`. `zigordev-stack up` passes it on when the file exists, and its last line says which. Without it every push fails as `not_configured`, and the API logs a warning.

## Sign-in

People sign in through [`@zigordev/auth`](https://github.com/zigordev/toolkit/blob/main/packages/auth/README.md), with email and a password, passkeys, optional two-factor and Google, as [record 0050](https://github.com/zigordev/toolkit/blob/main/docs/adr/0050-sign-in-carries-over-novembers-design.md) says. Better Auth runs in the API, which serves `/api/auth/*`, keeps users and sessions in the API's own database, and answers `GET /api/v1/me` with the person who is signed in. Every other route of [the API](#the-api) asks for the same session.

- **On this Mac, in containers:** sign-in is on at `http://kini.localhost`, as `compose.local.yaml` sets.
- **With the dev servers:** run `pnpm dev api`, and `API_URL=http://127.0.0.1:3000 pnpm dev web` as [hot reload](#while-you-edit-one-app-hot-reload) shows, then open `http://localhost:3001`. The web app forwards `/api/auth/*` to the API on its own origin, and the API has sign-in on for that origin, from `apps/kini-api/.env.development`. The API also reads an untracked `.env.local` beside it, which is where the Google client's two values go. Git ignores every `.env*.local` file.
- **In production:** sign-in is off until the API has `AUTH_SECRET` and `AUTH_URL`. A product sets them once its emails can reach the notifications service, as [the emails](#the-emails-through-notifications) say.

Sign-in sends four emails: verify an address, choose a new password, someone tried to sign up with your address, and confirm a deletion. The API builds each with [`@zigordev/email`](https://github.com/zigordev/toolkit/blob/main/packages/email/README.md), in the language the browser asks for, and the notifications service delivers it, as the next section says. Each wears the product's colours and shows its logo beside its name. The API's `src/product.ts` gives the name, and `AUTH_URL` the address that serves the logo.

The web app has the pages: `/sign-in` with Google, a passkey or a password, `/sign-up` with Google or a password, `/two-factor` for the authenticator's code or a backup code, `/forgot-password` and `/reset-password` for a forgotten password, and `/account` to add a passkey, turn on two-factor, sign out or delete the account. They use `@zigordev/auth/client`. All but the last share one look, a card under the product's logo, as [the pages and their security](#the-pages-and-their-security) says.

"Forgot your password?" on the sign-in page leads to `/forgot-password`, which asks for the email address. The answer is the same whether or not the address has an account, so the page tells nobody who has one. The email's link works once, for one hour, and opens `/reset-password`, which takes the new password. A link that no longer works opens the same page, which then offers a new one. A new password ends every session, so the person signs in again on each device. Somebody who only ever came in with Google gets a password this way too.

The page a person came for travels with them. A page that needs a person, such as `/account`, sends one who is not signed in to `/sign-in?next=%2Faccount`, and the other pages of the card carry that `next` along, also through the link for a new password. So the page opens after the password, Google, a passkey or the second step, and after the button in the email that confirms the address. That email comes once more to somebody who signs in before confirming, and its button leads to the same page. After a password, Better Auth's client opens the page by itself, because the web app sends it as `callbackURL`.

`localPath` in `src/lib/paths.ts` reads each `next` the way a browser does and keeps only a page of this site, so no link leads to another site after a sign-in. An address that names another site or two pages opens the front page instead, which sends a signed-in person on to [their team](#who-reaches-a-team). So does one that Better Auth would refuse: with a backslash anywhere, or with an encoded slash or backslash in its path. So does a sign-in without a `next`.

### Google on this Mac

The owner's client `template on this Mac`, in the Google Cloud project `zigordev`, serves the dev servers of every product: it sends people back to `http://localhost:3001/api/auth/callback/google`, because Google accepts plain http only for `localhost`. So Google works with the dev servers, not at `kini.localhost`:

1. Put `AUTH_GOOGLE_CLIENT_ID` and `AUTH_GOOGLE_CLIENT_SECRET` in `apps/kini-api/.env.local`.
2. With the product up, run `pnpm dev api`, and `API_URL=http://127.0.0.1:3000 pnpm dev web`.
3. Open `http://localhost:3001/sign-in` and choose to continue with Google.

## The emails through notifications

The API never sends mail itself. It hands each email to the notifications service as a request event over Kafka, and reads what became of it, as [record 0042](https://github.com/zigordev/toolkit/blob/main/docs/adr/0042-notifications-takes-requests-and-gives-outcomes-over-kafka.md) says. Kafka is reached only through [`@zigordev/events`](https://github.com/zigordev/toolkit/blob/main/packages/events/README.md), and the events themselves come from [`@zigordev/notifications-events`](https://github.com/zigordev/notifications/blob/main/packages/notifications-events/README.md), which the notifications repo publishes.

```mermaid
flowchart LR
  signUp["A sign-up"] --> outbox["events_outbox in the API's database"]
  outbox --> relay["The relay, every second"]
  relay --> requests["notifications.requests.kini-api"]
  requests --> service["The notifications service: Mailpit or SES"]
  service --> outcomes["notifications.outcomes.kini-api"]
  outcomes --> consumer["The API's consumer logs email.sent or email.failed"]
```

1. Sign-in calls the API's sender, which saves the email as an `email.requested` event in the table `events_outbox`, in the API's own database. The request holds the address, the subject and both bodies, and the labels `template` and `locale`.
2. The relay of `@zigordev/events` sends the saved events to the topic `notifications.requests.kini-api` within a second. While Kafka is down they wait in the table, and sign-up keeps working.
3. The notifications service delivers the email, from `no-reply@zigordev.com`, the first sender of `kini-api` in its `producers.json`. On this Mac the email lands in Mailpit.
4. The service answers on `notifications.outcomes.kini-api`, and the API's consumer, in the group `kini-api.notification-outcomes`, logs the answer. The same consumer reads the outcomes of pushes, as [the phones for push](#the-phones-for-push) says.

The request's id comes from the key that sign-in gives each email: it is the SHA-256 of the app's name and the key, written as a UUID of version 8. The notifications service accepts an id once, so a retry never sends twice, and the notice that someone tried to sign up with an address goes out at most once in each ten-minute window, as `@zigordev/auth` promises.

| Log event         | Level | Fields                                        | Written when                                           |
| ----------------- | ----- | --------------------------------------------- | ------------------------------------------------------ |
| `email.requested` | info  | `requestId`, `template`                       | The request is saved in the outbox                     |
| `email.sent`      | info  | `requestId`, `attempts`                       | The notifications service says the mail server took it |
| `email.failed`    | warn  | `requestId`, `attempts`, `reason`, `smtpCode` | The notifications service says it will never send it   |

No line carries an address, a subject or a link. `@zigordev/events` adds the numbers of the outbox, the consumer's lag and the dead letters, and `/health` names two parts. `kafka` turns the answer to `degraded`, not `error`, while Kafka is down. `topics` turns it to `error` while Kafka says that a topic the API reads does not exist, a mistake in the setup that a deploy must not ship.

Kafka is optional. The three `KAFKA_` settings come all together or not at all, and sign-in needs them. Without them the API starts no relay and no consumer.

### What the broker and the service need first

| What                                                                                                                             | Where                                                                                                                                                                                                 |
| -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The two topics of `kini-api` with their dead-letter topics, and the rule that lets the notifications service set a request aside | `platform`, in `KAFKA_SETUP`, so on every broker, production's included: the service reads the request topic of every app in its `producers.json`, and one missing topic stops it reading any of them |
| The Kafka user `kini-api`, and the rules that let it write its requests and read its outcomes                                    | `platform`, in `KAFKA_SETUP`. On the laptop the password is `local-only-kini-api`                                                                                                                     |
| The entry of `kini-api` in `apps/notifications-api/producers.json`                                                               | `notifications`. It comes after the topics, which `platform` makes first                                                                                                                              |

In production the password lives once, at `/kini/KAFKA_PASSWORD` in Parameter Store: the API reads it as `KAFKA_PASSWORD`, a name in its `.env.production.example` without the app's name in front, and the shared services read the same parameter to make the Kafka user, as `platform`'s record 0028 says.

### Try it on this Mac

Start the shared services and the product, from this folder:

```bash
pnpm local:up
```

The shared services start the notifications service too, from its published image, after Kafka's topics and users are made. Nothing else has to run.

Sign up at `http://kini.localhost/sign-up`, or at `http://localhost:3001/sign-up` with the dev servers of [hot reload](#while-you-edit-one-app-hot-reload). The email arrives in Mailpit at `http://mail.localhost` within a few seconds, from `no-reply@zigordev.com`, with the product's logo and colours, and its button confirms the address, signs the person in and opens the page they came for. The API's `email.requested` and `email.sent`, and the service's `email.accepted` and `email.sent`, carry the same trace.

`pnpm dev api` reaches the broker at `localhost:9094`, the port that the shared services publish for apps outside a container, with the settings in `apps/kini-api/.env.development`.

### How the tests check it

`src/features/account/sign-in.db.test.ts` runs every sign-in path against a real PostgreSQL and a real Kafka, which the API tests' global setup starts. It also registers and removes a person's phones, and checks that the phones go with their account. The file makes topics of its own with `createTopics` from `@zigordev/events/testing`, and runs a stand-in for the notifications service on them: it reads each request, keeps it, and answers `email.sent`, or `email.failed` for an address at `refused.example.com`. The tests follow the links in the requests' plain text, and check the logs of both answers, the one notice in ten minutes, the second link to somebody who signs in before confirming, and that no log line carries an address or a link.

## The texts in English and Spanish

Every text of the web app exists in English and in Spanish, in `apps/kini-web/messages/en.json` and `messages/es.json`, under the same names. [Web apps](https://github.com/zigordev/toolkit/blob/main/docs/handbook/web-apps.md) explains the whole of it: how a page reads its texts, how a request picks its language, and the check.

- **The language:** the address says it, as [record 0089](https://github.com/zigordev/toolkit/blob/main/docs/adr/0089-every-web-app-puts-its-language-in-the-address.md) decides. So a page has one address for each: Spanish at `/account`, English at `/en/account`. The first of the `locales` in `src/i18n/locales.ts` is the one without a prefix, as [record 0115](https://github.com/zigordev/toolkit/blob/main/docs/adr/0115-a-product-chooses-its-first-language.md) says. The language selector in the top bar of every page links to the same page in each language. Nothing follows the browser's language, and no cookie keeps it.
- **The texts in a page:** `getTranslations('signIn')` in a server component, `useTranslations('signIn')` in a component that runs in the browser. The names are typed from `en.json`, so `pnpm check` fails on a page that asks for a name with no text.
- **The sign-in pages' problems:** the functions in `src/lib/sign-in.ts` answer with a code, such as `wrong-credentials`, and the page puts it into words in the person's language. Better Auth's own messages are in English, so they never reach the page.
- **The time:** a page writes every day and hour in the time of Spain, `timeZone` in `src/i18n/locales.ts`, whatever the device says, because the rounds open and close by it.
- **The check:** `pnpm exec zigordev check texts` runs `inlang check` on `apps/kini-web/project.inlang`, and fails on a text missing or empty in one language, short of a variable, or used by no code. It warns at a line where inlang cannot tell which texts the code uses. So a page writes the name in the call, as in `t('title')`, and hands its translator to no other function.

The emails of sign-in pick their language from the browser's `Accept-Language`, not from the address: the API, which builds them, does not see the page's address.

## The mobile app

`apps/kini-mobile` is an Expo app for iOS and Android: Expo SDK 58, React Native 0.88 and Expo Router, as [record 0045](https://github.com/zigordev/toolkit/blob/main/docs/adr/0045-mobile-apps-are-built-with-expo-beside-the-web-app.md) says. It is one more client of the API, and it shares the web app's pieces instead of copying them: the typed client of `packages/kini-api-client`, with TanStack Query, and the texts of `apps/kini-web/messages`, through use-intl, in the phone's language. Their names are typed in `src/messages.ts` too, so `pnpm check` fails on a screen that asks for a name with no text. The code writes each name whole, as in `t('push.title')`, because the `texts` rule looks for it in that form before it calls a text unused. It follows the phone's light or dark setting.

Today it has a start screen, its own sign-up, sign-in and way to a new password, with Google too, and the account, all drawn with the design system's native components. It has screen tests with Maestro, and a phone registers for push. The screens of the teams and the rounds come later, in a step of their own.

- **The start screen.** `app/index.tsx` greets a person who is not signed in: the product's logo and name over a picture of the app, what the app does in one title and one sentence, and two buttons, to create an account and to sign in. The owner chose this look, as [record 0112](https://github.com/zigordev/toolkit/blob/main/docs/adr/0112-a-phone-app-starts-with-a-picture-and-signs-people-up-itself.md) says. It is the web app's [front page](#the-front-page), made for a phone. The words come from the same texts, `front`, and `src/picture.native.tsx` draws the same made-up round with the app's own components. The screen asks the API nothing, so it opens without a network. A person who is signed in never sees it, because the app opens on their account.
- **The components.** The screens draw with [`@zigordev/ui-native`](https://github.com/zigordev/toolkit/blob/main/packages/ui-native/README.md), on the design tokens, and are laid out as the web app's pages. The start screen is one `StartFrame`, and each sign-in screen a `SignInFrame`, in `src/sign-in-screen.native.tsx`. The header of Expo Router's `Stack` shows the logo and the name over the sign-in screens, through `AppBrand` in `src/brand.native.tsx`. Over the account, the app's main screen until the teams come, stands a `TopBar` with the same logo and name. The account opens with a `PageHeader`, its title as a heading. A screen that comes behind it will do the same, under the `Stack`'s header, which then draws only the back button, because `headerTitle` in `app/_layout.tsx` is an empty view. Each screen still gives the `Stack` its `title`: TalkBack says it when the screen opens, the iPhone's navigation bar keeps it as its accessibility name, and the back button is named after the screen behind it. An empty text there would take those names away, and `() => null` would take away Android's back arrow and leave the title drawn on the iPhone. The account's parts are `PageSection`s, Notifications and Leave. The fields, the checkbox and the alert come from the same package. `app/_layout.tsx` wraps every screen in its `ThemeProvider`, which follows the phone's light or dark setting, and a screen's own styles read the same tokens through `useTokens()`.
- **The navigation bar.** Android draws every app under its navigation bar, as Android 15 requires. A tap there reaches the bar, and on a phone with three buttons it can press Home. So `Screen` in `src/screen.native.tsx` ends with the height of that bar as extra space, through `spaceBelow` in `src/insets.ts`, and its last button stays above it. iOS adds its own safe area, through `contentInsetAdjustmentBehavior`. A new screen draws inside `Screen`, or does the same. Maestro counts the strip under the bar as part of the screen, so a flow that has to scroll to a button near the end does it with `centerElement: true` before it taps it. A button that ends a list can never reach the middle. Maestro then swipes five more times and takes it where it is. On GitHub's iOS simulator that takes longer than the step's default of 20 seconds, so such a step sets `timeout: 60000`.
- **Permissions in the flows.** Every `launchApp` in `maestro/flows` names the permissions the app needs, `notifications: allow`, so Android never asks for them. Without a list, Maestro takes all of them, and on Android it first copies the whole app off the phone, to read which ones the app declares. On some of GitHub's runners that copy drops adb's link to the emulator, and the flow fails with `device offline`. On iOS, Maestro has no setting for notifications, so the list changes nothing there. `src/flows.test.ts` holds every flow to this, so a new flow names the permissions of its launches too.
- **Sign-in.** A person signs in with an email and a password in `app/sign-in.tsx`, or with Google, and `app/two-factor.tsx` asks for the authenticator's code or a backup code when the account has two-factor on. Google stands under the fields, not over them as on the web, so that "Sign in" stays in view over the keyboard. After that the app opens the account, its main screen for now, and over it the screen that asked for sign-in, when one did. So the back button leads to the main screen, never to a sign-in screen. `screensAfterSignIn` in `src/routes.ts` decides that, with the web app's `localPath`, and `mainScreen` beside it names the account. The round takes its place once the app has that screen. Unlike the web app, this app sends no `callbackURL` when a person signs in, because Better Auth's client would open that page in a browser. The account screen says who is signed in under its title, and the button in its Leave section signs out and goes back to the start screen. The fields are checked with the web app's own rules, from `apps/kini-web/src/lib/forms.ts`, and a failure is named by the web app's `problemOf`, so both apps say the same thing. Passkeys, turning on two-factor and deleting the account are on the web only, for now.
- **A new account, and a forgotten password.** `app/sign-up.tsx` creates an account, and `app/forgot-password.tsx` asks for a link to a new password. Both answer the same whether or not the address has an account, and say that an email is on its way. Its link opens the web app, in the language of the phone, as `webPath` in `src/locale.ts` decides. There the person confirms the address or chooses the new password, and then signs in in the app. Such a link opens an app itself only when the product's own domain confirms that app, and that comes with the stores. What only the phone says, such as "Then come back here and sign in", stands in a group of texts of its own, `phone`, which a product made without this app leaves out.
- **Google.** The app opens Google in the phone's own browser, in a sheet over the app, with `expo-web-browser`, as [record 0110](https://github.com/zigordev/toolkit/blob/main/docs/adr/0110-a-phone-app-signs-in-with-google-through-the-phones-browser.md) says. The API starts the sign-in, and gives the app a secret. The browser comes back to `kini://sign-in` with a code that works once, and the app gets its session for the two together, as `src/google.ts` does. The browser is not signed in by it. Somebody who closes the sheet is back where they were, with no message. When the phone closed the app in the meantime, the secret is gone, so `app/+native-intent.ts` opens the sign-in screen, and the person tries again. An iPhone first asks whether the app may use that address. The question is Apple's, and no app can leave it out. The app uses the web's client at Google and its return address, so a product sets nothing up for it. On this Mac it works with the dev servers of [Google on this Mac](#google-on-this-mac). An Android emulator needs `adb reverse tcp:3001 tcp:3001` for it as well, because Google sends the browser back to the web app's address. Maestro does not press the button, because the pipeline's API has no client at Google. The tests of `@zigordev/auth` run the way through it against a stand-in for Google.
- **A new password on an iPhone.** iOS offers to make up a strong password only in an app that the product's domain confirms, as [Apple says](https://developer.apple.com/documentation/security/about-the-password-autofill-workflow). In an app without one, the field for a new password lost what a person typed into it, on the iOS 26 simulator: a yellow cover lay over it. So `newPasswordType` in `src/auth.ts` asks iOS for that field only when `ios.associatedDomains` in `app.json` lists a domain with `webcredentials:`, and for a plain password field until then.
- **The session.** The client is Better Auth's own, with its Expo plugin, in `src/auth-client.native.ts`, as [record 0065](https://github.com/zigordev/toolkit/blob/main/docs/adr/0065-the-mobile-app-signs-in-with-better-auths-expo-client.md) says. It keeps the session cookie in `expo-secure-store`, the Keychain on iOS and storage encrypted by the Keystore on Android, so a person stays signed in when the app restarts. The scheme in `app.json` names the product, and is also the prefix of the API's cookies and of the stored keys, as `authNamesOf` in `src/auth.ts` decides. The API trusts that scheme through `appSchemes` in `apps/kini-api/src/app.ts`, so the app's signed-in requests pass sign-in's cross-site check. Sign-out forgets the session on the phone first, so it works without the API. It also forgets "Trust this device", because Better Auth's Expo client clears every cookie it keeps, so the next sign-in asks for the code again. The web app keeps that trust after a sign-out. On the phone, the trust still spares the code when a session ends by itself.
- **The first moment.** While the app starts, the phone shows the logo. Better Auth's client also keeps a copy of who is signed in, so the app knows it at once, without the API. `src/opening.native.ts` takes the logo away once the right screen stands behind it, the account or the start screen, as `isOpening` in `src/routes.ts` decides. Without that, a person who is signed in would see an empty page first. On the Android emulator, the first screen can show for a few hundredths of a second before the logo fades out over it. That comes from the way Android hands the logo over to an app, and waiting longer does not change it.
- **The network.** When an open app loses its network and gets it back, it asks the API for the session again, as it does when it starts and when the person comes back to it. A session that ended meanwhile then sends the person to sign-in. Better Auth's client does this by itself, and hears about the network through `expo-network`. No file of ours imports that library, but without it every start of the app logs an error, as [record 0100](https://github.com/zigordev/toolkit/blob/main/docs/adr/0100-the-mobile-app-carries-expo-network-for-better-auths-client.md) says. `src/auth-client.test.ts` fails when the app leaves out a library that the client loads at a start. One thing waits for the person: an Android app that was opened with no network does not notice when one arrives, so it asks for the session only when the person comes back to it.
- **The session in each request.** `withSession` in `src/session.ts` sends the cookie that the sign-in client keeps with every request to the API, and keeps the phone's own cookie store out of it. Sign-out forgets everything the app has read from the API, as `forgetPerson` in `src/query-client.ts` does, so the next person never sees it. No screen reads from the API yet. The first one that does brings back from the template what a screen does when the API answers 401 or cannot be reached.
- **The languages.** The app speaks the web app's languages, which `src/locale.ts` takes from the web app's list, and it follows the phone. An Android phone in any other language gets the first of them. An iPhone gets English there, because iOS itself hands the app English when none of its languages fits. An iPhone shows an app in the phone's language only when the app says that it speaks it, so `CFBundleLocalizations`, under `ios.infoPlist` in `app.json`, lists them too. Without that list, an iPhone in Spanish opened the app in English. `src/locale.test.ts` fails while `app.json` differs from the web app's list.
- **Run it on this Mac.** Start the API first, with `pnpm dev api` beside the containers, as [hot reload](#while-you-edit-one-app-hot-reload) shows, because the app asks `http://localhost:3000`. The API in containers answers only at `http://kini.localhost`. Then `pnpm --dir apps/kini-mobile run ios` builds the app and starts it on the iOS simulator, and `run android` on the Android emulator. `pnpm dev mobile` starts only Expo's development server, for an app that is already installed.
- **The API's address.** The app asks `EXPO_PUBLIC_API_URL`, which Expo writes into the build, and `http://localhost:3000` without it. On the Android emulator, run `adb reverse tcp:3000 tcp:3000` first, so that `localhost` reaches this Mac. That rule lasts only as long as adb's link to the emulator, so the pipeline builds the Android app with `EXPO_PUBLIC_API_URL=http://10.0.2.2:3000` instead, the address that the emulator keeps for the machine it runs on. An Android release build refuses plain `http://`, as Android does unless an app allows it, so only the debug build from `run android` reaches the API on this Mac, or a release build made with `EXPO_ALLOW_LOCAL_HTTP=1`, which `plugins/allow-local-http.cjs` allows for that build only. Never set it for a build that ships. A production API answers on `https://`.
- **A request gives up after 10 seconds.** `withTimeout` in `src/timeout.ts` wraps the fetch of the API's client and of the sign-in client. A request with no answer after 10 seconds fails with `RequestTimeoutError`, and the screen shows its failure state. It races a timer against the request, because Expo's fetch, which replaces React Native's, can stay stuck on Android after it is told to stop. The app's `QueryClient`, from `createQueryClient` in `src/query-client.ts`, asks again up to three times after a failure, but never after a timeout or after an answer that the API refused, from 400 to 499, as `shouldRetry` decides: the person has waited already, or the answer would not change.
- **A build that needs no server.** `pnpm exec expo run:ios --configuration Release`, from the app's folder, carries its own JavaScript.
- **CocoaPods** needs a UTF-8 locale, which a terminal has. In a shell without one, set `LANG=en_US.UTF-8`.
- **Push.** "Turn on notifications" on the account screen creates the Android notification channel, asks the person, reads the phone's push token with `expo-notifications`, and registers it with `POST /api/v1/devices`, as `turnOnPush` in `src/push.ts` does. Sign-out first asks the API to forget the phone, with the id the app kept in the secure store. A notification shows while the app is open too. Maestro does not press the button, because the pipeline's builds have no Firebase project.
- **Firebase for Android.** An Android build has push only when `GOOGLE_SERVICES_FILE` names the Firebase project's `google-services.json`, which stays out of git because it holds a Google API key. On this Mac that is the shared test project's file: `GOOGLE_SERVICES_FILE=~/.config/zigordev/firebase/zigordev-test.google-services.json pnpm --dir apps/kini-mobile run android`. Without it the app says that this build cannot receive notifications. A push reaches an emulator only when its system image has Google Play services.
- **The native projects.** `ios/` and `android/` are written by `expo prebuild` at each build, and never committed.
- **React's version.** React Native runs only the React that Expo names for its SDK, so the app takes React from a catalog of its own, `mobile`, as [record 0059](https://github.com/zigordev/toolkit/blob/main/docs/adr/0059-the-mobile-app-keeps-the-react-version-of-its-expo-sdk.md) says.
- **Tests.** Vitest tests the logic in `src/`, held to the same floor of 90%. The screens in `app/` hold no logic of their own, and one Maestro journey proves that they are wired together, as the next point says.
- **Screen tests.** Maestro, pinned in the app's own `mise.toml`, runs every flow in `maestro/flows`. The smoke journey signs in, reads on the account who is signed in, restarts the app and finds the session kept, then signs out. It proves the wiring that every screen needs: sign-in through the API, the session in the phone's secure store, the database and the navigation. It does not test each screen. Kini's own features add their flows beside it. The first of them also proves a call to `/api/v1` with the session, which this journey does not make. A flow can reuse the steps in `maestro/flows/steps`, as [record 0074](https://github.com/zigordev/toolkit/blob/main/docs/adr/0074-the-template-tests-its-phone-screens-with-one-smoke-journey.md) says. A flow never counts on a fast phone, because GitHub's Mac can stand still for 15 seconds: after a tap that changes the screen, it waits for something that only the new screen shows. The sign-in step waits up to 60 seconds until its form has gone, and then up to 30 for iOS to offer to save the password, because an offer that comes later covers the app. A simulator that makes no offer costs those 30 seconds. A question of iOS's own, such as "Save Password?", is answered through `steps/answer-ios.yaml`, which a flow runs with the question as `QUESTION` and the answer as `ANSWER`. iOS ignores a press in the first moment after its question shows, and Maestro reports that press as done. So the step waits up to 60 seconds until the question has gone, and presses again only when it is still there, three times at most. `src/flows.test.ts` fails on a flow that answers such a question with a single press. `pnpm --dir apps/kini-mobile run test:screens` runs `maestro/run.ts`, which first makes one account on a `screens.example` address through the API, confirms it in the database, and deletes the account of the run before. It refuses an API or a database that is not on this Mac. Before it, run `mise install` once in the app's folder, start the database and the API, and install a release build, made with `EXPO_ALLOW_LOCAL_HTTP=1` for Android. With `-- --with-api`, the runner migrates the API's database and starts the API itself, and stops it at the end, so only the database has to run. Give the migration the database's administrator then: `DATABASE_ADMIN_URL=postgresql://postgres:local-only@127.0.0.1:5437/postgres`. Pass `-- --platform ios` or `-- --device <id>` to choose a phone. Maestro's usage data stays off. When the run fails, the runner reads Maestro's record of each flow. When no flow failed on one of Maestro's checks, but a flow stopped during a step, or failed on an error with no screenshot, the phone or Maestro's driver on it stopped answering. Then the runner names those flows, waits 10 seconds, makes the account anew and runs every flow once more, once, as [record 0096](https://github.com/zigordev/toolkit/blob/main/docs/adr/0096-the-screen-tests-run-once-more-when-the-phone-stops-answering.md) says. The pipeline runs the same on every pull request that changes the app, with `--with-api`, as [The pipeline](https://github.com/zigordev/toolkit/blob/main/docs/handbook/the-pipeline.md) says.

## The logo

The product shows a logo made from one shape, `logo/mark.svg`, as [Logos](https://github.com/zigordev/toolkit/blob/main/docs/handbook/logos.md) says.

Run the command from this folder after a change to the shape or to the product's colours in `@zigordev/tokens`, and commit what it writes:

```bash
pnpm exec zigordev logo
```

It makes every file of the logo again, for each app, and records them in `logo/made.json`.

- **The web app.** Next.js finds the tab icons, the home-screen icon and the shared-link picture in `src/app`, and names them in the head of every page. The top bar and the foot of the front page show the tab icon before the product's name, and the pages around sign-in show it above their title. A shared link's picture needs a full address, so the web app reads its own address from `APP_URL`, and does not start without it. The proxy leaves every logo file out, so none of them carries a content security policy. The image copies `public/`, which holds `logo/email.png`.
- **The emails.** Each asks the web app for `/logo/email.png` when somebody opens it, and shows it above the message, beside the product's name. A mail app that blocks pictures shows the name alone.
- **The mobile app.** `app.config.cjs` reads `assets/logo/colours.json` and hands the files and the tile colour to Expo: the app's icon, Android's adaptive and themed layers on the tile colour, the notification icon and its colour, and the splash of `expo-splash-screen`, the shape on the tile colour. `expo prebuild` writes them into the native projects at each build. `src/app-config.test.ts` checks that every file it names exists.

## The front page

Somebody who is not signed in sees the front page at `/`: a sentence that says what the product does, two buttons, a picture of the app, three points, a line that says Kini takes no bets, and a small foot. Somebody who is signed in goes on to the team they used last, or to "Your teams" while they have none. For a visitor the page asks the API nothing, so it shows while the API is down too.

What Kini says there stands in one folder, `apps/kini-web/src/app/[locale]/(site)`, and in one group of texts, `front`, in each language:

| What                                                         | Where                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The label, the title and the description                     | `front.label`, `front.title` and `front.description`. Search engines and shared links show the description too                                                                                                                                                                                                                                                                                               |
| The two buttons                                              | `front.start` and `front.signIn`. The first leads to the sign-up, and from there to the page that makes a team. The phone's start screen says `front.signUp` in its place                                                                                                                                                                                                                                    |
| The three points, each an icon, a few words and one sentence | `page.tsx`, with the texts from `front.matchesTitle` to `front.seasonText`                                                                                                                                                                                                                                                                                                                                   |
| The picture of the app                                       | `picture.tsx` draws a round of a team, the page that people will come for, with the design system's parts, small. Its words are the texts that start with `front.picture`. Its made-up team, people and matches stand in `apps/kini-web/src/lib/sample-round.ts`, which the phone app's picture reads too. So it wears Kini's colours, follows light and dark, speaks each language, and needs no image file |
| The line under the points                                    | `front.noBets`, drawn in `page.tsx`                                                                                                                                                                                                                                                                                                                                                                          |
| The page that opens for somebody who is signed in            | `ownPages()`, in `page.tsx`                                                                                                                                                                                                                                                                                                                                                                                  |
| Who made it                                                  | `layout.tsx`, with the text `app.madeBy`                                                                                                                                                                                                                                                                                                                                                                     |

[Record 0106](https://github.com/zigordev/toolkit/blob/main/docs/adr/0106-a-product-meets-a-visitor-with-a-front-page-and-one-sign-in-card.md) says why the page looks like this, and how the owner chose it.

## The pages and their security

Every page wears the design system, `@zigordev/ui`, and follows the person's light or dark setting. The language layout, `src/app/[locale]/layout.tsx`, sets the language, the colours and the monitoring. Under it, each kind of page has a shell of its own, in a folder whose name in round brackets shows in no address:

| Folder      | Its pages                                                                       | Its shell                                                                                                                                                                                                                            |
| ----------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `(site)`    | The front page                                                                  | A quiet top bar with the logo, the language selector and "Sign in", and the foot                                                                                                                                                     |
| `(sign-in)` | `/sign-in`, `/sign-up`, `/two-factor`, `/forgot-password` and `/reset-password` | A bar with the language selector alone, and one card in the middle, under the logo, which leads to the front page                                                                                                                    |
| `(app)`     | "Your teams", the pages of a team, the account and the 404 page                 | The top bar with the logo, the team switcher, the language selector and the account menu. For a visitor, "Sign in" stands in place of the account menu. For somebody in a team, the four main places: Round, Team, Stats and Account |

The switcher moves a person between their teams and leads to the page that makes one. The four places stand in a bar at the bottom of a phone, and in a rail beside the content from 600 pixels wide, as [record 0060](https://github.com/zigordev/toolkit/blob/main/docs/adr/0060-every-app-navigates-from-one-list-of-places.md) says. On a narrow phone the top bar shows the logo without the name, so that it stays on one line. With the text of the browser so large that one line has no room, the bar takes two.

Each shell starts with a skip link and holds one `<main>`. The top bar has no search, as [record 0079](https://github.com/zigordev/toolkit/blob/main/docs/adr/0079-the-template-has-no-command-palette.md) says. The language selector opens the app's languages, each named in its own language, signed in or not. Once signed in, the account menu beside it holds light or dark, the account page and sign out. The forms use React Hook Form with the Zod schemas of `apps/kini-web/src/lib/forms.ts`, so a field that fails says why under it, in the person's language. [Web apps](https://github.com/zigordev/toolkit/blob/main/docs/handbook/web-apps.md) explains each part.

Every page has a title of its own, such as "Your account — Kini", so a person tells two tabs apart, and a screen reader says which page has opened. A page takes it from its heading through `generateMetadata` and `apps/kini-web/src/app/[locale]/page-metadata.ts`. The 404 page and the pages for a failure draw theirs with `PageTitle`, from `page-title.tsx` beside it. So do the pages of a team, as in "Team · Peña El Rondo — Kini", because the name comes from the API, and Next.js runs `generateMetadata` for every link that it loads ahead. [The page's title](https://github.com/zigordev/toolkit/blob/main/docs/handbook/web-apps.md#the-pages-title) says more.

A form keeps a press that comes before the scripts of its page, as [record 0107](https://github.com/zigordev/toolkit/blob/main/docs/adr/0107-a-form-keeps-a-press-that-comes-before-its-scripts.md) says. Until they arrive, the browser would send the form by itself and write every field into the page's address, a password too. So each form hands its `action` to `useEarlyPress`, in `apps/kini-web/src/lib/early-press.client.ts`: React holds the press, and the form sends itself one time when the scripts run, with what its fields held at the last press. A form that only shows once the scripts run carries `method="post"`. `apps/kini-web/src/app/forms.test.ts` fails on a form that does none of these, and the page check presses each form early.

`apps/kini-web/src/proxy.ts` gives every page a content security policy with a fresh nonce: only scripts and styles that carry it run, from the page's own address, and nothing may show the page in a frame. So every page is rendered per request. The app has its own 404 page and its own page for a failure, in both languages, because those of Next.js set inline styles. "Try again" on it asks the server for the page once more. When the network drops in the middle of such a refresh, the page stays as it is, and the refresh goes out again once the app can be reached, as [record 0114](https://github.com/zigordev/toolkit/blob/main/docs/adr/0114-a-refresh-that-gets-lost-waits-for-the-network.md) says. `apps/kini-web/src/instrumentation-client.ts` turns that on.

`pnpm test:browser`, from the root, runs the web app's browser tests and then its page check, in Chromium. The browser tests render each form and the account's buttons, click and type as a person would, and cover every module named `*.client.tsx`, which `pnpm check` leaves out of its coverage, against the same floor of 90%. The page check starts the web app from its build with a stand-in for the API, and opens every page: in English and Spanish, in light and in dark, as a visitor, as somebody with no team yet and as somebody in two. Each page has to carry a title of its own, and no two the same one. It also signs in, from good and odd `next` addresses, and checks which page opens, makes a team, moves between two, and looks for [live updates](#live-updates) on open pages. Every page has to fit a phone 320 pixels wide in both languages, and a page that failed has to load on a new try. It fails on any finding of axe, on anything the policy blocks and on any error in the browser. The pipeline's Browser job runs both on every pull request. Run `pnpm build` first.

`pnpm test:journeys` runs the journeys in `apps/kini-web/journeys/`, in Chromium, against the product's own containers behind the ingress at `http://kini.localhost`, so start them first with `pnpm local:up`. Each makes its accounts on `journeys.example` addresses through the API, confirms them in the database, and deletes them at the end, with their teams. Sign-in takes three tries in ten seconds from one address, so a journey that is refused waits as long as the answer says, and tries again.

| Journey           | What it proves                                                                                                                                                                                                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `sign-in.test.ts` | Signs in, opens the account from the account menu, reads who is signed in, signs out, and checks that the account page asks to sign in again. It proves the wiring that every product keeps: the ingress, the session cookie, the web app's calls to the API, and the database |
| `team.test.ts`    | Signs in, makes a team, sees it show in a second window without a reload, opens its four places, and comes back to it from the front page. Then a second person opens its address, signs in and gets the 404 page                                                              |

They do not test each page, which the page check does. A sign-in loads the next page anew, and a menu or a button outside a form does nothing until that page's scripts have arrived, so a journey first waits for that page. On the way they measure LCP, INP and CLS on the pages they load, print them, and fail above the thresholds that web.dev calls good: 2.5 seconds, 200 milliseconds and 0.1. Kini's next features add their journeys beside them, as [record 0076](https://github.com/zigordev/toolkit/blob/main/docs/adr/0076-the-template-tests-its-web-app-with-one-journey-and-a-speed-check.md) says. The pipeline's Journeys job runs them on every pull request. Chromium has to be installed once: `pnpm exec playwright install chromium`.

Browser monitoring starts on every page once `RUM_URL` names a path on the product's own address. The compose files set it to `/rum`, which platform's shared services route to Alloy's Faro receiver on every address, the laptop's from `@zigordev/stack` 1.11.0 on. [`@zigordev/rum`](https://github.com/zigordev/toolkit/blob/main/packages/rum/README.md) runs Grafana Faro and keeps every query, user and console line in the browser. The app tracks no interaction yet. The first one joins the list in `apps/kini-web/src/lib/interactions.ts`, in the pull request that records it.

A test of the web app never writes out a text: it reads it from the messages with `textsIn` from `apps/kini-web/test/texts.ts`, so a translator who changes a text in Fink breaks no test.

## The feature flags

The API keeps its flags in `apps/kini-api/flags.json`, and reads them in the app through [`@zigordev/flags`](https://github.com/zigordev/toolkit/blob/main/packages/flags/README.md). Its image carries the file, so a flag changes through a pull request and takes effect with the deploy. No flag server runs.

There is no flag yet. The first one comes with the first part of Kini that ships switched off.

Every flag carries a removal date in `metadata.removeBy`. The `flags` rule of `zigordev check` fails `pnpm check` on a flag without that date, and on one past it.

A test sets a flag by pointing `FLAGS_FILE` at a file of its own.

## How each app starts

Both start the same way: Node.js loads `@zigordev/otel/register` with `--import`, before any code of the app. Telemetry is then in place when the web server is created, so each request gets a span and a duration, in the web app too. The last line of each `Dockerfile` is that same command.

An app that misses a setting stops at once: it writes which settings are wrong to its error output, and ends with code 1 before it takes a request. The API gets this from Node.js, which ends a process on an error that nobody caught. Next.js catches what its start hook throws and carries on, so the web app ends the process itself. Its start hook is `src/instrumentation.ts`, and the part of it that only Node.js can run is `src/lib/start.ts`.

The API's start lives in `src/start.ts` too. `start()` reads the settings, builds the app, listens and writes `service.started`. The server it returns has a `stop()`, which writes `service.stopping`, closes the app, sends the last telemetry and gives the exit code. `stopOnSignals()` calls it on a SIGTERM or a SIGINT. `src/main.ts` is the two lines that join them.

That keeps every line that does something inside the tests' reach. A test that starts `src/main.ts` as a process of its own proves the real start and stop, but coverage cannot see inside that process. The coverage of the apps alone, without these processes, meets the floor of 90%.

## How it runs in containers

`compose.yaml` describes each service once, the way it runs everywhere. The other two files hold only what differs.

| What                 | In `compose.yaml`                                                                                                                                    | Why                                                                                                                                                                  |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The image            | `ghcr.io/zigordev/<app>:${VERSION:-local}`                                                                                                           | One image per app, tagged with the version that runs                                                                                                                 |
| The version          | `VERSION` also becomes `OTEL_SERVICE_VERSION`                                                                                                        | The telemetry names the same version as the image. A laptop build is `local`                                                                                         |
| The user             | `user: "1000:1000"`, the user `node` of the image                                                                                                    | Nothing runs as root                                                                                                                                                 |
| The file system      | `read_only: true`. Each app gets `/tmp` in memory, of 1 MiB, for the drain below, and the web app one more folder of 64 MiB for the cache of Next.js | A process that is broken into can change no file                                                                                                                     |
| The privileges       | `cap_drop: [ALL]` and `no-new-privileges`                                                                                                            | The process holds no special right and can gain none                                                                                                                 |
| The first process    | `init: true`                                                                                                                                         | Signals reach the app, and no dead child process stays behind                                                                                                        |
| The stop             | `stop_grace_period: 30s`                                                                                                                             | The app gets 30 seconds to finish its requests after a SIGTERM                                                                                                       |
| The limits           | 256 MiB and one CPU for the API, 384 MiB and one CPU for the web app                                                                                 | One app can never take the host down                                                                                                                                 |
| The health check     | It fails while `/tmp/drain` exists, and otherwise `wget` asks `http://127.0.0.1:3000/health`, every 2 seconds until it first passes, then every 10   | Compose and the deploy know when the app can take requests, and the ingress stops sending it requests while it drains                                                |
| The drain            | The label `docker-rollout.pre-stop-hook: "touch /tmp/drain && sleep 35"`                                                                             | On a deploy, docker-rollout writes `/tmp/drain` in the old container. Its health check fails within 30 seconds, the ingress takes it out, and only then does it stop |
| The restart          | `restart: unless-stopped`, for both apps and the database. The migrate job keeps `restart: "no"`                                                     | The host restarts itself at night for its updates, and everything comes back                                                                                         |
| Images of others     | The database's image is pinned by its digest: `postgres:18.7-alpine3.24@sha256:…`. The API's tests read it from `compose.yaml`                       | The host runs exactly the image that was checked, and the tests run the same one. Renovate proposes a new digest                                                     |
| The route            | Two labels: `traefik.enable`, and the port the app listens on                                                                                        | The ingress finds the app by its labels. No port is published                                                                                                        |
| The network          | `zigordev`, which the shared services create                                                                                                         | The ingress and the telemetry agent are reached by name on it                                                                                                        |
| The telemetry target | `OTEL_EXPORTER_OTLP_ENDPOINT: http://alloy:4318`                                                                                                     | Every app sends to the agent, and never to Grafana itself                                                                                                            |

`compose.local.yaml` adds how each image is built, the environment name `local`, and the address: the web app answers at `kini.localhost`, and the API at the same address under `/api`. `compose.production.yaml` adds the environment name `production` and the address `kini.zigordev.com`. The web app's own address, `APP_URL`, is in `compose.yaml` as `https://kini.zigordev.com`, because the web app does not start without it and the contract starts the product from `compose.yaml` alone. `compose.local.yaml` replaces it with `http://kini.localhost`. The API's own health route is not reachable from outside: `/health` at the product's address is the web app's.

The limits come from a measurement. On 2026-11-23, after 800 requests through the ingress, the API held 65 MiB and the web app 110 MiB. With the 256 MiB of PostgreSQL they add up to 896 MiB, the product's share of the host's memory. Platform's `infra/products.json` holds that number as the product's `memory`, so a new limit changes it there too, as [platform's record 0044](https://github.com/zigordev/platform/blob/main/docs/adr/0044-the-memory-limits-of-everything-on-the-host-fit-its-memory.md) says.

The start time of the health check comes from a slow start. On 2026-12-07, on a host that had just booted, a product's API took 64 seconds to answer, past the 50 seconds or so it had then. So each app gets 120 seconds, as [record 0071](https://github.com/zigordev/toolkit/blob/main/docs/adr/0071-apps-get-120-seconds-to-start-before-their-health-check-counts.md) says. A failed check does not count until the app has passed one or the 120 seconds are over. An app that starts well is healthy at once, and one that never answers is unhealthy after about 140 seconds.

### How the images are built

Both images are built from the root of the repo, because the apps use its lockfile, its settings and its packages. `compose.local.yaml` names that root as the build context. Each `Dockerfile` has its own ignore file beside it, `Dockerfile.dockerignore`, which keeps `.git`, the docs, the tests and every `node_modules` out of the build.

Each `Dockerfile` has two stages on the same Node.js image.

1. **The build stage** installs pnpm at the version that `package.json` pins, installs from the lockfile, compiles the shared packages, and then runs `pnpm deploy --prod`. That command writes one self-contained folder: the app with its production dependencies only.
2. **The final stage** takes the current Alpine packages, removes npm, copies that folder in, and switches to the user `node`.

The API's `pnpm deploy` has one more option, `--no-optional`. It leaves out the optional packages: those that a library can use and works without. The reason is Better Auth, which sign-in is built on. It can work with Next.js and React, and names both as packages that it uses when they are there. Both apps share one lockfile, and the web app brings Next.js into it, so pnpm ties that Next.js to the API's Better Auth too. Without the option, `pnpm deploy` copies it into the API's image, where nothing loads it. In a product with sign-in, measured on 2026-12-31, the API's image went from 195 MB to 89 MB as stored and sent.

What else the option leaves out, the API does not miss today. The Kafka client counts its checksums in WebAssembly instead of native code, and does not get its own reader for Protobuf, which our events do not use. But a library that brings its native part as an optional package, such as sharp, which resizes pictures, works on the laptop and not in the image. [Record 0109](https://github.com/zigordev/toolkit/blob/main/docs/adr/0109-the-image-of-an-api-leaves-out-optional-packages.md) says what to do then. The web app's `pnpm deploy` does not have the option, because Next.js brings its compiler as an optional package.

The web app's build stage has one more step. Next.js keeps a few modules outside its bundle, such as the logger, and links to them from `.next/node_modules` by a path relative to where it was built. So the web app is built inside a deployed copy of itself, where those paths are the ones the image has.

Inside that copy the build script runs through Node.js itself, with `node --run build`, and not through pnpm. pnpm installs a folder once more before it runs a script there, and the copy does not carry this repo's settings. In a product, where our own packages come from npm, that second install failed for a day after each of our releases: the copy did not know that `@zigordev/*` is exempt from pnpm's one-day wait. `pnpm deploy` has already installed the copy, under the settings of the repo, so nothing is skipped.

| Image      | Size as stored and sent | Built for |
| ---------- | ----------------------- | --------- |
| `kini-api` | 87 MB                   | arm64     |
| `kini-web` | 206 MB                  | arm64     |

## How it reaches production

`.github/workflows/ci.yml` runs the pipeline and its gate `check` on a pull request: once for each push and once for each edit of its title, its description or its labels, in two queues, so that neither run stops the other. On a merge to `main` it also runs Publish, which builds both images for arm64, pushes them as `ghcr.io/zigordev/<app>:<commit>` and attests them. Once the product is live, Deploy follows, which verifies them, asks the host to run the commit, and checks `https://kini.zigordev.com/health` from outside. [Delivery](https://github.com/zigordev/toolkit/blob/main/docs/handbook/delivery.md) explains each step, and what a product needs before its first deploy.

The three workflows are `toolkit`'s, pinned to one commit of it, and Renovate moves all three together.

## The contract test

Every app on the platform keeps twelve promises, and [the platform page](https://github.com/zigordev/toolkit/blob/main/docs/handbook/the-platform.md) lists them. The first six are checked on the images themselves, and promise 7 on the compose files and on each app that the ingress routes:

```bash
pnpm check:contract
```

It builds both images, starts them once more under the name `kini-contract`, on a network of their own, and holds each app to the promises with `zigordev contract`. It first reads `compose.yaml` and `compose.production.yaml` together, as the host does, and checks the rules of the deploy and the backup that [Delivery](https://github.com/zigordev/toolkit/blob/main/docs/handbook/delivery.md) lists. A product that already runs at `kini.localhost` is not touched. It takes about half a minute once the images are built, and it needs Docker running, but not the shared services. Its output looks like this:

```text
the compose files
  kept    7  compose.yaml names the product kini, which is its project's name on the host
  kept    7  our images and their OTEL_SERVICE_VERSION follow VERSION: ghcr.io/zigordev/kini-api and ghcr.io/zigordev/kini-web
  kept    7  every other image is pinned by its digest: postgres
  kept    7  every long-running service restarts unless stopped, and a job never does
  kept    7  kini-api and kini-web drain before they stop: no fixed name or port, /tmp in memory, and the pre-stop hook of docker-rollout
  kept    7  .env.production.example names 3 secrets, with no value, and the compose files use no other
  kept    7  compose.production.yaml routes kini-api and kini-web to kini.zigordev.com
  kept    7  kini-postgres carries the label com.zigordev.backup: postgres, so the backup on the host finds it
kini-api
  kept    1  an arm64 image that runs as the user 1000:1000
  kept    2  without its settings it stops at once, with code 1
  kept    3  it listens on the port in PORT, and answers GET /health with 200 and its version local
  kept    4  7 lines, all JSON, with nothing a visitor sent
  kept    5  traces and metrics reached the agent under the name kini-api
  kept    6  it stopped 6.7 s after a SIGTERM with code 0, and answered the request it had begun
  kept    7  its health check fails while /tmp/drain exists, and passes again once it is gone
kini-web
  kept    1  an arm64 image that runs as the user 1000:1000
  kept    2  without its settings it stops at once, with code 1
  kept    3  it listens on the port in PORT, and answers GET /health with 200 and its version local
  kept    4  6 lines, all JSON, with nothing a visitor sent
  kept    5  traces and metrics reached the agent under the name kini-web
  kept    6  it stopped 6.4 s after a SIGTERM with code 143, and answered the request it had begun
  kept    7  its health check fails while /tmp/drain exists, and passes again once it is gone
kini-api-migrate, a job
  kept    1  it ended with code 0 before kini-api started
  kept    2  4 lines, all JSON
zigordev contract: 2 apps keep promises 1 to 7, the compose files keep promise 7, and 1 job keeps promises 1 and 2
```

The pipeline runs the same script on every pull request, in a job named Contract, on an arm64 machine. [The developer setup](https://github.com/zigordev/toolkit/blob/main/packages/dev/README.md) says what the command does to see each promise.

## What is left for later

- **What a failed email changes:** the API logs `email.failed`, and nothing more. Telling the person, such as on `/account`, is left to the product.

## Known limits

- The web app's duration metric has no route, and the first span of a request is named by its method only. Next.js names the route on a span of its own, one level down.
- The web app loses its last seconds of telemetry at each stop, and exits with code 143, because Next.js ends the process itself on a SIGTERM.
- More than half of the web image is Next.js. Its compiler alone is 87 MB unpacked, and a running app does not use it.
