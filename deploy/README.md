# Waves production setup

Vercel runs the Next.js public site and dashboard. Managed PostgreSQL stores published content, the latest 30 revisions, admin login settings, and sign-in events. HostGator processes and serves media from section folders under the upload directory. Use separate preview and production databases and media origins so preview cleanup cannot touch production images.

## Environment variables

Set these under Vercel **Settings → Environment Variables** for the relevant environment. Use the same names in an ignored `.env.local` for local checks.

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Managed PostgreSQL connection string with the provider's recommended TLS settings. Use a provider pooler for the runtime where available. |
| `DATABASE_MIGRATION_URL` | Optional direct database connection with schema permissions. Set only in the environment running migration and import, or use `DATABASE_URL` there. |
| `ADMIN_PASSWORD` | Strong initial admin password. If an imported hash exists, the password that created it still applies. |
| `ADMIN_SESSION_SECRET` | Optional stable secret for signing sessions. Without it, the signing secret in Postgres is used. Use a separate value per environment if configured. |
| `HOSTGATOR_MEDIA_ORIGIN` | Exact HTTPS origin serving the cPanel document root, such as `https://media.example.com`, with no path or trailing slash. This origin must stay on HostGator when the public site moves to Vercel. |
| `HOSTGATOR_MEDIA_SECRET` | 64 lowercase hex characters, shared with the matching private PHP config. Generate per environment using a password manager or `openssl rand -hex 32`. |
| `SITE_URL` | Optional public-site origin for dashboard health checks. Leave blank in Preview to check the current deployment. |

Keep Vercel system environment variables enabled. Vercel selects both managed adapters. Outside Vercel, the adapters are enabled individually by their respective database and media environment variables. Without either variable, local development uses the repository's filesystem adapters and `CONTENT_DIR` if set. Use Node.js 22.18+.

## Database migration and import

From the repository root, against the intended database:

```sh
npm ci
npm run db:migrate
npm run db:import -- ./storage
```

Run the import only when migrating an existing installation. Run migrations and import before the first Vercel build, so initial prerendering and route generation see the migrated content. With an empty database, the app reads seed content. Back up the database and legacy storage and pause writes on the old site for the final copy. The importer validates `site-content.json`, `history/*.json`, and `settings/admin-auth.json`. It fills missing current content and settings, leaves existing rows intact, and remembers imported revisions even after they age out. As a result, rerunning the import can fill missing legacy history without replacing newer edits or restoring pruned revisions. Import previews with approved test data. After importing into an already-built environment, rebuild once to refresh existing build caches.

## cPanel file placement

1. Confirm the media HTTPS origin uses the given `/home/CPANEL_USER/public_html` document root. For a separate preview document root, repeat the same layout under that directory, with its private config one directory above. Use isolated roots and secrets for each environment.
2. Upload `deploy/hostgator/public_html/waves-media.php` to `/home/CPANEL_USER/public_html/waves-media.php`.
3. Create `/home/CPANEL_USER/public_html/uploads/` and place `deploy/hostgator/public_html/uploads/.htaccess` inside it. In File Manager, enable **Show Hidden Files**. The PHP account must be able to write to the directory. Copy approved existing files from `storage/uploads/` into it, retaining the original UUID filenames and extensions. The Next.js `/uploads/...` route redirects to the matching file on the media origin. Keep existing root-level images in place so their saved URLs still work.
4. Copy `deploy/hostgator/waves-media-config.example.php` to `/home/CPANEL_USER/waves-media-config.php`, one directory above `public_html`. Fill the shared secret and exact permitted dashboard origins, including the preview URL or stable preview alias. Use mode `0600` where PHP runs as the cPanel account. Add a preview origin before exercising the upload form. Keep this config outside public document roots.
5. In **MultiPHP Manager**, select PHP 8.2 for the media domain. In **MultiPHP INI Editor**, confirm `file_uploads=On`, `upload_max_filesize=50M` or higher, and `post_max_size=55M` or higher for multipart overhead. Confirm the account's proxy and security limits also permit this body size. Keep PHP error display off.
6. Confirm `fileinfo`, `imagick`, and ImageMagick read support for JPEG, PNG, GIF, WEBP, and AVIF and write support for WEBP. The implementation uses Imagick's `autoOrient()`, first-frame decoding, and PHP hard links for atomic publication. In cPanel Terminal, run the following using the PHP 8.2 binary used by the account (commonly `/opt/cpanel/ea-php82/root/usr/bin/php`, or ask HostGator for the path). The CLI and web handler can load different settings, so finish with browser uploads in each format.

```sh
php -v
php -m
php -r 'foreach (["JPEG","PNG","GIF","WEBP","AVIF"] as $f) { echo $f, ": ", implode(",", Imagick::queryFormats($f)), PHP_EOL; } var_export(method_exists(Imagick::class, "autoOrient"));'
php -l public_html/waves-media.php
```

Confirm Apache honors the included `.htaccess`: a real image should return 200 with its image content type, the directory should deny listings, and a harmless `.txt` marker should return 403. Remove the marker after checking. If Apache returns 500 or serves the marker, have HostGator enable equivalent directory restrictions before accepting uploads. For production, also confirm the account has room for ImageMagick's temporary files and can process a representative large image.

## Section upload folders

Upload the updated `waves-media.php` to HostGator before deploying the matching Waves app. PHP creates the section folders as dashboard images are uploaded. Place the supplied `.htaccess` at the root of `uploads/` so its media rules also apply to the subfolders.

| Dashboard section | Subfolder in `public_html/uploads/` |
| --- | --- |
| Home and About hero images | `hero` |
| Home About image | `about` |
| About Who we are image | `who-we-are` |
| About experience photos | `experience` |
| Service card images | `service-cards` |
| Service gallery photos | `service-gallery` |
| Works project photos and videos | `works` |

Works accepts MP4 videos up to 50 MiB alongside images up to 15 MiB. Export videos with H.264 and AAC for broad browser playback and enable web optimization (fast start) when exporting. The optional photo in the same Works entry is the video poster. Deploy the updated PHP endpoint and uploads `.htaccess` together before deploying the matching Waves app.

## Vercel preview verification

1. After approval to deploy, create a preview from the working branch with the Next.js preset and default build command. Set Preview variables before building. Use the preview URL configured in PHP. Verify the landing page and bundled assets.
2. Sign in at `/admin-e8ce6d957796/login`. Confirm a signed-out browser cannot open an editor or request an upload grant. Save a landing-page text edit. Reload the public page in a separate browser session and confirm it shows the change without a rebuild. Check the revision count in Website health.
3. Create a service and set a new slug. Open the public service URL directly, then rename it and verify the replacement URL. Repeat a legacy import against the preview DB and verify that the edited text, renamed service, and revision count persist.
4. Upload a JPEG and an image near 15 MiB. Verify the authorization request goes to Vercel and the multipart request goes to HostGator. Check the preview, save the edit, and load the public image. Confirm a hero upload appears in `public_html/uploads/hero/` and a project image appears in `public_html/uploads/works/`. Check an existing root-level `/uploads/<file>` URL as well. Test invalid format, an oversized file, and a grant from an unlisted origin.
5. Upload an MP4 in Works, add an optional poster, and publish. Open the public media viewer on a phone and desktop and test playback, seeking, zoom, and Escape. Check Website health for the uploaded-file list. The cleanup panel protects files referenced by current content or retained revisions, and gives new HostGator uploads 24 hours to be saved. Test cleanup with an unreferenced test image older than 24 hours.
6. Test sign-out and sign-in after the preview has been redeployed to verify persistent settings and content. Publish and change DNS only in the separate deployment step.

References: [Vercel environment variables](https://vercel.com/docs/environment-variables), [cPanel MultiPHP INI Editor](https://docs.cpanel.net/cpanel/software/multiphp-ini-editor-for-cpanel/), and [Imagick format support](https://www.php.net/manual/en/imagick.queryformats.php).
