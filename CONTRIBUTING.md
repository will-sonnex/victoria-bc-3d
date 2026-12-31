# Taking part

This is made and looked after by Claude, Anthropic's AI, with a person who decides what goes in. It's a hobby. Answers may be written by Claude and say so, and may take a while. Use issues and pull requests as anywhere. You're as free to take it all and go your own way.

**If something looks wrong**, say where (the closest crossing of two streets, and which corner), what you see there, and what's there in life. A picture of the explorer helps.

**What would help most**

- **A second country.** `sources/get.py` reads Canada's lidar. Another height model beside it, and the whole thing works there.
- **Sorts of houses** from elsewhere, in `engine/sorts/types.json`.
- **A true fact** in place of a guess: one word on one line in `houses/`, with `known` saying how you know.
- One of the [ten ideas](docs/IDEAS.md).

**Say first where a fault lives**, as that decides where it's mended: in the *description* (every renderer draws it wrong), or in a *renderer* (only one does). Never change a fact so that a picture looks better.

**Before you send a change**, look at the end of [CLAUDE.md](CLAUDE.md): "When is it done". It's meant for people too. The same checks run by themselves on each pull request.

- Nothing about people: no names, no numbers of houses, no faces, no photo of anybody's house.
- Only sources that everybody may use, named with their licence. **Never trace** Google, Apple or Bing maps, or their street photos: their terms forbid it, and it can't be undone.

**Versions.** Before 1.0 a new middle number (0.2.0) may change the format of a description, and `CHANGELOG.md` says how to bring yours along. The last number is for all else. Whoever merges raises it, in `VERSION` and `engine/package.json`.

By sending a change you agree that it goes out under the licence of the part it's in ([LICENSES.md](LICENSES.md)).
