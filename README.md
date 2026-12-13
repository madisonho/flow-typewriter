<div align="center">

# Flow Typewriter

A writing page that works like a typewriter: no backspace, no delete, only forward. Made to get past writer's block and write without second-guessing.

[![MIT](https://img.shields.io/badge/license-MIT-191919?style=flat-square)](LICENSE)
[![html: no build step](https://img.shields.io/badge/html-no%20build%20step-191919?style=flat-square)](index.html)
[![Live site](https://img.shields.io/badge/live-typewriter--murex.vercel.app-191919?style=flat-square&logo=vercel&logoColor=white)](https://typewriter-murex.vercel.app)

**Made by [@madsinmaking](https://www.instagram.com/madsinmaking/) on Instagram →**

<a href="https://www.instagram.com/madsinmaking/"><img src="docs/instagram.svg" height="28" alt="Instagram @madsinmaking"></a>

### [▶ Try it live](https://typewriter-murex.vercel.app)

<a href="https://typewriter-murex.vercel.app"><img src="docs/screenshot.jpg" width="720" alt="Flow Typewriter"></a>

</div>

## What it does

- **No backspace, no delete, no undo, no arrow keys, no pasting.** What's typed is typed.
- **Typewriter sounds** for every key, the space bar, and the carriage return, plus a soft chime when you run a line out to the margin (synthesised in the browser, no audio files). Click **♪ Sound** to switch the typing click-clack and the chime on or off separately; the sounds of loading a sheet always play.
- **Fixed 60-column carriage.** A return within the last 8 columns earns the chime (short lines return quietly); at the edge the carriage returns by itself and carries a half-typed word down.
- **The paper moves, not the cursor.** The line you're typing stays on the metal guide bar and the sheet rolls up.
- **The machine under the paper.** A type guide frames each letter as it lands, the ribbon runs through it, and a typebar swings up from the fan below on every keystroke. The carriage slides one space left per letter and glides back on return.
- **Loading a sheet.** Each new sheet is dropped in behind the platen, wound up with the knob (ratchet clicks), and the carriage is pushed over to the right margin before you can type.
- **Vintage paper and uneven ink**, with each letter struck a little lighter, heavier or crooked.
- **Sheets.** Your writing autosaves in the browser. Click the pencil by the title to name a sheet (the only thing you can edit). "+ New sheet" feeds a fresh page, "Sheets" lists past ones, "Save .txt" (or Cmd/Ctrl+S) downloads the current one.

## Run your own copy

1. **Get the code.** Clone it:

   ```bash
   git clone https://github.com/madisonho/flow-typewriter.git
   ```

   Or click the green **Code** button above, choose **Download ZIP**, and unzip it.

2. **Open it.** Double-click `index.html`. It opens in your browser, with no install or server needed. (The fonts load from Google Fonts, so be online the first time.)

3. **Put it online (optional).** Import the repo on [Vercel](https://vercel.com/new) or any static host. There's no build step, so the default settings work.

## Files

- `index.html` page layout
- `style.css` desk, paper and type styling
- `app.js` typing rules, sounds, saving
- `paper-tile.jpg` the aged paper texture

## Credits

- Fonts from [Google Fonts](https://fonts.google.com) (Special Elite, Courier Prime, EB Garamond).
- Typewriter sounds are made in the browser as you type. There are no audio files.

## License

[MIT](LICENSE). Made by [@madsinmaking](https://www.instagram.com/madsinmaking/). If you post something made with this, please tag so that I can see!
