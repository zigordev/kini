# 0002. The template's examples go before Kini's own pages come

- Status: accepted
- Date: 2027-01-02
- Supersedes: the line of [0001](0001-kini-starts-from-the-product-template.md) that shows the template's examples until Kini's own pages replace them

## Context

Kini started on 2027-01-01 as a copy of toolkit's product template at v1.126.0, as [record 0001](0001-kini-starts-from-the-product-template.md) says. The copy carries the template's examples: a greeting behind the flag `friendly-greeting`, notes with their pages, their table and their live updates, API keys whose only scopes are those of the notes, and a test push to a phone. The phone app has screens for the notes too.

Kini uses none of them. On 2027-01-02 the owner chose to start with the teams, and to take the examples out first, so that no later change carries code and tests for something that Kini does not do. Gpool did the same on its first day, as [its record 0002](https://github.com/zigordev/gpool/blob/main/docs/adr/0002-the-templates-examples-go-before-gpools-own-pages-come.md) says.

Not everything beside the examples is an example. Every person of Kini signs in, on the web and in the phone app, and Kini will remind people of the matches they have not set.

## Decision

- The greeting with its flag, the notes with their pages, their screens and their table, live updates, the API keys and the test push go.
- The migration `0006_drop_notes` deletes the table `notes`. Its pull request waits for the owner's label `destructive-migration`.
- The front page tells of Kini, on the web and on the phone, with the words that the owner agreed to on 2026-12-15 and a picture of a made-up round. Its title writes "quiniela" in lower case, as the everyday word for the game.
- Sign-in stays, with its pages, its screens, its tables and its emails. The account is the page that opens after it, on the web and on the phone, until the teams come.
- The two routes that register and remove a phone stay, with their table, because the phone app calls them. So does the part of the consumer that forgets a phone Firebase no longer knows.
- The typed client and its generator stay, and so do the web app's two ways to use the client: `server-api.ts` on the server and `browser-api.ts` in the browser. The pages of the teams are the first to call them.
- The flags file stays, with no flag in it.
- Only a person reaches the API, with the session that sign-in gives them. API keys come back from the template when a program has to call it.
- The live stream comes back from the template with the first write that changes what an open page shows. Of `@zigordev/live` the web app keeps one part, which asks again for a page when the network drops in the middle of a refresh.
- What a screen of the phone app does when the API answers 401 or cannot be reached goes with the notes, because no other screen reads from the API. It comes back from the template with the first one that does.

## Consequences

- The apps start in production with three secrets: `POSTGRES_PASSWORD`, `KINI_API_DATABASE_PASSWORD` and `KAFKA_PASSWORD`. Sign-in stays off there until a fourth comes, as [How Kini reaches production](../cloud-first-deploy.md#sign-in-in-production) says. Nothing reads the stored `/kini/KINI_API_KEYS` any more, which holds an empty list. Deleting it is the owner's to do.
- Kini has never been deployed, so the only notes are those that somebody wrote while trying it on a laptop. They go when that copy is built again. The migrations that made the table stay in `drizzle/`, and they show how to make it again.
- Until the teams come, a person can make an account and look after it, and do nothing else.
- The tests that used the greeting and the notes prove the same wiring another way. The API's process test signs a person up, and finds the trace of that request in its log. The typed client's test registers a phone over HTTP, with a person's session, and removes it. The web app's journey reads the account page, signs out, and finds that page closed. The page check drops the network while a page that failed is asked for again.
- The phone's journey reads the account before and after a restart. It makes no call to `/api/v1` with the session, until the first flow of the teams does.
- The rest of record 0001 stands.

## Alternatives considered

- **Keep the examples until Kini's own pages replace them, as record 0001 had it.** Every change until then would carry the notes, their tests and their texts in two languages, in three apps, and a person who signs up would find a notebook.
- **Take the examples out together with the first page of the teams.** One pull request fewer, but whoever reads it would have to tell 7,000 deleted lines from the new ones.
- **Keep API keys and live updates with nothing to use them.** A setting, a stored secret and a stream that stays open, for no caller.
- **Leave the phone app as it was until its own screens come.** Its notes would call routes that the API no longer has.
