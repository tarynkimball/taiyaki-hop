# Taiyaki Hop on Wix

The shared board needs two private CMS collections and two backend files. The game can still run if the board is offline. The repository ships with score writes switched off. No changes take effect on the site until the site owner installs and publishes them.

## Before starting

1. Save the existing embed HTML in a plain text file and keep a copy of any existing backend files. Check for unrelated unpublished edits. Publishing in Wix may release other changes too.
2. Use a test page first. A page hidden from navigation is still public. Use a duplicate site for full isolation if needed. A duplicate has different URLs, so update the addresses below and rebuild before testing there.
3. Check the CMS usage in your dashboard. [Wix's free-site quotas](https://dev.wix.com/docs/develop-websites/articles/coding-with-velo/premium-plans/using-velo-with-a-free-wix-site) list 1,000 items, 60 backend requests, 1,000 data reads and 60 data writes per minute across a standard free site. Scores, temporary records and other collections share capacity. A burst of traffic can temporarily disable scoring. Check the actual dashboard before release.

## 1. Create private storage

In the Wix editor, open **CMS** and create two **multiple-item** collections from scratch. Use the exact collection IDs below. Check field **keys**, including capitalization, even if Wix chooses different display labels.

| Collection ID | Field key | Field type | Purpose |
| --- | --- | --- | --- |
| TaiyakiScores | initials | Text | Three letters |
| TaiyakiScores | score | Number | Points |
| TaiyakiScores | hidden | Boolean | Checked means removed from public results |
| TaiyakiGuards | No custom fields | System fields only | Rate limits and deletion markers |

Wix supplies the ID, creation date and update date automatically. Leave Title optional and do not add required fields. If Sandbox is enabled, verify these settings in the **Live** collections.

For **both** collections, open **Permissions & privacy** and select **Advanced**. Keep view, add, update and delete limited to Admin. Clear permissions for everyone else, including members and item creators. Check collaborator roles too. Save and reopen the settings to confirm. Do not attach a public dataset. [Wix collection permissions](https://support.wix.com/en/article/cms-changing-your-collection-permissions) apply even when no page displays the data.

## 2. Install Velo in read-only mode

1. Turn on **Dev Mode / Velo** or open the editor's Code panel. Find **Backend**. Use backend JavaScript files, not page code or public web modules.
2. Create or open **http-functions.js**. Copy [the HTTP functions](wix/backend/http-functions.js) into it. Keep `writesEnabled = false`.
3. Create or open **data.js** and add [the deletion hook](wix/backend/data.js). It records the ID before a CMS deletion. If either file already contains code, merge the imports and functions. Preserve existing functions and avoid duplicate imports or hook names.
4. Check that the editor shows no errors. The code uses Wix Data, Wix HTTP Functions and Node's built-in crypto module. No API keys or site secrets go in the embed.
5. The configured endpoint is `https://localkonbini.wixsite.com/localkonbini/_functions/taiyaki`. The browser origin allowed in the backend is `https://localkonbini-wixsite-com.filesusr.com`. Both game views used this origin in Chrome with a locally substituted build. For another site, update `leaderboardURL` in [the Wix client](src/wix-scores.js) and `gameOrigin` in the backend. Verify the actual Origin request header in both views. Never allow a wildcard or the literal origin `null`.

## 3. Test reads before accepting scores

1. Use [dist/taiyaki-wix.html](dist/taiyaki-wix.html). To rebuild it after edits run `node build.mjs --wix`. The file named `taiyaki.html` is for local development only.
2. Open the Wix HTML in a plain text editor and copy **all** the code. On the test page add an **Embed HTML** element, choose **Enter Code**, paste the HTML and apply. Keep the existing game page unchanged.
3. With owner approval, publish the test page and backend. Editor Preview alone cannot verify the published HTTP functions.
4. Open the published test page while signed out. The trophy should become available and display **Read-only** with an empty board. Play a round. There should be no initials prompt or CMS writes.
5. Test **Expand** on a phone where native fullscreen is unavailable. Check the separate tab as well as the embedded game. In browser developer tools, Network should show a successful GET ending in `/_functions/taiyaki` from both views. A direct address-bar visit may return 403 because it lacks the game origin.
6. If the trophy stays offline, check the published URL, collection IDs, Wix logs and request Origin. A 403 suggests an origin mismatch, a 404 suggests the wrong URL or unpublished code, and a 503 can indicate a CMS problem. Stop here until reads work in both views.

## 4. Test writes and moderation

After the read checks pass and the owner approves, change only the backend setting to `const writesEnabled = true;` and publish the backend again. Refresh the game.

- Score at least one point, save three letters, then open the board on another device. Check that the same row appears after refresh. The Network panel should show a successful POST and, when needed, a 204 OPTIONS preflight.
- Check two equal scores and two players competing for tenth. The earlier server creation time wins ties, with item ID breaking identical timestamps. Identical initials are allowed. A score tied with tenth cannot displace it.
- All three-letter combinations are accepted. The site owner decides which entries to hide or delete in the CMS. Verify the private collections still deny direct visitor access. The public response contains initials, points, a highlight position and write availability.
- Turn off connectivity before finishing a round. Check that the game still works and no new entry is offered. Separately, disconnect **after** the initials prompt opens and press Save. Reconnect in the same browser within 20 minutes. Check that only one row appears, even after a reload. A browser can partition storage between the embed and the separate tab. Reopen the same view for pending saves. Confirmed results are shared.
- In **CMS → TaiyakiScores → Live**, find the exact row using initials, score and creation date. Check **hidden** and save. Reopen the board to verify removal. Uncheck to undo. For permanent deletion, delete just that row with the hook installed. [Wix runs beforeRemove for CMS deletion](https://dev.wix.com/docs/velo/events-service-plugins/data/hooks/wix-data-hooks/before-remove). Confirm a matching ID appears in TaiyakiGuards. Do not clear that collection, bypass hooks or bulk-replace data. Test a lost confirmation followed by removal and retry. The entry must remain absent.
- One valid submission attempt per IP per five-second time bucket is allowed. Players sharing a connection may see queued saves. The browser retries temporary failures for up to 20 minutes from the first attempt. Closing a tab with storage blocked loses queued saves. The server rechecks rank, validates three letters and accepts whole scores from 1 through 999999. A client-reported score cannot prove a game was played. Browser origin checks do not authenticate players.
- Old displaced scores and guard records are cleaned on later submissions after 21 minutes. Hidden entries remain for review. Monitor capacity, and remove only identified test rows.

## 5. Release or roll back

After the owner approves release, replace just the existing game embed with the tested Wix HTML. Publish and repeat the phone-to-desktop test. Verify music, chimes, rotation, replay and scrolling at the smallest embed size.

To stop accepting scores, set `writesEnabled` back to false and publish. To restore the previous game, paste the saved HTML back into the original embed, apply and publish. Keep both private collections and the deletion hook intact. Pending clients can still retry until their original deadline. Leave writes off for at least 20 minutes if those attempts should expire.
