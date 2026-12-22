# When something goes wrong

Everything here is done in a browser. No commands are needed.

## The app is broken after an update
1. Open the repository's pull requests, "Closed", and open the last merged one.
2. Press **Revert**, then **Create pull request**; merge it when the checks are green. The old version is published again
   in about 5 minutes. Phones take it the next time the app is opened twice.

## The server is broken after an update
1. Cloudflare dashboard → Workers → `jund-notes-ai` → **Deployments**.
2. On the last good one choose **Rollback**. It works within a minute. People's notes are not touched.
3. Then revert the change on GitHub as above, or the next deploy brings the fault back.

## AI cost or misuse
1. The owner's page in the app → the AI meter → the brake (stops Cloudflare's AI beyond the free allowance).
2. For Claude: Anthropic console → lower the monthly limit, or delete the key. The app goes on with the free AI.
3. For Groq and Gemini: delete the key in their console.

## A key was seen by someone
1. Delete it where it was made (Anthropic, Groq, Google, Cloudflare) and make a new one.
2. Put the new one in GitHub: Settings → Secrets and variables → Actions, under the same name.
3. Actions → "Deploy the app's server" → **Run workflow**.

## A person lost notes
- On the phone: Me → Backup → Restore, if they have a backup file.
- Signed in: sign in again; their notes come back from their own space.
- Not signed in and no backup: the notes were only on that phone, and cannot be brought back.

## The Android signing key
It is in GitHub secrets, and must also be kept in a safe place offline. Without it, no update can be installed over the
present app.
