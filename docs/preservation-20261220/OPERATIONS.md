# Hosting, recovery and cleanup

## Deployment boundary

Everything here is local. The server configuration, main branch, live URL, database, email configuration and Android release were left in place. Do not activate Realtime simply by publishing the client. Follow [staging checks](REALTIME.md) first.

**Vercel** — Tested the local PHP build, generated manifest, asset paths, session routes, API bridge, existing APK checksum gate and web regression suite. The build targets vercel-php@0.9.0 and Node 22.x, retains the front controller, and adds the optional live.js bundle of 225,080 bytes before HTTP compression. The script is requested only for the opt-in signed-in layout with the supported key. Both vercel and supabase dependency trees must be installed for the local bundle. The released APK still contains the previous mobile code. A hosted preview, CDN caches, upload timeouts, production keys and runtime limits must be checked on an approved deployment.

### Future Azure checklist

- [ ] Use a separate staging slot, supported Linux PHP runtime, HTTPS only and the same Supabase project separation as test versus live. Local syntax/runtime checks used XAMPP PHP 8.2.12. Confirm OpenSSL, cURL, JSON, multibyte support and outbound HTTPS. Follow [Microsoft's PHP configuration guide](https://learn.microsoft.com/en-us/azure/app-service/configure-language-php).
- [ ] Build the current distribution in CI using locked dependencies and a verified Android artifact. Include the existing PHP templates. Deploy only reviewed output. Keep configuration, logs, sources, backups and private media outside the public root. Use protected GitHub environments and a reviewed deployment identity. Do not let an untrusted branch receive secrets.
- [ ] Replicate the generated route rules in the App Service web server. Serve only allowlisted assets, manifest, APK and digest publicly. Send application requests to api/index.php preserving the original path, query, body, method and authorization. Deny direct access to internal PHP sources and private directories. Verify 404 and non-GET routing.
- [ ] Configure APP_KEY securely and keep it stable across instances. Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY per environment. Keep privileged keys in the backend. Leave APP_LOCAL_TEST off. Only enable MG_LIVE_UPDATES after authorized staging. Configure trusted TLS termination so PHP sees HTTPS. Check Secure, HttpOnly and SameSite cookies, redirects, CSRF and session renewal. Do not trust arbitrary forwarded headers.
- [ ] Test the staging origin in authorized API origins, Auth redirect URLs and any restricted map keys. Confirm generated certificate URLs, historical QR links, public base URL, verification emails, recovery links, private images, geolocation, uploads and any allowed WSS endpoint. Retain the existing domain until an approved switch.
- [ ] Smoke-test login, reports, analytics, file downloads and logout for all roles. Compare latency, errors and permissions before swapping a slot. Retain the previous slot and URL so a failed deployment can be reversed. No Azure resources or GitHub workflow were created.

### Flutter releases

Android source checks do not update the installed APK. The existing release must be tested against the staged API before rollout. A future signed release should use the existing signing identity and approved versioning. Confirm camera and gallery permissions, offline drafts, upload interrupts, background and foreground, token renewal and account switching on physical hardware. Verify both new and old client requests against the same test project.

[Shorebird Code Push](https://docs.shorebird.dev/code-push/) is an optional future evaluation. Existing ordinary installs need a compatible base release first. Use it only for supported changes to a matching baseline after a signed internal rollout, patch and rollback trial. Plan new store releases for native changes, permissions, native plugins, launcher icons, engine and SDK changes. Verify asset support for the selected version and current plan pricing before adoption. No OTA SDK, paid service, native signing change or APK rebuild was introduced.

## Disk review

Measured logical file totals in MiB. Nested rows overlap. The first scan after the backup measured 3,008.62 MiB. A later scan before final packaging measured 3,385.38 MiB. Browser profiles and test captures account for most of the increase. These are workspace sizes, not hosted usage.

| Area | MiB | Decision |
|---|---:|---|
| tmp | 776.49 | Review per-run browser profiles and caches after closing Chrome. Keep evidence, recovery material and scripts still in use. |
| tmp/php-equivalence and tmp/map-layout | 570.61 and 205.88 | Included in tmp. Retain documentation ZIP. Remove only identified disposable test profiles later. |
| mobile/flutter_app/build | 633.44 | Regenerable build cache. Only clear when prepared to pay the next build cost. |
| mobile/flutter_app/dist | 268.14 | Keep signed distribution and metadata. Required by the web build. |
| supabase/node_modules and vercel/node_modules | 438.95 and 345.19 | Installed dependencies. Keep until a locked reinstall is tested. |
| supabase/functions/api/node_modules | 96.78 | Baseline development dependencies. Keep. |
| backups | 410.82 | Retain, secure and exclude from deployments. |
| public/assets/img | 27.09 | Baseline includes 18.55 MiB of guide images. Keep original scientific assets. |
| supabase/web/dist and vercel/dist | 27.92 and 85.96 | Baseline generated outputs. Rebuild with their own tools, never delete the entire Vercel directory. |
| Git | 47.42 | Keep history and rollback references. |

The 55.04 MiB tmp/php-equivalence/post-verification/web-release.zip was byte-identical by SHA-256 to backups/php-frontend-verified-2026-12-15/web-release.zip. The temporary copy is a candidate after checking any local scripts that expect that path. The archive scan excluded dependency trees. No user data, cache, recovery copy or tracked file was deleted for cleanup. Existing ignore rules already cover the run folders, dumps, secrets and build outputs. No blanket cleanup or ignore change was necessary.

## Rollback

Work on an isolated copy. Base commit 3bc61cd alone omits prior local edits. The verified local base.bundle captures Git history and source.zip captures the then-present tracked and nonignored files, including local changes. Review status.txt and preexisting.patch to account for intentional missing files. Restore the ZIP to a fresh empty directory, never over the working folder. Keep project configuration and credentials separate. Recover ignored assets and tools from their own secure backups. Rebuild and rerun tests. These source checkpoints are not database or object backups.

For a clean Git checkout, revert only this series in reverse order, starting with the documentation commit if necessary, then 6983b3a, 25d396d and 570197a. Avoid resetting or cleaning the original working tree. If reverting implementation while retaining the review documentation, keep the SQL test paired with the SQL files or remove both in the isolated copy. No database rollback is needed for this local work.
