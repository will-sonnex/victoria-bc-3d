# Making a browser game for a child on an iPad

For the parent, and for the coding agent that builds with them. Copy it into the project, and point to it with one line in `CLAUDE.md` (or whatever your agent reads first).
It comes from one family's games (a 3D town for a child learning to read), and what only suited those has been left out, or turned into a question. So trust your own child and your own iPad over it.

*Documented* means Apple, WebKit, W3C or the host says so. *Measured* means seen once, on one iPad (A16) with one 3D game: a hint of where to look, not a limit for yours.
Anything unmarked is advice. If you have a good reason to do otherwise, do.

**Read "Ask the parent" and "Day one" now. Read the rest when you get there.** A small game may never need "Later".

## Ask the parent

Don't answer these for them, and don't build as if they were answered. One or two at a time will do, starting with the first three.

- Who is it for: how old, can they read, and what do they love? What would make them laugh?
- What is it: drawing, sums, music, a puzzle, a story, a place to walk about in? What does the child do in the first ten seconds?
- One player, or two at one iPad? Taking turns, or both touching at once?
- What happens when they get something wrong: another go, a hint, a funny answer, a lost point? Is there a clock, or a way to lose? Some children love that and some stop playing.
- Who decides how hard it is: the parent, the child, or the game by itself?
- How much help, and how soon? May the game ever do it for them?
- Words: none, read aloud, or to be read? If reading is the point, which words can the child manage?
- Sound: music, a voice, or quiet? Will others be in the room?
- Held which way: wide, tall, or both? On a phone or a computer too?
- Must it work without internet? In a car, say.
- Is it only for your family, or will others get it? That decides most of "Later".
- What would you never want in it?

## Day one

Get one small thing that can be played onto the real iPad today, and let the child try it. Everything else can wait.

- **Start plain.** One HTML page with a little JavaScript does for most games: a canvas, or ordinary page elements for cards, words and buttons. Take a library or a build step when you miss it. 3D is the dearest choice, in work and in speed.
- **Getting it onto the iPad, the quick way.** Run a small web server on the computer that others on your Wi-Fi may reach (often `--host`, or address `0.0.0.0`), and open `http://<the computer's address>:<port>` in Safari on the iPad. Opening the file itself isn't enough for most games.
- **To keep it there, put it on a web host with https.** Any host for static files will do, and several are free. *Documented:* service workers, which make a game work offline, need https; only `localhost` is let off, and your computer's address on the Wi-Fi isn't that.
- **An icon like an app's:** Share, then Add to Home Screen. *Documented:* since iPadOS 26 any site added that way opens as an app, without Safari's bars, unless you switch that off.
- **Do that before there's progress to lose.** The icon keeps its own storage, apart from Safari's, so a game begun in Safari may start empty there.
- **Sound starts with a tap.** *Documented:* a sound engine (`AudioContext`) stays silent until the player has touched something. Start it, or `resume()` it, in the handler of the first tap. If there's still nothing, look whether the iPad is on silent: that mutes `AudioContext` too, unless `navigator.audioSession.type` is `"playback"`, where that exists.
- **Save from the first day the child would mind losing it.** `localStorage` and one small object with a version number in it is enough.
- **Keep every version that worked.** Use git, and commit whenever it runs, so that a bad evening can be undone.
- **Watch the child play, and say nothing.** Where they stop, what they tap that does nothing, and what they do again and again tells you what to build next.

## Touch

- Around a game, stop what Safari does with fingers: `touch-action: none`, `-webkit-user-select: none` beside `user-select: none`, `-webkit-touch-callout: none`, `overscroll-behavior: none`. Otherwise a long press selects things and a swipe scrolls. Leave them off any page that should scroll, and off text fields.
- Use pointer events, and follow each finger by its `pointerId`. Children rest a palm on the glass, and two children are at least two fingers. `pointercancel` comes when the system takes a touch over, so let go of whatever was held.
- Make buttons big. *Documented:* Apple asks for at least 44 x 44 points; small children need more. Keep them off the edges: `viewport-fit=cover` with `env(safe-area-inset-*)`.
- An ordinary button acts when the finger lifts **on the thing it came down on**, so that a child can slide off again. If the page changes under a finger, that lift must not choose something on the new page. Piano keys, drums and drawing act as the finger comes down.
- Nothing may need hovering, a right click or a keyboard. For anything typed, letters of your own on the screen may be easier: the iPad's keyboard covers part of the page. In a text field, use letters of 16 px or more, or Safari may zoom in.
- Two fingers moving at once (walking and looking, say) is hard for small children. Try one-finger play first.
- *Documented:* `screen.orientation.lock` isn't there in Safari. Let the page fit both ways, or show a picture of an iPad being turned.
- An iPad's Safari says it's a Mac. If you must know, ask `navigator.maxTouchPoints`; better, ask only for the feature you need.
- If a small child keeps leaving the game by accident, Guided Access (Settings, Accessibility) holds the iPad in one app.

## Playing: good for nearly any child

- Something to do within seconds. Whatever isn't needed to begin can come later.
- The child can always find out what to do next, in a way they can take in: a picture, a voice, a finger that shows it, or a line to read. What it says has to be true.
- Don't offer what can't be done right now, and don't point at a button that isn't there.
- Most things that look as if they'd do something should do something. Children tap for these small answers far more than you'd think.
- No dead ends. If someone can get stuck, there's a way out that doesn't cost what they've made.
- Ask before throwing away anything a child made or won. A small child may tap Yes to anything, so being able to undo it is better still.
- A sound heard for the hundredth time should still be bearable: vary it, keep it short, or leave it out. Have an easy way to turn sound off.
- Never let the sound, or a colour, be the only thing that tells them something.
- Settings, links out of the game and whatever else only a grown-up needs go behind something a small child won't get past by accident. Whether the game has any buying or messages is the parent's to say, before you build it.

If they read in it: short sentences, few at a time, the same word for the same thing everywhere, and buttons that say what they do ("Now" and "Later" said nothing). If reading is what it's for, a picture mustn't give the answer away, and a list of allowed words with a test that fails on any other keeps you honest. But let people talk as people do, in whole sentences, with "can't" and "I'm": a list mustn't bend the grammar. A harder word now and then is fine, if a tap says it.

## Later, if it needs it

### When it stutters

- Look on the iPad, not the computer. Show the number of late pictures in a corner behind something like `?measure`. If nothing stutters, skip this part.
- *Documented:* in Low Power Mode Safari draws only 30 pictures a second, and some iPads can do more than 60. So move things by the time that has passed, never by a fixed step for each picture.
- An iPad has 2 dots (pixels) to a point, so a full-size canvas has four times the dots you'd think. Fewer dots is the first thing to try if shading each dot is what costs. *Measured:* a 3D town with rich shaders missed 57% of its pictures at full sharpness; a plainer one missed none with 520,000 triangles in 244 draws.
- In 3D: draw few things, each with many copies or merged into one, and only what's near.
- Safari's clock is coarse (about 1 ms, unless the page is cross-origin isolated), so time many pictures together. For WebGL, `gl.readPixels` at the end waits until the chip has finished.
- An iPad gets slower as it warms up: before you believe a number, play as long as the child does.

### When the page dies

- *Documented:* Safari ends a page that takes too much memory, and canvases count. It may keep unused ones a while: set their width and height to 0 when you're done. No limit is published that you could rely on. *Measured:* one 3D page died at 417 MB of graphics by its own count, others were fine at 134 to 150.
- Listen for `webglcontextlost`, and say in plain words what to do. After a crash, closing Safari completely may be what helps.
- If it dies as it starts, don't start again by yourself: wait for a tap. A note in `localStorage` of what the page was doing says where it died.
- To see its errors and memory you need a Mac: Safari's Web Inspector, over a cable. Without one, show errors on the page itself while you're building.

### Saves that last

- *Documented:* Safari deletes what a site has stored with scripts after 7 days of using Safari without touching that site. A Home Screen icon counts its own days of use, so playing keeps it alive. Clearing the browser's data deletes it anyway. If progress matters, use the icon, and give the parent a way to copy the save out.
- Once a child has a save, don't break it: add to it, and don't change what an old name or number means. Keep one old save of each shape, and test that it still opens.
- A server is only worth it for more than one device, or for progress nobody could bear to lose. Then the question comes up of which save is newer: have each say which one it grew from, so that an old open tab can't overwrite a newer game.

### New versions, and playing offline

- Offline takes a service worker, a script that keeps the game's files on the iPad. Add it once the game is worth taking along: a wrong one goes on serving an old game, and only the next one can mend it. While you're building, leave it off.
- A page must get all its files from one version. Put a fingerprint of the content or a version in each file's name, and swap the whole list at once.
- Change versions when the game opens, never in the middle of playing.
- Know your free plan. On Cloudflare, for one, *documented* (December 2026): static files are free and unlimited, up to 20,000 files of 25 MiB, so put the game there. Its KV store allows 1000 writes a day for the account and one a second for each key, and fails past that: use it for saves at most, and not at every tap.

### Tests

- First test the rules: sums are right, every level can be solved, old saves open. That needs no browser.
- Look at every visual change in a real browser at the iPad's size, and at touch and sound on the iPad itself. No test says whether it's fun.
- When the game is too big to play through after each change, let a script play it through the screen: one that does as it's told, one that gets everything wrong, one that taps anywhere. Give chance a seed (a starting number), so that the same run can be seen again.
- To leave a test page open on the iPad, set Auto-Lock to Never, and back afterwards. A page can also keep the screen on by itself (`navigator.wakeLock`), but in Safari only right after a tap.

## Keeping the child safe

- No name, face, voice, school or address of a child in code, commits, file names or public pages. A map or a picture can give a home away too: if the game is made of your own places, ask the parent who may see it.
- An address nobody knows isn't a lock. If it has something private in it, use a real password, checked by the host and not by the page.
- Never commit passwords or keys, or paste them into a chat.
- Collect nothing at all unless you need it. If other families play, say what's counted, never who, let them turn it off, and look up the rules for children's data where you live.
- Don't open another player's save without asking.
- Use sounds, pictures, letters and code you're allowed to use (CC0, given away by its author, is simplest), and write down where each came from. Before sharing, take out other people's characters and logos.

If you learn something here that would hold for another child's game, add it, with what taught you. Say whether it's a fact, or what you like.
