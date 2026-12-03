import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
} from "node:fs";
import { DatabaseSync } from "node:sqlite";
import {
  dirname,
  isAbsolute,
  join,
  relative,
  resolve,
  sep,
} from "node:path";
import { fileURLToPath } from "node:url";

const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DATABASE_DEFINITIONS_DIRECTORY = join(
  PROJECT_ROOT,
  "src",
  "lib",
  "databases",
);
const DATABASE_CONFIG_PATH = join(
  DATABASE_DEFINITIONS_DIRECTORY,
  "config.json",
);
const DATABASE_CONFIG = JSON.parse(
  readFileSync(DATABASE_CONFIG_PATH, "utf8"),
);
const DATABASE_TYPE = DATABASE_CONFIG.databaseType;
const DATABASE_LOCATION = DATABASE_CONFIG.databaseLocation;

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

const getDatabaseVersion = (database) => {
  const metadataTable = database.prepare(`
    SELECT name
    FROM sqlite_schema
    WHERE type = 'table' AND name = 'database_metadata'
  `).get();

  if (!metadataTable) {
    database.exec("BEGIN");

    try {
      database.exec(`
        CREATE TABLE database_metadata (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          version INTEGER NOT NULL
        );
        INSERT INTO database_metadata (id, version) VALUES (1, 0);
      `);
      database.exec("COMMIT");
    } catch (error) {
      database.exec("ROLLBACK");
      throw error;
    }
  }

  const metadata = database.prepare(`
    SELECT version
    FROM database_metadata
    WHERE id = 1
  `).get();

  if (
    !metadata
    || !Number.isInteger(metadata.version)
    || metadata.version < 0
  ) {
    throw new Error("Database metadata must contain one valid version row.");
  }

  return metadata.version;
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

const runMigration = (database, migration) => {
  const migrationSql = readFileSync(migration.filePath, "utf8");

  database.exec("BEGIN");

  try {
    database.exec(migrationSql);
    const updatedVersion = getDatabaseVersion(database);

    if (updatedVersion !== migration.version) {
      throw new Error(
        `Migration ${migration.version} must set database version to ${migration.version}; found ${updatedVersion}.`,
      );
    }

    database.exec("COMMIT");
    console.log(`  Applied migration ${migration.version}.`);
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
};

const setupDatabase = (databaseName) => {
  const databaseFolderPath = join(
    DATABASE_DEFINITIONS_DIRECTORY,
    databaseName,
  );
  const databasePath = join(
    PROJECT_ROOT,
    DATABASE_LOCATION,
    `${databaseName}.sqlite`,
  );
  const createSqlPath = join(databaseFolderPath, "create.sql");
  const isNewDatabase = !existsSync(databasePath);

  mkdirSync(dirname(databasePath), {
    recursive: true,
  });

  const database = new DatabaseSync(databasePath);
  let databaseClosed = false;

  try {
    if (isNewDatabase) {
      database.exec("BEGIN");

      try {
        database.exec(readFileSync(createSqlPath, "utf8"));
        database.exec("COMMIT");
        console.log(`Created ${databaseName} database.`);
      } catch (error) {
        database.exec("ROLLBACK");
        throw error;
      }
    }

    let currentVersion = getDatabaseVersion(database);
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

      runMigration(database, migration);
      currentVersion = migration.version;
    }

    console.log(
      `${databaseName} database is at version ${currentVersion}.`,
    );
  } catch (error) {
    if (isNewDatabase) {
      database.close();
      databaseClosed = true;
      rmSync(databasePath, {
        force: true,
      });
    }

    throw error;
  } finally {
    if (!databaseClosed) {
      database.close();
    }
  }
};

const main = () => {
  if (DATABASE_TYPE !== "sqlite") {
    throw new Error(
      `Unsupported database type "${DATABASE_TYPE}". Only "sqlite" is currently supported.`,
    );
  }

  if (
    typeof DATABASE_LOCATION !== "string"
    || DATABASE_LOCATION.trim().length === 0
    || isAbsolute(DATABASE_LOCATION)
  ) {
    throw new Error("databaseLocation must be a non-empty project-relative path.");
  }

  const relativeDatabaseLocation = relative(
    PROJECT_ROOT,
    resolve(PROJECT_ROOT, DATABASE_LOCATION),
  );

  if (
    relativeDatabaseLocation === ".."
    || relativeDatabaseLocation.startsWith(`..${sep}`)
  ) {
    throw new Error("databaseLocation must remain inside the project directory.");
  }

  const databaseFolders = getDatabaseFolders();

  for (const databaseName of databaseFolders) {
    console.log(`Setting up ${databaseName} database...`);
    setupDatabase(databaseName);
  }
};

try {
  main();
} catch (error) {
  console.error(
    "Database setup failed:",
    error instanceof Error ? error.message : error,
  );
  process.exitCode = 1;
}
