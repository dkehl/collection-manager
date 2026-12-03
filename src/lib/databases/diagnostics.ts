import {
  existsSync,
  readdirSync,
} from "node:fs";
import {
  join,
} from "node:path";
import {
  DatabaseSync,
} from "node:sqlite";
import databaseConfig from "./config.json";

type DatabaseDiagnostic = {
  databaseType: string;
  accessible: boolean;
  version: number | null;
  recordCount: number | null;
  details: string[];
};

type DatabaseTable = {
  name: string;
};

type DatabaseVersion = {
  version: number;
};

type DatabaseCount = {
  count: number;
};

const DATABASE_DEFINITIONS_DIRECTORY = join(
  process.cwd(),
  "src",
  "lib",
  "databases",
);

const getDatabaseNames = () => (
  readdirSync(DATABASE_DEFINITIONS_DIRECTORY, {
    withFileTypes: true,
  })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((databaseName) => existsSync(join(
      DATABASE_DEFINITIONS_DIRECTORY,
      databaseName,
      "create.sql",
    )))
    .sort()
);

const getDatabaseRecordCount = (database: DatabaseSync) => {
  const tables = database.prepare(`
    SELECT name
    FROM sqlite_schema
    WHERE type = 'table'
      AND name != 'database_metadata'
      AND name NOT LIKE 'sqlite_%'
  `).all() as DatabaseTable[];

  return tables.reduce((total, table) => {
    const quotedTableName = `"${table.name.replaceAll("\"", "\"\"")}"`;
    const result = database.prepare(
      `SELECT COUNT(*) AS count FROM ${quotedTableName}`,
    ).get() as DatabaseCount;

    return total + result.count;
  }, 0);
};

const getDatabaseDiagnostic = (
  databaseName: string,
): DatabaseDiagnostic => {
  if (databaseConfig.databaseType !== "sqlite") {
    return {
      databaseType: databaseName,
      accessible: false,
      version: null,
      recordCount: null,
      details: [
        `Unsupported database type: ${databaseConfig.databaseType}.`,
      ],
    };
  }

  const databasePath = join(
    process.cwd(),
    databaseConfig.databaseLocation,
    `${databaseName}.sqlite`,
  );

  if (!existsSync(databasePath)) {
    return {
      databaseType: databaseName,
      accessible: false,
      version: null,
      recordCount: null,
      details: ["Database file is missing. Run npm run setup_database."],
    };
  }

  let database: DatabaseSync;

  try {
    database = new DatabaseSync(databasePath);
  } catch {
    return {
      databaseType: databaseName,
      accessible: false,
      version: null,
      recordCount: null,
      details: ["Database could not be opened."],
    };
  }

  const details: string[] = [];
  let accessible = false;
  let version: number | null = null;
  let recordCount: number | null = null;

  try {
    database.prepare("SELECT 1").get();
    accessible = true;

    try {
      const metadata = database.prepare(`
        SELECT version
        FROM database_metadata
        WHERE id = 1
      `).get() as DatabaseVersion | undefined;

      if (metadata && Number.isInteger(metadata.version)) {
        version = metadata.version;
      } else {
        details.push("Database version metadata is missing or invalid.");
      }
    } catch {
      details.push("Database version metadata could not be read.");
    }

    try {
      recordCount = getDatabaseRecordCount(database);
    } catch {
      details.push("Database record count could not be read.");
    }
  } catch {
    details.push("Database connection check failed.");
  } finally {
    database.close();
  }

  return {
    databaseType: databaseName,
    accessible,
    version,
    recordCount,
    details,
  };
};

const getDatabaseDiagnostics = () => (
  getDatabaseNames().map(getDatabaseDiagnostic)
);

export {
  getDatabaseDiagnostics,
};

export type {
  DatabaseDiagnostic,
};
