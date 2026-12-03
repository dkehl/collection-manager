---
name: Database Development Guidelines
description: "Use when creating or changing database schemas, SQLite access, database setup scripts, or SQL migrations. Covers database layout, version metadata, and ordered migrations."
applyTo:
  - "**/lib/databases/**"
  - "**/src/lib/databases/**"
  - "**/migrations/**/*.sql"
  - "**/scripts/setup_database.*"
---

# Database Development Guidelines

- Keep all database configuration and access code under `src/lib/databases/`. Give each database its own named subfolder.
- Store `create.sql` and a `migrations/` folder in each database's subfolder.
- Keep the shared database config in `src/lib/databases/config.json` with `databaseType` and `databaseLocation`. SQLite is the only supported type for now; `databaseLocation` is a folder path relative to the project root.
- For SQLite projects, ignore the configured local database directory in Git. Never commit local database files.
- `create.sql` must create a `database_metadata` table with a single version row initialized to `0`, as well as the initial schema.
- Apply every schema change through the next sequential `migrations/migration_<version>.sql` file. Each migration must update `database_metadata.version` to its own version. Do not edit an already-applied migration.
- Provide a project-level `setup_database` script that iterates over database subfolders, creates missing databases from `create.sql`, reads each current version, and applies later migrations sequentially. Fail explicitly on missing migration versions or invalid metadata.
- Run database setup after local schema/code changes and before starting or building the application. Wire the setup command into the relevant package lifecycle scripts where possible.
- Keep database-specific query and persistence code in that database's subfolder rather than scattering SQLite access across routes and components.
- Preserve existing local data when introducing version tracking or changing database setup.
