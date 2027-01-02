# 0001. Kini starts from the product template

- Status: accepted
- Date: 2027-01-01
- Supersedes: none

## Context

Kini is a new product of the zigordev platform. A football quiniela that a group of friends plays as a team. Every product starts as a copy of toolkit's product template at one release, so that all of them have the same shape from their first day, as toolkit's handbook page [New products](https://github.com/zigordev/toolkit/blob/main/docs/handbook/new-products.md) says.

## Decision

- Kini is the public repo `zigordev/kini`, made on 2027-01-01 by `zigordev new-product` from the template at v1.126.0, toolkit's commit dae45ab.
- It takes the API, the web app and the phone app.
- Spanish is its first language: Spanish at `/notes`, English at `/en/notes`. Toolkit's [record 0115](https://github.com/zigordev/toolkit/blob/main/docs/adr/0115-a-product-chooses-its-first-language.md) says what follows from that.
- Its PostgreSQL listens on `127.0.0.1:5437` on the laptop, a port that no other product uses.
- Its pipeline has no Deploy job until Kini may be seen, as [How Kini reaches production](../cloud-first-deploy.md) says.

## Consequences

- It starts with what every product gets: the design system, both languages, sign-in, telemetry, the pipeline, the contract and the user manual.
- Until its own pages replace them, it shows the template's examples under its own name: the front page, the notes, the greeting and the test push.
- New versions of the packages arrive through Renovate. A new part of the template itself does not arrive by itself: it comes in a pull request that copies it in.

## Alternatives considered

- **Start from an empty repo.** Every choice and every safeguard of the platform would be made again by hand, and each product would answer them in its own way.
