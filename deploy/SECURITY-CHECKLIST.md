# Waves deployment security checklist

Date ___  Checked by ___  Vercel deployment ___

Complete the applicable checks before pointing the public domain to Vercel. Use the preview environment and test files for checks that create or delete data.

## GitHub and account access

- [ ] Review the exact files staged for commit with `git diff --cached --name-status`. Keep `.env.example` blank. Confirm that `.env.local`, `storage/`, database backups, and the real `waves-media-config.php` are absent from the staged files.
- [ ] Scan the staged changes and Git history for secrets. Enable GitHub secret scanning and push protection where available. Rotate any credentials that appeared in Git or a publicly served directory.
- [ ] Verify in a private browser window that the new Waves admin password works and the old example password is rejected. Remove the old fallback from any deployment environment that still has it.
- [ ] Enable multifactor authentication on the GitHub, Vercel, Neon, and HostGator accounts. Review who has access to each service and remove accounts that no longer need access.

## Vercel and the admin dashboard

- [ ] Set the Neon URL, HostGator media secret, and any session secret as server-side environment variables for the intended environment. Mark secret values as Sensitive where available. Keep the migration connection string with the operator who runs migrations.
- [ ] Use separate preview and production databases and media storage. Protect Vercel previews with Vercel Authentication where available.
- [ ] In a signed-out browser, open a protected editor URL. Confirm it redirects to login. Verify that a signed-out upload authorization request gets HTTP 401. Confirm a signed-in admin can save changes and upload media.
- [ ] Inspect the production session cookie in DevTools. Check `Secure`, `HttpOnly`, and `SameSite=Lax`. Sign out and confirm that the editor requires a new sign-in.
- [ ] Review security alerts for the production dependencies. On preview, verify that failures show a short error and that logs omit credentials, cookies, upload grants, and private configuration values.

## Neon

- [ ] Use the provider's TLS connection settings for the intended production branch. Use the restricted runtime role for normal application reads and writes and reserve schema privileges for the migration role.
- [ ] In preview, publish a small edit, refresh the public page, and verify that the edit persists after a redeploy. Confirm the preview write appears only in the preview database.
- [ ] Confirm backup retention and practice restoring data to a separate database. Keep any local exports outside Git and outside the public web root.

## HostGator media

- [ ] Confirm that `media.professionalwaves.com` points to HostGator over HTTPS and serves the expected `waves-media.php` and `uploads/`. Use that HTTPS origin in `HOSTGATOR_MEDIA_ORIGIN`.
- [ ] In cPanel File Manager, inspect the media domain's document root and any other active web roots used by Waves. Confirm `.env.local`, `.git/`, private config, database dumps, and dashboard storage are outside each public document root. Earlier cPanel screenshots showed `.env.local`, `.git/`, and `storage/` in `public_html`. Confirm their current placement and rotate credentials if any were served publicly.
- [ ] Keep the real `waves-media-config.php` readable by the PHP account and outside all web roots. Use a unique 64-character hexadecimal media secret for each environment and match it with its Vercel setting. Allow only the exact dashboard origins for that environment and remove localhost when local testing is finished.
- [ ] Confirm the media endpoint returns HTTP 405 with `Use POST.` when opened in a browser. On preview, verify that uploads without a grant or from an unlisted origin are denied. Confirm a valid JPEG and MP4 land in the expected section folders and load on the public page.
- [ ] Confirm the deployed `uploads/.htaccess` disables directory listings and script execution. A generated media URL should load. The folder URL and a harmless test text file inside it should be denied. Remove the marker afterward.
- [ ] In preview, verify that cleanup preserves media referenced by the current content or saved revisions. Maintain a separate media backup.

## DNS cutover and final checks

- [ ] Record the existing DNS settings. Keep mail records and unrelated subdomains in place. Apply only the website records Vercel gives you, and keep the media subdomain pointed to HostGator.
- [ ] After switching DNS, verify HTTPS on the chosen website hostname and the media hostname. Verify any expected `www` redirect and check that inbound and outbound mail still work.
- [ ] From a signed-out browser, check the landing page and open an existing image and a Works video. From a signed-in browser, upload and publish a small test file, verify that it appears publicly, then restore the original content.

## References

- [GitHub guidance on exposed credentials and repository history](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository)
- [Vercel sensitive environment variables](https://vercel.com/docs/environment-variables/sensitive-environment-variables)
- [Vercel deployment protection](https://vercel.com/docs/deployment-protection)
- [Vercel custom domains](https://vercel.com/docs/domains/working-with-domains/add-a-domain)
- [Apache guidance on protecting server files](https://httpd.apache.org/docs/2.4/misc/security_tips.html)
- [Waves deployment instructions](README.md)
