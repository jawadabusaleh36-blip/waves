# Professional Waves

Website for Professional Waves, a UAE event production company (audio, video & LED,
lighting, technical support). Built with Next.js 16 (App Router), TypeScript and CSS Modules.

## Running it

```bash
npm install
cp .env.example .env.local   # then set ADMIN_PASSWORD
npm run dev                  # http://localhost:3000
```

For production and preview setup, see the [Vercel, PostgreSQL, and HostGator deployment guide](deploy/README.md).

## Admin dashboard

Sign in at **`/admin-e8ce6d957796`** with `ADMIN_PASSWORD` to edit the site without touching code:

| Section           | What you can change                                                                 |
| ----------------- | ----------------------------------------------------------------------------------- |
| Home page         | Hero image (upload, framing, zoom, height), headline, highlights, stats, section texts |
| About page        | Hero and section images and texts; add/remove Experience cards                      |
| Services          | Add, remove and reorder services; each service's card, page texts and photo gallery |
| Works             | Add/remove projects with their details and photos                                   |
| Contact & socials | Contact person, phone, email, website, map location, social media links            |
| Website health    | Live check of every page, content issues to fix, storage, security and server status |
| Login settings    | Change the admin password, session length, sign out other devices, recent sign-ins |

Saved changes go live immediately. Every save is validated first, and the previous 30
versions are retained in PostgreSQL on Vercel or `storage/history/` during local development.

Uploaded images are auto-rotated, scaled to at most 2400px and stored as WebP. For each
image you can choose to fill the frame or show the whole picture, zoom, and click the
preview to set the point that stays in view when cropping.

### Signing in

The first password comes from `ADMIN_PASSWORD`. Once it's changed under **Login settings**, the
new one is stored as a salted hash in the configured settings store. `ADMIN_PASSWORD` is
used for the initial sign-in until a password is set in the dashboard. After 5 wrong passwords within 15 minutes, that network address is blocked for 15 minutes.

### Environment variables

| Variable               | Required | Purpose                                                                 |
| ---------------------- | -------- | ----------------------------------------------------------------------- |
| `ADMIN_PASSWORD`       | Yes      | First password for `/admin-e8ce6d957796`, until one is set in Login settings.        |
| `ADMIN_SESSION_SECRET` | No       | Signs login sessions. Defaults to a random key stored with the settings. |
| `CONTENT_DIR`          | No       | Where content, uploads and settings are saved. Defaults to `./storage`. |
| `SITE_URL`             | No       | Public address checked by Website health. Defaults to the admin's address. |

## Where things are

- `src/app/(site)/`: the public pages
- `src/app/admin-e8ce6d957796/`: the dashboard, its login and its Server Actions
- `src/lib/content/`: content schema (validation), default content, storage
- `src/data/content.ts`: fixed settings that aren't edited in the admin (menus, form options)
- `public/images/`: the original photos used by the default content
