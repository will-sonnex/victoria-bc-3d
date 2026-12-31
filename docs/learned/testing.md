# Testing a game for a child

For a game that has grown too big to play through after each change. A small one needs a few tests of its rules, and you.


## Robots that play the real thing

They only use the screen: a thumb, taps, and the words that are on it. The game's clock runs up to 80 times as fast, with nothing drawn.

- **Several, with different faults.** One does as it's told, one gets it wrong first, one taps anything, one wants every star. The last two find what we'd never have thought of trying.
- **The same seed is the same game.** So each fault comes with the command to see it again.
- **A referee** knows what must always be true: there's something to do next, the button that's named is there, nobody stands in a wall. Whenever a bug gets past, its rule goes in there first, and then the bug is mended.

## Do just what it says

The test that paid best for us is a robot that takes every sentence at its word. At each step of each job it goes where the card says, on foot, in a car, or with a goat on a lead. New readers do just that, and they don't guess what you meant. It found places where the card sent somebody somewhere and the game then said no.

## Tests that weren't testing

Each of these had passed:

- **Finished, but empty.** A run that was broken off had left empty files, and the next one took them for done, as they were there. Now a file gets its name only once it's complete.
- **The wrong thing compared.** A test held the new version against an old way of drawing *inside the new version*, and not against what people really had.
- **No picture.** Tests without a screen said all was well, while buttons lay on top of each other. Another robot looks at a real browser's page now.
- **One name for two things.** In a browser an `id` on the page can turn up as a global variable of that name. Our code looked at such a variable to see if a grown-up was typing. A link with the same `id` made it look set, and nobody in town spoke to the player any more. No test without a browser could see that.
- **Lucky.** A test that's wrong one time in fifty stops a release that has nothing to do with it. Give all tests a fixed seed, so that chance is the same each time, and on a quiet night try 20 other seeds. Then mend the test or the game, and never the dice. A clock is luck too: a robot that stopped after 16 real seconds stopped somewhere else on a busy machine.

So **break the game on purpose** now and then, and see if the tests notice. When one doesn't, that's your next test.

## Making it quick enough to be used

*Measured:* all our tests take 11 minutes on four cores, and waiting makes people skip them. Running only the tests that have to do with a change is enough for most. We went further: each writes down which files it read, and doesn't run again while those are the same. Every run repeats about a minute of old ones, to be sure that this is still true. A failure is never remembered.

## And then a person

No test has ever told us that something was fun, or that a sound got on everybody's nerves.
