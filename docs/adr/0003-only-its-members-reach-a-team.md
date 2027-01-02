# 0003. Only its members reach a team, at an address that does not name it

- Status: proposed
- Date: 2027-01-02
- Supersedes: none

## Context

A team is a group of friends, a family or an office. Its name, its people and their picks are nobody else's business, and a name is often a personal one, such as "Los García". At the same time people share addresses all day: in a chat, in an email, on a screen that somebody else sees.

A person can be in several teams, so a page has to know which one it shows. The plan of Kini, which the owner agreed to on 2026-12-15, puts the team's name in the address, as in `/el-rondo`. Building it showed one more reader of an address: the traces and the monitoring in the browser keep the path of every page that somebody opens. So the name of every team would reach them, and no personal data may.

Gpool asked the same question about its pools, and its [record 0005](https://github.com/zigordev/gpool/blob/main/docs/adr/0005-only-its-members-reach-a-pool.md) answers it with a short id.

## Decision

- Each team gets an id of eight characters when it is made, such as `k7qp4dxm`. It is random and never changes, and it has no vowels, so that it spells no word.
- Every page of a team starts with `/p/` and that id, as in `/p/k7qp4dxm/team`. The address says which team a page shows, and nothing else does: no session and no setting keeps a current team.
- The API reaches a team by its `uuid`, under `/api/v1/teams/{teamId}`. Every route below that first asks whether the person is a member. Anyone else gets the 404 of a team that is not there, so an answer never tells whether a team exists.
- The id in the address opens nothing. A person joins with an invitation, which is a code of its own.
- The cookie `kini.last-team` keeps the id of the team that a person opened last, so that the front page can lead there, and the account still shows the way back to it. It is a convenience: without it, or with the id of a team that is not theirs, the team they joined last takes its place.

## Consequences

- An address can be sent to anyone. A member lands on the right page of the right team, after signing in if they have to, and nobody else learns a thing.
- Two windows can show two teams at once, and a new name breaks no link.
- Nobody can read such an address aloud. They rarely have to: Kini opens on the team used last, and the switcher in the top bar leads to the others.
- A new route for a team goes inside the plugin that carries the check, and a new page starts with `requireTeam`. A test asks every route of a team as a stranger.
- A person who follows a link to a team they are not in sees that the page does not exist, not that they need an invitation. Whoever invites them sends the invitation, not the page's address.

## Alternatives considered

- **The team's name in the address, as the plan had it.** It reads well. It also tells the name to everyone who sees the link, and to the monitoring, until toolkit's `@zigordev/otel` and `@zigordev/rum` learn to hide that part of a path. Two teams with one name need a number, as in `el-rondo-2`, a name cannot be a word that Kini's own pages use, and after a change the address still says the old name.
- **The team's `uuid` in the address.** It needs no second id. It is 36 characters long, which breaks over lines in a message.
- **A 403 for a person who is not a member.** It would say that the team exists.
- **A current team kept in the session.** The addresses would be shorter. A link would then open whichever team the reader used last, and two windows could not show two teams.
