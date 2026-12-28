# Gather — event registration

## Architecture

```mermaid
flowchart LR
  SAS["Static asset server"] -->|HTML, CSS, JS| Browser["Browser · React Router"]
  Browser <-->|HTTP + JSON| API["Java · Spring Boot"]
  API <-->|JDBC + SQL| DB[("H2 or PostgreSQL")]
```

The static asset server (SAS) delivers the built React app. React Router handles `/register` and `/attendees` in the browser. For direct visits to either route, configure the SAS to serve `index.html`.

The browser calls the Java API directly. Both pages use `/api/events/1/registrations`. A `POST` saves a signup and a `GET` lists attendees. Only the API connects to SQL.

- **H2** is the local SQL database. It runs inside Java and saves data in `backend/data/`. You can use PostgreSQL locally as well as in production.
- **Flyway** runs pending [SQL migrations](backend/src/main/resources/db/migration) when the API starts. It records which scripts ran, so restarting the API won't add the sample event again.

## Set up your environment

You need **JDK 21** and **Node.js 24** with npm. If you already have them, skip to the version checks. The repo includes the Maven wrapper, and H2 starts with the API.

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

## Start locally

Open **two terminals** in the repository root.

### Terminal 1 — Java API

```sh
cd backend
./mvnw spring-boot:run
```

Open [the event API](http://localhost:8080/api/events/1). When you see the event JSON, the backend is ready. Leave this terminal running.

### Terminal 2 — React UI

```sh
cd ui
npm ci
npm run dev
```

You can skip `npm ci` after the first install until the lockfile changes. [Register for the event](http://localhost:5173/register), then [check the attendee list](http://localhost:5173/attendees).

**Stop both services** by pressing Ctrl+C in each terminal.

## Try the static asset server

Keep the API running. Stop the UI with Ctrl+C, then run `npm run build` followed by `npm run preview` in `ui/`. Vite now serves the built files from `ui/dist/` on the same port, 5173. The browser still calls the Java API on port 8080.

[More on the SQL schema, pipelines and deployment](TRAINING.md)
