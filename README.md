<img src="assets/icon.svg" width="64" height="64" alt="">

# Kanaster

Canasta with the family's own rules, for three, four or six people, each on their own phone. It runs at [kanaster.nicolas-mahn.de](https://kanaster.nicolas-mahn.de): open a table, send the link, and bots take the seats that stay empty.

## The rules that differ

The app explains all rules in German (the book icon at the table). These are the ones to know before changing something:

- Twos are jokers.
- A black three or a joker blocks the pile until somebody takes it, not just for the next player. A blocked pile takes two natural cards.
- An open pile takes one matching card and a joker, also for a team's first meld. There is no "natural pair before you have melded". Both cards come from the hand: a meld on the table does not help to take the pile.
- For the first meld, only the top card of the pile counts towards the points. The rest comes from the hand.
- Canastas are worth 500 pure, 300 mixed and 1000 of jokers.
- Three play alone, four as two pairs, six as three pairs with three decks.

Where the family's rules say nothing, the usual ones apply: 5000 points to win, first melds from 50, 90 or 120 points, red threes for 100, one canasta to go out.

## How it is built

| Folder       | What it does                                                                        |
| ------------ | ----------------------------------------------------------------------------------- |
| `src/game`   | The rules as pure functions, and the bots. Knows nothing about network or screen.   |
| `src/server` | Tables, seats and connections. Deals the cards and judges every move.               |
| `src/web`    | The React interface. Uses the same rule checks to explain a move before it is made. |
| `src/shared` | The messages between the two.                                                       |

ESLint enforces these borders. The browser only ever receives what its player may see (`viewFor`), and the bots decide from the same view. ESLint keeps the full game out of `bot.ts`, and a test swaps all hidden cards and expects the same view.

Each table is a small JSON file in `DATA_DIR`, so games survive a restart. Tables nobody used for 14 days are deleted. When the saved shape changes, raise `FORMAT` in `src/server/store.ts`.

Phones lose their signal, often without noticing. So the page (`src/web/connection.ts`) treats silence as a lost connection, reconnects, and sends again whatever the server has not answered. Every move names the state it was made in, so the server never counts one twice. The others see somebody as gone only after five seconds.

Reactions (the cards that pull faces) are the exception. They pass through the server to whoever is connected right now, and are neither answered, repeated nor saved. They are drawn in `src/web/table/ReactionArt.tsx`, in the colours of the theme, so they look the same on every phone. A new one needs an entry there and in `REACTIONS`.

## Working on it

```sh
npm install
npm run dev        # http://127.0.0.1:5180
npm run check      # types, lint, formatting
npm test           # rules, 240 whole games, how strong the bots are, and the server over real connections
npm run test:e2e   # the interface in a browser
```

Every pull request gets a comment with the changed lines that no test reached, in the rules, the server and the interface. It does not block a merge, and a line that was reached is not proven right. To see it before pushing, with [uv](https://docs.astral.sh/uv/):

```sh
npm run coverage unit
npm run coverage browsers
uvx diff-cover coverage/*/lcov.info --compare-branch origin/main
```

ESLint also refuses functions with more than 20 branches. One was there before and carries an exception.

Every merge to `main` goes live once its checks have passed. `gh workflow run CI --ref <branch>` puts a branch live to try it there, until the next merge. The game shares the web server with other sites and costs nothing extra. Its address is one small file in the [devops](https://github.com/NicolasMahn/devops) repository, which owns that server's Caddy.
