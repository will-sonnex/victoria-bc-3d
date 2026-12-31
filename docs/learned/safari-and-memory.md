# Safari and memory

A page on an iPad that takes too much memory is ended. Safari may load it again by itself, or say "A problem repeatedly occurred"; your page isn't told. **Most games never get there.** This page is for those that do: a large 3D world that loads and drops pieces as one moves. [ipad-games.md](ipad-games.md) has what every game needs.


## It isn't what you hold, it's what you leave behind

- **What has lived for a while is cleared up last.** *Seen in the engine's own log:* it looks at new things often and at old ones rarely. Our town comes in squares of 400 m, each kept for as long as one is near it, so each one was "old" by the time it went. *Measured:* driving about left some 2 MB of rubbish for every square.
- **Hand big arrays back yourself.** The moment an array has been copied to the graphics card, `array.buffer.transfer(0)` gives its memory back (in newer Safaris, so look whether `transfer` is there). It empties everything that uses that buffer, so only do it with what you can fetch or make again: when the graphics get lost, it has to be sent once more. Afterwards nothing may still read it: we test that by letting squares come and go, and fail if something is left, or was handed back too early.
- **If you have very many small things, don't make an object for each.** *Measured:* one for each wall, tree and bit of ground was half of our rubbish. Now they're rows of numbers in a few big arrays, which the next square uses again.
- *Measured on a computer:* **a plain reload keeps the old page beside the new one** for a while: twice the memory, just when a game begins. So our restarts go over a tiny page, `turn.html`, and straight back. It's sent with `Cross-Origin-Opener-Policy: same-origin`, also when a service worker answers for it, and the game's page is sent without. That makes Safari begin a new process, so the old one's memory should be given back. We haven't been able to weigh this on an iPad.

## The graphics

- **Dots (pixels) cost memory, not only time.** By our own sums, up to 44 bytes for each, with smooth edges (four samples): on an iPad of 1180 x 820 points 43 MB at a pixel ratio of 1, 96 MB at 1.5, and 170 MB at 2.
- **An iPad takes the graphics away now and then** (`webglcontextlost`). In our game it was mostly while another app was in front. Call `preventDefault()` on that event, or they don't come back (three.js does it for you). Then everything has to be sent again. What was painted into a canvas may be gone too: our signposts came back black. Keep what you need to paint it again, and perhaps go down a step in quality.
- **Ask for less after a bad end.** The game leaves a note on the device while someone plays. If it's still there at the next start, the iPad may have cut the game off (or its battery was empty). After two of those in five days ours loads less of the town.

## Finding out

- What you count up yourself, of arrays and pictures, is far too low. Weigh the process from outside: with Safari's Web Inspector or Activity Monitor on a Mac, or `/proc/<pid>/smaps_rollup` on Linux.
- **Without a Mac:** WebKitGTK is a port of Safari's engine to Linux, and can be steered by a program. With `JSC_logGC=1` it says each time it clears up. Its graphics and its limits are others, so it says nothing about speed, nor about when an iPad gives up. Weigh it while the game stands still and its workers are stopped, or the number jumps about.
- **Then a real iPad all the same.** We can't tell you what Safari's limit is. We only know pages that lived and pages that died.
