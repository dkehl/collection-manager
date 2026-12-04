import {
  existsSync,
  readdirSync,
} from "node:fs";
import {
  type Client,
} from "@libsql/client";
import {
  createDatabaseClient,
  getDatabaseClientEnvironment,
} from "./client";
import {
  isAbsolute,
  join,
  resolve,
} from "node:path";

type DatabaseDiagnostic = {
  databaseType: string;
  accessible: boolean;
  version: number | null;
  recordCount: number | null;
  details: string[];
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

const getLocalDatabasePath = (databaseUrl: string) => {
  if (!databaseUrl.startsWith("file:")) {
    return null;
  }

  const filePath = databaseUrl.slice("file:".length).split("?")[0];

  if (!filePath || filePath.startsWith("//")) {
    return null;
  }

  return isAbsolute(filePath)
    ? filePath
    : resolve(/* turbopackIgnore: true */ process.cwd(), filePath);
};

const getDatabaseVersion = async (
  client: Client,
) => {
  const result = await client.execute(`
    SELECT version
    FROM database_metadata
    WHERE id = 1
  `);
  const value = result.rows[0]?.version;

  if (typeof value === "number" && Number.isInteger(value) && value >= 0) {
    return value;
  }

  if (typeof value === "bigint" && value >= BigInt(0)) {
    return Number(value);
  }

  return null;
};

const getDatabaseRecordCount = async (
  client: Client,
) => {
  const tables = await client.execute(`
    SELECT name
    FROM sqlite_schema
    WHERE type = 'table'
      AND name != 'database_metadata'
      AND name NOT LIKE 'sqlite_%'
      AND name NOT LIKE 'libsql_%'
  `);

  let recordCount = 0;

  for (const table of tables.rows) {
    const tableName = table.name;

    if (typeof tableName !== "string") {
      continue;
    }

    const quotedTableName = `"${tableName.replaceAll("\"", "\"\"")}"`;
    const result = await client.execute(
      `SELECT COUNT(*) AS count FROM ${quotedTableName}`,
    );
    const count = result.rows[0]?.count;

    if (typeof count === "number") {
      recordCount += count;
    } else if (typeof count === "bigint") {
      recordCount += Number(count);
    }
  }

  return recordCount;
};

const getDatabaseDiagnostic = async (
  databaseName: string,
): Promise<DatabaseDiagnostic> => {
  const environment = getDatabaseClientEnvironment(databaseName);

  if (!environment.url) {
    return {
      databaseType: databaseName,
      accessible: false,
      version: null,
      recordCount: null,
      details: [
        `${environment.urlVariableName} or TURSO_DATABASE_URL is not set.`,
      ],
    };
  }

  const localDatabasePath = getLocalDatabasePath(environment.url);

  if (
    localDatabasePath
    && !existsSync(/* turbopackIgnore: true */ localDatabasePath)
  ) {
    return {
      databaseType: databaseName,
      accessible: false,
      version: null,
      recordCount: null,
      details: ["Local database file is missing. Run npm run setup_database."],
    };
  }

  let client: Client;

  try {
    client = createDatabaseClient(databaseName);
  } catch {
    return {
      databaseType: databaseName,
      accessible: false,
      version: null,
      recordCount: null,
      details: ["Database client could not be created."],
    };
  }

  const details: string[] = [];
  let accessible = false;
  let version: number | null = null;
  let recordCount: number | null = null;

  try {
    await client.execute("SELECT 1");
    accessible = true;

    try {
      version = await getDatabaseVersion(client);

      if (version === null) {
        details.push("Database version metadata is missing or invalid.");
      }
    } catch {
      details.push("Database version metadata could not be read.");
    }

    try {
      recordCount = await getDatabaseRecordCount(client);
    } catch {
      details.push("Database record count could not be read.");
    }
  } catch {
    details.push("Database connection check failed.");
  } finally {
    client.close();
  }

  return {
    databaseType: databaseName,
    accessible,
    version,
    recordCount,
    details,
  };
};

const getDatabaseDiagnostics = async () => (
  Promise.all(getDatabaseNames().map(getDatabaseDiagnostic))
);

export {
  getDatabaseDiagnostics,
};

export type {
  DatabaseDiagnostic,
};
