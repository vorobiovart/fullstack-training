# Gather training notes

See the [README](README.md) to start the app.

## Follow one registration

```mermaid
flowchart LR
  Static["Static host"] -->|HTML, CSS, JS| Browser["Browser · React Router"]
  Browser -->|HTTP + JSON| API["Spring Boot API"]
  API -->|JDBC + SQL| DB[("PostgreSQL")]
```

1. React Router maps the URL to a component in [App.jsx](ui/src/App.jsx). The UI displays one seeded event with ID 1. [api.js](ui/src/api.js) holds the API address and requests.
2. Open the browser's Network tab, submit the form and inspect the POST. The browser can send an OPTIONS request first to check cross-origin permissions (CORS).
3. [EventController.java](backend/src/main/java/dev/gather/EventController.java) validates the request, normalizes the email and saves the user and registration in one transaction. A failure rolls back both writes.
4. Open the attendee page. React requests the current list again. Only the name and optional company are returned. Search runs in the browser.
5. Try registering again with the same email in uppercase. Look for the HTTP 409 response and check the list still has one entry.

| Method | Path | Result |
| --- | --- | --- |
| GET | `/api/events/1` | Event details with venue and time zone |
| POST | `/api/events/1/registrations` | 201 on success, 400 on invalid input, 409 on duplicate |
| GET | `/api/events/1/registrations` | Attendees, newest first |

An unknown event returns 404. To exercise the API independently of React, run these commands with the API running.

```sh
curl -i http://localhost:8080/api/events/1/registrations \
  -H 'Content-Type: application/json' \
  -d '{"fullName":"Avery Lee","email":"avery@example.org","company":"Pine Studio"}'

curl http://localhost:8080/api/events/1/registrations
```

### SQL model

[Flyway migrations](backend/src/main/resources/db/migration) create the schema and seed the event on startup. Add a new numbered migration for changes to a database that has already run V1 and V2.

- `users` gives each unique normalized email an ID.
- `events` stores event details including the start instant and local time zone.
- `registrations` connects a user to an event. Its primary key is the pair `(event_id, user_id)`. This prevents duplicate signups while allowing one user to join many events. A user can supply a different public name and company for each event.

### Inspect PostgreSQL independently

With Docker running, use `docker compose exec postgres psql -U gather -d gather` from `backend/`. This works even with the API stopped. For a desktop SQL client, use host `127.0.0.1`, port `5432`, database and username `gather`, and the `DB_PASSWORD` from `backend/.env`.

Inside `psql`, use `\conninfo` to check the connection, `\dt` to list tables, `\d registrations` to see keys and columns, and `\q` to quit. After registering a test attendee, join the three tables to see how the IDs connect.

```sql
SELECT e.name AS event, r.full_name, u.email, r.registered_at
FROM registrations AS r
JOIN events AS e ON e.id = r.event_id
JOIN users AS u ON u.id = r.user_id
ORDER BY r.registered_at DESC;
```

The API omits emails from the attendee list. This direct query uses the application's database role and can read them.

On an empty volume, the PostgreSQL image creates the `gather` database. [The initialization script](backend/docker/init-role.sql) creates the non-admin `gather` role and grants permission to create tables in the public schema. Spring Boot then runs Flyway when you start the API. The scripts in `db/migration` define the application tables and seed data.

Both Compose and Spring Boot read `backend/.env`. Follow [the one-time password setup](README.md#choose-local-database-passwords-once) before starting PostgreSQL. If you previously exported `DB_URL`, `DB_USER`, `DB_PASSWORD` or `POSTGRES_PASSWORD` for another database, clear those overrides before following the local setup. Changing the file alone won't update passwords in an existing database.

## Test and build

Run from the repository root.

```sh
(cd backend && ./mvnw verify)
(cd ui && npm ci && npm test && npm run build)
```

| GitHub Actions workflow | Trigger | Verification |
| --- | --- | --- |
| [Backend](.github/workflows/backend.yml) | Changes in `backend/` or its workflow | HTTP integration tests on H2 and a temporary PostgreSQL 17 service, JAR packaging and Docker build |
| [UI](.github/workflows/ui.yml) | Changes in `ui/` or its workflow | Clean npm install, Vitest component tests and Vite production build |

Both run on pull requests, pushes to `main` and manual dispatch. To see the separation, change a form label in a pull request and check which workflow runs. The workflows run CI only. Hosting can deploy after the checks pass.

## Recommended deployment on Render

Use a [Static Site](https://render.com/docs/static-sites) for the React single-page app, a [Docker Web Service](https://render.com/docs/docker) for Java and [managed PostgreSQL](https://render.com/docs/postgresql-creating-connecting) for persistent storage. This gives the UI and API separate URLs and release cycles within one provider. The browser runs React and calls the API directly. Node is needed only to build the static assets.

1. Push the repo to GitHub and connect it to Render. Review the hosting plans before creating resources. Create a PostgreSQL database in the same account and region as the API.
2. Create the web service with [root directory](https://render.com/docs/monorepo-support) `backend`, Docker runtime and `./Dockerfile`. The image activates the production profile. Set the four runtime variables below. Use the intended site origin for now and update it once the static site URL is assigned. Render supplies `PORT`. Verify that `https://<api-host>/api/events/1` returns JSON.
3. Create the static site with root directory `ui`, Node 24, build command `npm ci && npm run build`, publish directory `dist` and `VITE_API_URL=https://<api-host>`. Add a [rewrite](https://render.com/docs/redirects-rewrites) from `/*` to `/index.html` so opening or refreshing either route works.
4. Set the API's `UI_ORIGIN` to the actual static site origin and redeploy the API. Use the exact scheme and host without a trailing slash or path. A change to `VITE_API_URL` requires rebuilding the UI.
5. On both services, select `main` and [After CI Checks Pass](https://render.com/docs/deploys). The root directory controls which service redeploys. When a commit changes both apps, Render waits for all checks on the commit.
6. Test with fictional data. Register, refresh `/attendees` directly, then verify the entry survives an API restart.

| API runtime variable | Example or source |
| --- | --- |
| `DB_URL` | `jdbc:postgresql://<internal-host>:5432/<database>?sslmode=require` using Render's internal connection details |
| `DB_USER` | Database username |
| `DB_PASSWORD` | Database password, stored as a service secret |
| `UI_ORIGIN` | `https://<ui-host>` |

Keep database credentials on the API service. Every `VITE_*` value is visible to browsers.

**Training scope** — Anyone with access can register and view names and companies. A duplicate response can also reveal whether a particular address has registered. CORS controls which browser origins can read responses. There is no authentication. Before collecting real data, decide who should see the list, implement appropriate access controls, add abuse protection and confirm your consent and retention rules.
