-- PostgreSQL runs this once on an empty volume. Flyway owns the table definitions.
\getenv app_password DB_PASSWORD
CREATE ROLE gather LOGIN PASSWORD :'app_password';
GRANT USAGE, CREATE ON SCHEMA public TO gather;
