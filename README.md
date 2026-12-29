# Gather — event registration

## Architecture

```mermaid
flowchart LR
  SAS["Static asset server"] -->|HTML, CSS, JS| Browser["Browser · React Router"]
  Browser <-->|HTTP + JSON| API["Java · Spring Boot"]
  API <-->|JDBC · port 5432| DB[("PostgreSQL 17 in Docker")]
  CLI["psql"] -->|SQL| DB
```

The static asset server (SAS) delivers the built React app. React Router handles `/register` and `/attendees` in the browser. For direct visits to either route, configure the SAS to serve `index.html`.

The browser calls the Java API directly. Both pages use `/api/events/1/registrations`. A `POST` saves a signup and a `GET` lists attendees. The browser never connects to PostgreSQL.

- **Docker Compose** runs PostgreSQL separately from Java. A named volume keeps the data when you replace the container. H2 is now used only for tests. Existing H2 data in `backend/data/` stays separate.
- **Flyway** runs pending [SQL migrations](backend/src/main/resources/db/migration) when the API starts. It records which scripts ran, so restarting the API won't add the sample event again.

## Set up your environment

Start Docker Desktop and check `docker compose version`. If Zsh can't find Docker on a Mac with the user CLI installation, run `export PATH="$HOME/.docker/bin:$PATH"` in that terminal.

You need **JDK 21** and **Node.js 24** with npm. If you already have them, skip to the version checks. The repo includes the Maven wrapper.

On macOS with Zsh and [Homebrew](https://brew.sh/), install the [mise version manager](https://mise.jdx.dev/getting-started.html) and enable it in new terminals. Run this once per machine.

```sh
brew install mise
echo 'eval "$(mise activate zsh)"' >> ~/.zshrc
exec zsh -l
```

From the repository root, review [mise.toml](mise.toml), then install the listed versions. Mise stores them outside the repo and selects them automatically when you enter the project.

```sh
mise trust ./mise.toml
mise install
```

Open a new terminal in the repository root. Check that Java and its compiler report 21, Node reports v24, and npm prints a version.

```sh
java -version
javac -version
node -v
npm -v
```

### Choose local database passwords once

You don't need a PostgreSQL account. From the repository root, copy the [template](backend/.env.example) and generate two passwords on your Mac.

```sh
cp -n backend/.env.example backend/.env
openssl rand -hex 24
openssl rand -hex 24
```

Open `backend/.env` in your editor. Paste the first result after `POSTGRES_PASSWORD=` for the local administrator (`postgres`) and the second after `DB_PASSWORD=` for the application user (`gather`). Save without quotes. Git ignores this file.

Keep these values for later starts. PostgreSQL sets the passwords when it initializes an empty volume. Editing the file later won't change the stored passwords.

## Start locally

Open each terminal in the repository root. Start PostgreSQL first so you can see what Flyway changes.

### Terminal 1 — PostgreSQL and interactive SQL

```sh
cd backend
docker compose up -d --wait
docker compose exec postgres psql -U gather -d gather
```

At the `gather=>` prompt, run `\dt`. On a fresh volume, expect **no tables**. Keep this terminal open.

### Terminal 2 — Java API

```sh
cd backend
./mvnw spring-boot:run
```

Watch the Flyway logs for V1 (tables) and V2 (sample event). Open [the event API](http://localhost:8080/api/events/1) to check the response.

Back in **terminal 1**, run these commands in `psql`.

```sql
\dt
SELECT version, description, success FROM flyway_schema_history ORDER BY installed_rank;
SELECT id, name, venue FROM events;
```

You should see four tables, two successful migrations and one event. Restart just the API to see Flyway report that the schema is up to date.

### Terminal 3 — React UI

```sh
cd ui
npm ci
npm run dev
```

You can skip `npm ci` after the first install until the lockfile changes. [Register for the event](http://localhost:5173/register), then [check the attendee list](http://localhost:5173/attendees).

**Stop locally** with Ctrl+C in the API and UI terminals. In terminal 1, type `\q` to leave `psql`, then run `docker compose down`. This keeps the database volume.

## Try the static asset server

Keep the API running. Stop the UI with Ctrl+C, then run `npm run build` followed by `npm run preview` in `ui/`. Vite now serves the built files from `ui/dist/` on the same port, 5173. The browser still calls the Java API on port 8080.

[More on the SQL schema, pipelines and deployment](TRAINING.md)
