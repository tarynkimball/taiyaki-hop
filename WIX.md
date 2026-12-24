# Taiyaki Hop · Wix setup guide

**For the owner of [Local Konbini](https://localkonbini.wixsite.com/localkonbini)**

This guide connects the game to one shared Top 10. Visitors can play without signing in. Scores live in your Wix CMS. You decide which entries to remove.

**Start with writes disabled.** The supplied backend lets you test the connection before accepting scores. The game has passed browser tests with simulated server responses. Your published Wix backend still needs the checks below.

## What goes where

Extract the ZIP first. Use a computer with access to the Wix editor, CMS, backend code and publishing. You need no terminal, external database, API key or separate hosting account for the supplied Local Konbini build.

| File | Destination | What it does |
| --- | --- | --- |
| [wix/backend/http-functions.js](wix/backend/http-functions.js) | Velo → Backend → http-functions.js | Reads the Top 10 and checks score submissions |
| [wix/backend/data.js](wix/backend/data.js) | Velo → Backend → data.js | Records a deleted run's ID so automatic retries cannot restore it |
| [dist/taiyaki-wix.html](dist/taiyaki-wix.html) | The game's Embed HTML element | Includes the complete game, artwork, audio and shared scoreboard |

In the owner ZIP, the **Copy into Wix** folder contains identical plain-text copies of these three files. Open each copy in a text editor, select all with Ctrl+A or Command+A and copy with Ctrl+C or Command+C. Copy only the contents. The HTML file is about 4 MB and contains long lines of encoded artwork and sound. This is expected.

If working from the GitHub branch instead, download the repository ZIP and extract it. GitHub may truncate the large HTML preview. Use the file on disk. **Use taiyaki-wix.html.** The similarly named taiyaki.html keeps scores in one browser.

## 1. Protect the current game

1. In Wix, open Local Konbini and choose **Edit Site**. Select the current game → **Edit Code** or **Enter Code**. Save its entire contents to a separate text file labeled with today's date. Record the element size and position on desktop and mobile.
2. Save copies of any existing backend files with the same names as the supplied files. Check for other unpublished edits. Publishing the site may release other changes too.
3. Create a blank test page on the same site. Leave the existing game alone until Step 7. A page hidden from the menu is still public. The backend and Live collections are shared across this site. If you require a fully isolated duplicate site, see **Changing sites** below before continuing.
4. Open **Dev Mode → Turn on Dev Mode** in the classic Wix Editor. In Wix Studio, open **Code** in the left sidebar and enable coding if prompted. Menu labels can vary by editor.

Check the site's remaining CMS capacity. [Wix's standard free-site limits](https://dev.wix.com/docs/develop-websites/articles/coding-with-velo/premium-plans/using-velo-with-a-free-wix-site) list 1,000 stored items across the site, 60 backend requests per minute, 1,000 data reads per minute and 60 writes per minute. Other collections and temporary records count too. One submission can use multiple operations. Check your dashboard for the limits that apply to this site.

## 2. Create two private CMS collections

Open **CMS**. Add CMS to the site if prompted. Choose **Create Collection → Start from scratch → Next**. Choose a multiple-item collection. Create each collection below separately. Use the exact names as collection IDs, including capitals. Verify the ID before saving.

### TaiyakiScores

Choose **+ Add Field** for each row below. Check the field key or field ID. This is the value the backend reads, and it can differ from the visible label.

| Display label | Exact field key | Wix field type | Setting |
| --- | --- | --- | --- |
| Initials | initials | Text | Leave empty |
| Score | score | Number | Leave empty |
| Hidden | hidden | Boolean | Unchecked by default |

The backend sets all three fields when a player saves. Leave any default Title field optional. Wix provides the system ID, creation date and update date. Do not create extra fields for timestamps or run IDs. Leave the collection empty for the first check.

### TaiyakiGuards

Create this as a second multiple-item collection. Leave its default system fields intact. It needs **no custom fields**. It stores temporary submission limits and deletion markers. Leave Title optional. Do not add test rows by hand.

### Lock down both collections

For each collection, choose **More Actions → Permissions & privacy → Advanced**. Use the following settings for **both** collections.

| Role | View | Add | Update | Delete |
| --- | --- | --- | --- | --- |
| Admin | Yes | Yes | Yes | Yes |
| Everyone, members and item creators | No | No | No | No |
| Other selectable collaborator roles | No | No | No | No |

Save, reopen and check all four columns. Administrators retain full access. Review any custom collaborator roles. If Sandbox is enabled, confirm the fields and permissions in **Live**. Avoid connecting a page dataset or public form. The backend reads and writes the private collections for the game. See [Wix's collection permission instructions](https://support.wix.com/en/article/cms-changing-your-collection-permissions).

## 3. Install the two Velo files

### A. HTTP functions

1. In the code sidebar, open **Public & Backend** or **Backend**. If **http-functions.js** exists, open it. Otherwise choose **+** beside Backend → **Expose site API**. Wix creates the file. See [Wix's HTTP function instructions](https://dev.wix.com/docs/develop-websites/articles/coding-with-velo/integrations/exposing-services/write-an-http-function).
2. In a newly generated file, replace the sample code with the complete contents of **http-functions.js** from the package. For an existing file, keep its unrelated code and combine imports only once. If you already have a function named get_taiyaki, post_taiyaki or options_taiyaki, have the maintainer reconcile it before publishing.
3. Keep this line exactly as supplied for the first publication.

```js
const writesEnabled = false;
```

### B. Deletion hook

1. In the **Databases** section of the code sidebar, hover over **TaiyakiScores**. Select **More Actions (…) → Add/Remove Hooks**. Choose **beforeRemove** and then **Add & Edit Code**. Wix opens **Backend → data.js**. See [Wix's data hook instructions](https://dev.wix.com/docs/develop-websites/articles/databases/wix-data/hooks/using-data-hooks).
2. Replace only the generated placeholder for this hook with the supplied implementation in **data.js**. In a new file containing only the template, replace the whole file. Keep any existing hooks and include the wix-data import only once. There should be exactly one exported function named **TaiyakiScores_beforeRemove**.
3. Save both files and resolve any editor errors. They belong in **Backend**. Leave page code, masterPage.js, public scripts and web modules alone. The files use Wix Data, Wix HTTP Functions and Node's built-in crypto module.

### Check the two addresses

The supplied files already target Local Konbini. The two addresses have different jobs.

| Setting | Expected value |
| --- | --- |
| Game request destination | `https://localkonbini.wixsite.com/localkonbini/_functions/taiyaki` |
| Allowed game origin in http-functions.js | `https://localkonbini-wixsite-com.filesusr.com` |

The origin is the address Wix uses to serve the embedded HTML. Both the embed and the fallback tab sent that origin during Chrome testing with the new game temporarily substituted. Confirm it on the published test page. Never use a wildcard or allow the literal origin `null`.

## 4. Publish a read-only test

1. On the blank test page, choose **Add Elements → Embed Code → Popular Embeds → Embed HTML**. Choose **Enter Code**, select **Code** and paste all of **taiyaki-wix.html**. Choose **Apply** or **Update**. See [Wix's embed instructions](https://support.wix.com/en/article/wix-editor-embedding-a-site-or-a-widget).
2. Size the element for desktop and mobile. Check the smallest mobile view at about 344 × 172 pixels. Give the embed an accessible title such as Taiyaki Hop.
3. Save and publish when ready. This publishes the backend as well. Editor Preview and opening the HTML directly on your computer cannot verify the published connection.
4. Open the published test page in a private browser window while signed out. Wait for the trophy to become available. Select it. **Expected result** — an empty Top 10 with a **Read-only** message. Finish a round with a point. No initials prompt or score write should occur.
5. Try **Expand** on a phone. Where native fullscreen is supported, check it and return. On a browser where the game opens in a separate tab, check the trophy in that tab too. If a social app blocks the tab, open the page in Safari or Chrome.

**Stop here if either game view stays offline.** Work through the troubleshooting table. Keep both collections private.

## 5. Enable saves and test across devices

Once both views pass, open **Backend → http-functions.js**. Change just the switch below, save and publish again. This enables saves across this site's endpoint. You do not need to paste the game again.

```js
const writesEnabled = true;
```

Reload the published test page. Use a few identifiable test runs. Record the initials, score, time and CMS item ID so you can remove just those rows later.

| Check | Expected result |
| --- | --- |
| Finish with zero points | No initials prompt |
| Earn one point on an empty board | Three letter selectors appear. Choose letters and select Save Score. Only the new row is teal. |
| Refresh and open the trophy on a second device | Both devices show the same saved score. Confirm the row in Live → TaiyakiScores. |
| Save the same initials and score twice | Two distinct rows appear, earlier submission first. Only the new one is highlighted. |
| Fill ten spots and tie tenth | No prompt for a tie with tenth. A higher score can displace the last row. |
| Two people compete for tenth | Refresh both boards. Both should show the same Top 10. A delayed submission may lose its place. |
| Lose connectivity before the round ends | Gameplay and Start Over work. No new offline score prompt appears. |
| Lose connectivity after the initials prompt opens | Press Save, then reconnect within 20 minutes in the same browser view. The queued run should appear once, even after a reload. An active round should continue uninterrupted. |
| Play in the phone's separate tab | Verify that a new score appears on a laptop after reopening its trophy. |

A browser may keep different local storage for the embedded view and the separate tab. Reopen the same view for a pending save. Confirmed scores are shared. With storage blocked, leave the tab open. Retries expire 20 minutes after the first attempt, including time spent away. Reloading does not extend the deadline.

## 6. Moderate individual scores

All three-letter A–Z combinations are accepted. The site owner decides which entries to remove. No moderation controls appear in the game.

1. Open **CMS → TaiyakiScores → Live**. If you see only one collection view, use the published collection. Show the system ID and creation date columns if needed. Identify the row by ID, initials, points and time. Multiple people can have identical initials and scores.
2. **Hide temporarily** by checking the row's **Hidden** field. Save and reopen the trophy. Uncheck to restore the row if it still qualifies.
3. **Delete permanently** by selecting just that row, choosing **Delete** and confirming. With the hook installed, a marker with the same ID appears in **TaiyakiGuards**. Check that the score stays absent after refresh. [Wix runs beforeRemove for individual CMS deletions](https://dev.wix.com/docs/velo/events-service-plugins/data/hooks/wix-data-hooks/before-remove).
4. Before release, test hiding and deleting an identified test score. If the deletion marker is missing, use **Hidden** for moderation until the hook is fixed. If deletion fails, check the guard collection ID, available capacity and Wix logs.

Avoid clearing TaiyakiGuards, bulk-replacing collections or bypassing hooks. The backend removes old guards and displaced visible scores in batches on later submissions once they are over 21 minutes old. Hidden scores stay available for review. A guard with an ID starting with `r-` is a rate-limit record.

## 7. Release and rollback

**Release** — After the tests pass, remove only your identified test scores. Select the existing game embed → **Edit Code**. Replace its contents with the exact HTML from the successful test page. Keep the original placement and size. Remove the temporary page when finished and publish. Test the live game signed out on a phone and computer. Verify scoring, sound, music, restart, scrolling, rotation, fullscreen and the separate tab.

**Pause submissions** — Change writesEnabled back to false and publish. Refresh the game to confirm **Read-only**. Previously queued clients may still retry until their original deadlines. Leave writes disabled for at least 20 minutes if those pending attempts should expire.

**Restore the previous game** — Paste the saved original embed HTML back into the existing element, restore its size and publish. Check the public page in a fresh browser window. Keep the private collections and deletion hook intact. Rolling back the embed does not erase scores.

## Troubleshooting

For a quick check in desktop Chrome, open the published game page. Right-click → **Inspect → Network**. Filter for `_functions/taiyaki`, reload and select the trophy. Click a request → **Headers** to see its status and the **Origin** under Request Headers. Repeat in the separate tab if it opens. Opening the API address directly may return 403 because the address bar does not send the game's origin.

| Symptom | What to check |
| --- | --- |
| No trophy or only local scores | Confirm the full Wix HTML was pasted, applied and published. A local-only build makes no leaderboard requests. |
| Offline, 403 or a CORS error | Compare the request Origin with gameOrigin in the backend. Verify the exact Wix-hosted origin before changing it. Keep the permissions private. |
| 404 | Check the site path, the filename http-functions.js and the exported function names. Publish the backend and retry. |
| Read works but saving fails | A successful read returns GET 200. Saving normally returns POST 200 and may first show OPTIONS 204. Check writesEnabled, the guard collection and Wix logs. |
| 400, 415 or 422 | The submission format was rejected. Check that the supplied HTML and backend are the matching versions. |
| 409 or score no longer qualifies | Reopen the trophy. The board may have changed or the run may already have been removed. |
| 429 or queued score | Players on the same network may share the five-second submission limit. Leave the game open for an automatic retry. Check site quotas if this continues. |
| 503 | Writes may still be disabled. Check CMS IDs, field keys, backend errors, available capacity and published code. |
| Embed works but the separate tab fails | Confirm the phone opened the new game HTML. Compare the Origin in both views. Check popup restrictions and try a normal browser. |

If the problem continues, send the maintainer the page URL, device, browser, approximate time, affected view, request status and a screenshot of the error. Leave cookies, authorization headers and other private information out.

## Maintenance notes

The server accepts integer scores from 1 through 999999. It sorts by score, then Wix creation time, then run ID for identical timestamps. It rechecks rank on submission. Each run has a unique ID to prevent duplicate saves. Public responses contain initials, points, a highlight position and write availability. The game accepts one valid submission attempt per IP per five-second time bucket. An anonymous browser score cannot prove how the points were earned. Origin checks restrict browsers and do not authenticate individual players.

**Changing sites** — A custom domain, renamed site or duplicate can change the endpoint or origin. Ask the maintainer to verify both, update leaderboardURL in [src/wix-scores.js](src/wix-scores.js) and gameOrigin in the backend as needed, and run `node build.mjs --wix` from the full repository. Repeat the read-only test before enabling writes on the new site.
