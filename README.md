# Taiyaki Hop

This project is just for me to experiment using AI through a whole workflow from ideation, planning to implementation.

## Play locally

1. Unzip **Taiyaki-Hop.zip**. On Windows, right-click and choose **Extract All**. On Mac, double-click the ZIP.
2. Open the extracted folder, then open **dist**.
3. Double-click **taiyaki.html** to open it in your browser. Select **Start**.

No installation, internet connection, or terminal is needed.

Tap, left-click, or press **Space** to jump. Fly between the paws and stay off the ground. Select **Start Over** to try again.

The speaker button mutes everything. The music note switches just the background music on or off. Music pauses between rounds and resumes when you play again.

## Optional embedded preview

If you have Python 3, open a terminal in the folder containing this README and run the command for your system.

- **Windows** — `py -3 -m http.server 5173 --bind 127.0.0.1 --directory dist`
- **Mac or Linux** — `python3 -m http.server 5173 --bind 127.0.0.1 --directory dist`

Open [the embedded preview](http://127.0.0.1:5173/demo.html) in your browser. Leave the terminal open while testing. Press **Ctrl+C** there to stop the server.

For source code, build instructions, and tests, see [DEVELOPMENT.md](DEVELOPMENT.md).

## Update the existing Wix game

1. In the Wix editor, select the existing game embed and choose **Enter Code** or **Edit Code**. Save a copy of the previous HTML.
2. Open `dist/taiyaki.html` in a plain text editor. Copy all the code and replace the old embed contents. Keep the embed set to HTML code.
3. Apply the change and publish. On the live site, press Expand on the start or game-over screen. Test returning, rotating the phone, and tapping to resume.

The game requests native fullscreen first. When unavailable, it opens the Wix-hosted game in a separate tab. If a social app blocks new tabs, open the site in Safari or Chrome. In a portrait full-page view, use the lower-right rotate button if the browser stays upright. Tap it again to restore portrait. This changes only the game. Wix controls the inline frame size.
