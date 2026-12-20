# Deploying PhysioCare

| Piece | Host | Free tier |
|---|---|---|
| PostgreSQL | [Neon](https://neon.tech) | yes |
| API (NestJS) | [Render](https://render.com) via `render.yaml` | yes (sleeps when idle) |
| Web (Next.js) | [Vercel](https://vercel.com) | yes |

```
Browser ──► Vercel (Next.js + /api/proxy) ──► Render (NestJS API) ──► Neon (Postgres)
```

The browser only talks to Vercel. The API is called server-to-server, and login tokens stay in httpOnly cookies.

Pick the **same region** for Neon and Render (for example Singapore for both) to keep database calls fast.

---

## 1. Push the code to GitHub

1. Create an **empty, private** repository on GitHub, without a README or .gitignore.
2. Push the code from WSL:
   ```bash
   cd ~/code/practice
   git remote add origin https://github.com/<you>/physio.git
   git push -u origin main
   ```

## 2. Create the database on Neon

1. Sign up, then create a project. Use Postgres 16 and the region closest to you, for example *AWS Asia Pacific (Singapore)*.
2. Open **Connect** and copy two connection strings:
   - **Pooled**: with *Connection pooling* on, the host contains `-pooler`. This becomes `DATABASE_URL`.
   - **Direct**: with pooling off. This becomes `DIRECT_URL`.

Both URLs must end with `?sslmode=require`; Neon adds it.

## 3. Deploy the API on Render

1. Sign up with GitHub, then go to **New → Blueprint** and select the repository. Render reads `render.yaml`.
2. When it asks for secret values, paste:
   - `DATABASE_URL`: the Neon **pooled** string
   - `DIRECT_URL`: the Neon **direct** string

   Render generates the JWT secrets for you.
3. Click **Apply** and wait for the deploy. On start-up the API runs `prisma migrate deploy`, which creates the tables.
4. Check that it works by opening `https://<your-service>.onrender.com/api/v1/health`. It should show `{"status":"ok"}`.

API docs: `https://<your-service>.onrender.com/api/docs`

## 4. Create the first admin account

Don't run the demo seed in production, because it creates accounts with a publicly known password. Create a real admin from your machine instead:

```bash
cd ~/code/practice/apps/api
DATABASE_URL='<Neon DIRECT string>' DIRECT_URL='<Neon DIRECT string>' \
ADMIN_EMAIL='you@yourclinic.com' ADMIN_NAME='Your Name' \
ADMIN_PASSWORD='<at least 12 characters>' \
npm run create-admin
```

Running it again with the same email resets that admin's password. Add the other staff members from the **Staff** page in the app.

## 5. Deploy the web app on Vercel

1. Sign up with GitHub, then go to **Add New → Project** and import the repository.
2. Set **Root Directory** to `apps/web`. Vercel detects Next.js.
3. Under **Environment Variables**, add:
   - `API_URL` = `https://<your-service>.onrender.com/api/v1`
4. Click **Deploy**, then open the URL Vercel gives you and log in with the admin account.

## Updating

Push to `main`. Render and Vercel both redeploy automatically, and new database migrations apply when the API starts.

```bash
# after changing prisma/schema.prisma locally:
cd apps/api && npx prisma migrate dev --name <change>   # creates the migration file
git add -A && git commit -m "..." && git push
```

## Things to know

- **Cold starts:** Render's free tier sleeps after about 15 minutes idle. The first request afterwards can take around a minute, so the first login may time out. Open the `/health` URL first, or upgrade the API to a paid instance (about $7 a month), which never sleeps.
- **Real patient data:** free tiers come with no guarantees on backups or uptime. Before storing real health records, move to paid plans with backups (Neon's paid plans include point-in-time restore). Also check your local health-data privacy rules.
- **Secrets:** to rotate the JWT secrets, change them in Render. Everyone is logged out.
- **Custom domain:** add it in Vercel under **Settings → Domains**. The API needs none, since only Vercel calls it.
