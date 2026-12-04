import {
  createClient,
} from "@libsql/client";

type DatabaseClientEnvironment = {
  url: string | undefined;
  authToken: string | undefined;
  urlVariableName: string;
};

const getDatabaseClientEnvironment = (
  databaseName: string,
): DatabaseClientEnvironment => {
  const prefix = databaseName.replace(/[^A-Z0-9]/gi, "_").toUpperCase();
  const urlVariableName = `${prefix}_DATABASE_URL`;
  const authTokenVariableName = `${prefix}_DATABASE_AUTH_TOKEN`;

  return {
    url: process.env[urlVariableName]?.trim()
      || process.env.TURSO_DATABASE_URL?.trim()
      || undefined,
    authToken: process.env[authTokenVariableName]?.trim()
      || process.env.TURSO_AUTH_TOKEN?.trim()
      || undefined,
    urlVariableName,
  };
};

const createDatabaseClient = (databaseName: string) => {
  const environment = getDatabaseClientEnvironment(databaseName);

  if (!environment.url) {
    throw new Error(
      `Missing required environment variable ${environment.urlVariableName} or TURSO_DATABASE_URL.`,
    );
  }

  return createClient({
    url: environment.url,
    authToken: environment.authToken,
  });
};

export {
  createDatabaseClient,
  getDatabaseClientEnvironment,
};
