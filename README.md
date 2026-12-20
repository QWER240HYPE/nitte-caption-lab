# Nitte Caption Lab

Turn a word-by-word transcript into readable phrases, or split long subtitles for vertical video. Check text against a local video and export plain SRT or WebVTT. Works offline without an account, API key or build step.

## Try it in one minute

1. Download the source ZIP and extract the entire folder. Open **index.html** in a current desktop browser. Keep the `src` folder beside it.
2. The fictional [café interview](examples/cafe.srt) loads automatically. Choose **Reels**. Notice how the first overlap is trimmed. Turn trimming off to compare.
3. Choose **Open SRT / VTT** to load your own UTF-8 subtitles. Add the matching video if you want playback. Video decoding depends on your browser.
4. Set your word and line limits, then list names like `Mira Rao, New Delhi` in the phrase field. Select a cue to check the preview, edit the original text or time, and press **Apply edit**. Use **Undo edit** to go back.
5. Click **Next issue** to review warnings. Choose **Save SRT** for editing software or **Save VTT** for web playback. Keep your original file.

## When the transcript has one word per cue

For example, three words timed at 0–180, 200–380 and 400–580 ms can become “Meet Mira Rao” at 0–580 ms. The first word gives the start and the final word gives the end.

Joining switches on automatically for at least three cues when 80% or more contain a single word. You can change it. A pause above 350 ms, certain sentence endings, a dash introducing a speaker, or a remaining overlap stops a join. The word selector lets you edit a source word inside a joined caption. Names stay together within a run when punctuation and gaps allow. A long protected phrase may exceed the limits.

## What to check

| Signal | What to do |
| --- | --- |
| Fast | Check speech speed or give the text more screen time. |
| Brief | Review a cue below 650 ms against the speaker. |
| Wide | Check a long word or protected phrase against the frame. |
| Overlap | Inspect simultaneous speech before enabling trimming. |

The presets are editable starting points. Reading speed counts grapheme clusters including spaces per second. Lines balance by approximate character count, so a proportional font can still clip. Splitting a longer cue estimates the internal timings, with more time for longer phrases. Timing stays inside the original boundaries unless you shift or trim it. A negative shift that would go before zero stops export.

Text must have whitespace between words for phrase splitting. The output normalizes spaces and line breaks and removes common subtitle markup. It does not transcribe audio or render styled captions into video. Use UTF-8 files under 8 MB with blank lines between cues. VTT notes, regions, cue settings, IDs and styles are discarded. Check simultaneous speakers individually. Changes live in memory until you download an export. Opening another transcript resets the settings.

## Development

Run `node --test` with Node.js 22 or newer. No package installation is required. The split and audit functions are in [layout.js](src/layout.js). The shared file format reader is in [timed-text.js](src/timed-text.js).

[Contributing](CONTRIBUTING.md) · [MIT license](LICENSE)
