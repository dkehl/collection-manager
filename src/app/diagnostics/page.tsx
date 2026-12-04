import {
  Suspense,
} from "react";
import {
  connection,
} from "next/server";
import {
  getDatabaseDiagnostics,
} from "@/lib/databases/diagnostics";

const DatabaseDiagnosticsTable = async () => {
  await connection();
  const databases = await getDatabaseDiagnostics();

  return (
    databases.length > 0 ? (
      <div className="overflow-x-auto rounded-lg border border-zinc-300">
        <table className="w-full border-collapse text-left">
          <thead className="bg-zinc-100">
            <tr>
              <th scope="col" className="px-4 py-3">Database type</th>
              <th scope="col" className="px-4 py-3">Access</th>
              <th scope="col" className="px-4 py-3">Version</th>
              <th scope="col" className="px-4 py-3">Records</th>
              <th scope="col" className="px-4 py-3">Details</th>
            </tr>
          </thead>
          <tbody>
            {databases.map((database) => (
              <tr
                key={database.databaseType}
                className="border-t border-zinc-200"
              >
                <th scope="row" className="px-4 py-3 font-medium">
                  {database.databaseType}
                </th>
                <td className="px-4 py-3">
                  {database.accessible ? "Accessible" : "Unavailable"}
                </td>
                <td className="px-4 py-3">
                  {database.version ?? "Unavailable"}
                </td>
                <td className="px-4 py-3">
                  {database.recordCount ?? "Unavailable"}
                </td>
                <td className="px-4 py-3">
                  {database.details.length > 0
                    ? database.details.join(" ")
                    : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ) : (
      <p>No database types are configured.</p>
    )
  );
};

const DiagnosticsPage = () => {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-semibold">Database diagnostics</h1>
      <Suspense fallback={<p role="status">Checking database status...</p>}>
        <DatabaseDiagnosticsTable />
      </Suspense>
    </main>
  );
};

export default DiagnosticsPage;
