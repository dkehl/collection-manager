---
name: Database Development Guidelines
description: "Use when creating or changing database schemas, SQLite or libSQL access, database setup scripts, or SQL migrations. Covers database layout, environment configuration, version metadata, and ordered migrations."
applyTo:
  - "**/lib/databases/**"
  - "**/src/lib/databases/**"
  - "**/migrations/**/*.sql"
  - "**/scripts/setup_database.*"
---

# Database Development Guidelines

- Keep all database configuration and access code under `src/lib/databases/`. Give each database its own named subfolder.
- Store `create.sql` and a `migrations/` folder in each database's subfolder.
- Use `@libsql/client` for database connections and queries. Do not use database-specific drivers such as `node:sqlite` directly.
- Configure each database client through environment variables named `<DATABASE_NAME>_DATABASE_URL` and, when needed, `<DATABASE_NAME>_DATABASE_AUTH_TOKEN`; use provider-standard variables such as `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` when configured. Do not require a shared config file to declare database type or location.
- For local SQLite development, use a `file:` URL from the database-specific environment variable (for example, `UPCITEM_DATABASE_URL=file:./databases/upcitem.sqlite`). Ignore local database files and never commit them.
- `create.sql` must create a `database_metadata` table with a single version row initialized to `0`, as well as the initial schema.
- Apply every schema change through the next sequential `migrations/migration_<version>.sql` file. Each migration must update `database_metadata.version` to its own version. Do not edit an already-applied migration.
- Provide a project-level `setup_database` script that iterates over database subfolders, obtains each client from its environment variables, initializes missing schemas from `create.sql`, reads each current version, and applies later migrations sequentially. Fail explicitly on missing configuration, migration versions, or invalid metadata.
- Run database setup after local schema/code changes and before starting or building the application. Wire the setup command into the relevant package lifecycle scripts where possible.
- Keep database-specific query and persistence code in that database's subfolder rather than scattering SQLite access across routes and components.
- Preserve existing local data when introducing version tracking or changing database setup.
