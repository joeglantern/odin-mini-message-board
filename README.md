# Mini Messageboard

The Odin Project, NodeJS, project [Mini Message Board](https://www.theodinproject.com/lessons/node-path-nodejs-mini-message-board). Express 5, EJS 7 and PostgreSQL through pg 8.23.1 (moved from memory in the Using PostgreSQL lesson).

Every message is drawn as a "While you were out" slip: who it is from, when, and the message. The form to write one is a blank slip.

    npm ci --ignore-scripts
    cp .env.example .env   # then put the database password in both lines
    npm run populate   # makes the table and the two first messages; or node db/populatedb.js <url>
    npm start          # http://localhost:3000
    npm test
    python faults.py   # plants each fault in turn and checks the tests catch it

| Route | What it does |
| --- | --- |
| `GET /` | The board, newest first, each slip with an Open link |
| `GET /new` | The form |
| `POST /new` | Checks the message, adds it, then `303` back to `/` |
| `GET /messages/:id` | One message on its own page |
| anything else | "No message here", status 404 |

What it handles:

- An empty or blank name or message, or one too long (40 and 500 characters, an emoji counts as one), is refused with a line under the field, and what was typed stays. `public/form.js` checks the same rules before sending; without it the server says the same with status 400.
- Names and messages are escaped wherever they show, the page title included. Control characters are dropped, Windows line breaks made plain, and line breaks shown.
- Form bodies over 8 kB get a 413, a repeated field or JSON gets the 400 form, ids must be plain digits.
- Messages live in PostgreSQL (`db/queries.js`), every value sent as a parameter. The board keeps the newest 200: each new message deletes older ones in the same transaction, so a free database never fills up.
- Times are shown in Nairobi time, 24-hour, with a machine-readable `<time>`.
- Content-Security-Policy allows only this site, Google Fonts and posting to itself.

## Settings

| Variable | What it is |
| --- | --- |
| `DATABASE_URL` | The PostgreSQL address, `postgresql://user:password@host:5432/db` |
| `DATABASE_SSL` | `true` for a hosted database that needs TLS. Leave it out locally. |
| `DATABASE_SSL_VERIFY` | `false` only if the host signs its own certificate |
| `PORT` | Port to listen on (3000 by default). Hosts set it themselves. |
| `HOST` | `127.0.0.1` by default. A host needs `0.0.0.0`. |
| `TEST_DATABASE_URL` | A separate database the tests empty and refill |

Ready to deploy on a host such as Render: `npm ci --ignore-scripts` to build, `npm start` to run, with the settings above. Run `node db/populatedb.js <that-url>` once (with `DATABASE_SSL=true` set) to make the table. Node 22 or newer.

Not done yet: the deploy, which waits on a host account. There is no CSRF token yet; the board has no accounts, and forms are covered in a later lesson.

Designed on the Odin canvas first (boards MsgWays, MsgBoard, MsgBoardPhone, MsgNew, MsgNewErrors, MsgNewPhone, MsgOpen, MsgOpenPhone, MsgLost).

17 tests (they use their own database from `TEST_DATABASE_URL`); 24 planted faults, all caught.
