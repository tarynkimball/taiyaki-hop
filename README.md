# Taiyaki Hop

**[Play Taiyaki Hop in your browser](https://tarynkimball.github.io/taiyaki-hop/)** · Scores stay in this browser.

This project is just for me to experiment using AI through a whole workflow from ideation, planning to implementation.

## Play locally

1. Unzip **Taiyaki-Hop.zip**. On Windows, right-click and choose **Extract All**. On Mac, double-click the ZIP.
2. Open the extracted folder, then open **dist**.
3. Double-click **taiyaki.html** to open it in your browser. Select **Start**.

No installation, internet connection, or terminal is needed.

Tap, left-click, or press **Space** to jump. Fly between the paws and stay off the ground. Select **Start Over** to try again.

Open the speaker icon to adjust background music and sound effects independently. Set either slider to zero to mute it. Music pauses between rounds and resumes when you play again.

## Local Top 10

Select the trophy on Start or Game Over. Score at least one point to enter your initials if there's room or you beat tenth place. Earlier entries win ties. You can use the same initials every round.

Tap or click the arrows, swipe a letter, or type three letters. Left and Right select a letter. Swipe or press Up to go backward (A to Z) and Down to go forward (A to B). Press Enter or select **Save Score**. Any three letters from A to Z are allowed. The teal row shows your new score.

Select **Play Again** to jump immediately. Close the board to return to the previous screen. Closing the initials prompt skips that score.

Scores stay in this browser for the address you use. For reliable persistence, use the local server below and open [the standalone game](http://127.0.0.1:5173/taiyaki.html). Direct file storage varies by browser. If storage is blocked, scores last only until you reload or close the game.

## Optional embedded preview

If you have Python 3, open a terminal in the folder containing this README and run the command for your system.

- **Windows** — `py -3 -m http.server 5173 --bind 127.0.0.1 --directory dist`
- **Mac or Linux** — `python3 -m http.server 5173 --bind 127.0.0.1 --directory dist`

Open [the embedded preview](http://127.0.0.1:5173/demo.html) in your browser. Leave the terminal open while testing. Press **Ctrl+C** there to stop the server.

For source code, build instructions, and tests, see [DEVELOPMENT.md](DEVELOPMENT.md).

## Wix

See [WIX.md](WIX.md) for the separate Wix build, private CMS setup and staged tests. Keep the existing embed in place until the published connection has been verified. The local HTML saves test scores in the browser and does not connect to Wix.

The game requests native fullscreen first. When unavailable, it opens the Wix-hosted game in a separate tab. If a social app blocks new tabs, open the site in Safari or Chrome. In a portrait full-page view, use the lower-right rotate button if the browser stays upright. Tap it again to restore portrait. This changes only the game. Wix controls the inline frame size.
