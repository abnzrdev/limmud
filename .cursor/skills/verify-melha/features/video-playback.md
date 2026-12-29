# Video playback

Video playback lets a user play the selected local lesson in the Melha study workspace.

## Sub-features

- `video-load` loads the selected lesson into the player.
- `video-play` starts playback so the media element is not paused.
- `video-progress` advances `currentTime` while the lesson plays.

## How to get to it (user POV)

- Open `Melha Verify Course`.
- Select `Intro`.
- Use the player controls to play.

## Driving it with control-melha

Preconditions:

- The study workspace is open on `Intro`.
- A `video` element exists in the window.

- **Confirm source.** Run `node .cursor/skills/verify-melha/scripts/control-melha.mjs eval --js "Boolean(document.querySelector('video'))"`. The value is `true`.
- **Play.** Click the player play control, or run `eval` that calls `document.querySelector('video').play()`. Then wait until `eval --js "document.querySelector('video').currentTime > 0.2"` is true.
- **Proof.** Capture a screenshot while playback is underway and record `currentTime` in `artifacts/video-playback/`.

## Gotchas

- Autoplay may be blocked. Start playback explicitly.
- A loaded first frame is not playback proof. Require `paused === false` or an advancing `currentTime`.
- The fixture is a generated H.264 MP4. Codec failure is a verification failure, not a skip.
