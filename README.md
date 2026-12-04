This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

Set up the local database explicitly after making database or schema changes:

```bash
npm run setup_database
```

The database setup also runs automatically before `npm run dev`, `npm run build`, and `npm run start`. The local SQLite files are stored in the ignored `databases/` directory.

Start the development server with:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

Database schemas and access code live in `src/lib/databases/<database-name>/`. Database clients use `@libsql/client` and database-specific `<NAME>_DATABASE_URL` / `<NAME>_DATABASE_AUTH_TOKEN` variables, falling back to provider-standard `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN`. Create the initial schema in `create.sql`; add later changes as sequential `migrations/migration_<version>.sql` files that also update the database version metadata.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
