import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
} from "node:fs";
import {
  createClient,
} from "@libsql/client";
import nextEnv from "@next/env";
import {
  dirname,
  join,
  relative,
  resolve,
  sep,
} from "node:path";
import {
  fileURLToPath,
} from "node:url";

const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DATABASE_DEFINITIONS_DIRECTORY = join(
  PROJECT_ROOT,
  "src",
  "lib",
  "databases",
);
const { loadEnvConfig } = nextEnv;

loadEnvConfig(PROJECT_ROOT, true);

const getDatabaseEnvironment = (databaseName) => {
  const prefix = databaseName.replace(/[^A-Z0-9]/gi, "_").toUpperCase();
  const urlVariable = `${prefix}_DATABASE_URL`;
  const authTokenVariable = `${prefix}_DATABASE_AUTH_TOKEN`;
  const url = process.env[urlVariable]?.trim()
    || process.env.TURSO_DATABASE_URL?.trim();

  if (!url) {
    throw new Error(
      `Missing required environment variable ${urlVariable} or TURSO_DATABASE_URL.`,
    );
  }

  return {
    url,
    authToken: process.env[authTokenVariable]?.trim()
      || process.env.TURSO_AUTH_TOKEN?.trim()
      || undefined,
  };
};

const getLocalDatabasePath = (databaseUrl) => {
  if (!databaseUrl.startsWith("file:")) {
    return null;
  }

  const filePath = databaseUrl.slice("file:".length).split("?")[0];

  if (!filePath || filePath.startsWith("//")) {
    throw new Error(`Invalid local database URL: ${databaseUrl}.`);
  }

  return resolve(PROJECT_ROOT, filePath);
};

const getDatabaseFolders = () => (
  readdirSync(DATABASE_DEFINITIONS_DIRECTORY, {
    withFileTypes: true,
  })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((folderName) => existsSync(join(
      DATABASE_DEFINITIONS_DIRECTORY,
      folderName,
      "create.sql",
    )))
    .sort()
);

const getDatabaseVersion = async (client) => {
  const metadataTable = await client.execute(`
    SELECT name
    FROM sqlite_schema
    WHERE type = 'table' AND name = 'database_metadata'
  `);

  if (metadataTable.rows.length === 0) {
    return null;
  }

  const metadata = await client.execute(`
    SELECT version
    FROM database_metadata
    WHERE id = 1
  `);
  const version = metadata.rows[0]?.version;

  if (
    typeof version !== "number"
    || !Number.isInteger(version)
    || version < 0
  ) {
    throw new Error("Database metadata must contain one valid version row.");
  }

  return version;
};

const getApplicationTables = async (client) => {
  const result = await client.execute(`
    SELECT name
    FROM sqlite_schema
    WHERE type = 'table'
      AND name NOT LIKE 'sqlite_%'
      AND name NOT LIKE 'libsql_%'
  `);

  return result.rows;
};

const initializeDatabase = async (
  client,
  databaseName,
  databaseFolderPath,
) => {
  const tables = await getApplicationTables(client);

  if (tables.length === 0) {
    const createSql = readFileSync(
      join(databaseFolderPath, "create.sql"),
      "utf8",
    );
    const transaction = await client.transaction("write");

    try {
      await transaction.executeMultiple(createSql);
      await transaction.commit();
      console.log(`Created ${databaseName} database schema at version 0.`);
    } catch (error) {
      await transaction.rollback();
      throw error;
    }

    const initializedVersion = await getDatabaseVersion(client);

    if (initializedVersion !== 0) {
      throw new Error(
        `The create.sql for "${databaseName}" must initialize version 0.`,
      );
    }

    return;
  }

  const currentVersion = await getDatabaseVersion(client);

  if (currentVersion !== null) {
    return;
  }

  const transaction = await client.transaction("write");

  try {
    await transaction.executeMultiple(`
      CREATE TABLE database_metadata (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        version INTEGER NOT NULL
      );
      INSERT INTO database_metadata (id, version) VALUES (1, 0);
    `);
    await transaction.commit();
    console.log(
      `Initialized version metadata for existing ${databaseName} database.`,
    );
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};

const getMigrations = (databaseFolderPath) => {
  const migrationsDirectory = join(databaseFolderPath, "migrations");

  if (!existsSync(migrationsDirectory)) {
    return [];
  }

  const migrations = readdirSync(migrationsDirectory)
    .map((fileName) => {
      const match = /^migration_(\d+)\.sql$/.exec(fileName);

      return match
        ? {
          version: Number(match[1]),
          filePath: join(migrationsDirectory, fileName),
        }
        : null;
    })
    .filter((migration) => migration !== null)
    .sort((left, right) => left.version - right.version);
  const migrationVersions = new Set();

  for (const migration of migrations) {
    if (migrationVersions.has(migration.version)) {
      throw new Error(
        `Duplicate migration version ${migration.version} in "${migrationsDirectory}".`,
      );
    }

    migrationVersions.add(migration.version);
  }

  return migrations;
};

const runMigration = async (client, migration) => {
  const migrationSql = readFileSync(migration.filePath, "utf8");
  const transaction = await client.transaction("write");

  try {
    await transaction.executeMultiple(migrationSql);
    const updatedVersion = await getDatabaseVersion(transaction);

    if (updatedVersion !== migration.version) {
      throw new Error(
        `Migration ${migration.version} must set database version to ${migration.version}; found ${updatedVersion}.`,
      );
    }

    await transaction.commit();
    console.log(`  Applied migration ${migration.version}.`);
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};

const setupDatabase = async (databaseName) => {
  const databaseFolderPath = join(
    DATABASE_DEFINITIONS_DIRECTORY,
    databaseName,
  );
  const databaseEnvironment = getDatabaseEnvironment(databaseName);
  const localDatabasePath = getLocalDatabasePath(databaseEnvironment.url);

  if (localDatabasePath) {
    const relativeDatabasePath = relative(PROJECT_ROOT, localDatabasePath);

    if (
      relativeDatabasePath === ".."
      || relativeDatabasePath.startsWith(`..${sep}`)
    ) {
      throw new Error(
        `${databaseName} local database URL must resolve inside the project directory.`,
      );
    }

    mkdirSync(dirname(localDatabasePath), {
      recursive: true,
    });
  }

  const client = createClient(databaseEnvironment);

  try {
    await client.execute("SELECT 1");
    await initializeDatabase(client, databaseName, databaseFolderPath);
    let currentVersion = await getDatabaseVersion(client);

    if (currentVersion === null) {
      throw new Error(
        `Database "${databaseName}" has no database_metadata table after initialization.`,
      );
    }

    const migrations = getMigrations(databaseFolderPath);

    for (const migration of migrations) {
      if (migration.version <= currentVersion) {
        continue;
      }

      if (migration.version !== currentVersion + 1) {
        throw new Error(
          `Missing migration ${currentVersion + 1} for database "${databaseName}".`,
        );
      }

      await runMigration(client, migration);
      currentVersion = migration.version;
    }

    console.log(
      `${databaseName} database is at version ${currentVersion}.`,
    );
  } finally {
    client.close();
  }
};

const main = async () => {
  const databaseFolders = getDatabaseFolders();

  for (const databaseName of databaseFolders) {
    console.log(`Setting up ${databaseName} database...`);
    await setupDatabase(databaseName);
  }
};

main().catch((error) => {
  console.error(
    "Database setup failed:",
    error instanceof Error ? error.message : error,
  );
  process.exitCode = 1;
});
