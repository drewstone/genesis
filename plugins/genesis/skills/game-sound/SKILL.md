---
name: game-sound
description: Build or repair the sound of a game or an interactive page. Use when a game needs sound, when its sound crackles, hisses, tires or disappears on a laptop, or when practising one part of sound design on its own.
---

# Game sound

Sound is its own craft. Work on one part at a time, on one moment of one game, and let a person's ears decide. Numbers find faults. They cannot say a sound is good.

**Start from recordings of the real thing.** Our first four games made every cannon, drum, harp and hornet out of tones and noise. A listener rejected all six moments blind. We then removed the crackle, the clipping and the missing overtones, and the same listener rejected all six again. Cleaner synthesis was still not a cannon. The third time every moment was made from recordings, two versions each, and the listener found one to keep in all six. One listener, six moments: strong enough to start there, not a law. Use tones and noise only for what has no real sound, or to thicken a recording.

Where to find recordings that may be used in a public page (check the licence on each sound's own page, and keep the name and number of every file):
- Instruments: [VCSL](https://github.com/sgossner/VCSL) and [VSCO 2 CE](https://github.com/sgossner/VSCO-2-CE), both CC0, note by note.
- Everything else: [Freesound](https://freesound.org), with the licence filter set to Creative Commons 0.
- To put them in a page: `worlds/common/recordings.py` cuts them into one small mp3 with a list of where each begins, `worlds/common/sound.js` plays it (`Sounds.recordings`), and `worlds/common/siege-sound.js` is a short example.
- One recording played the same way twice sounds like a machine. Cut three to six takes of anything that repeats, and vary pitch and level a little each time.
- Look for the exact thing first: the davul and not "war drum", a hornet and not "buzz".

## The parts

1. **The job.** Write what the player needs to hear before making anything: did it work, where is the danger, how close am I to the edge, is it over. A sound with no job is left out. Two sounds with the same job become one.
2. **The body of a sound.** A real blow has three parts: the strike (first 10 ms, says what hit what), the body (next 300 ms, says how big), the tail (says where you are). Make them as separate layers and listen to each alone. Our first cannon was all deep body with no strike, and a small speaker played it as a puff.
3. **Colour.** Overtones carry a sound, the lowest note only adds weight. Phones and laptops play little under 150 Hz, so whatever matters must also live between 200 and 2,000.
4. **Edges.** A raw sawtooth or square is one hard step per beat. At 74 beats a second a small speaker plays 74 ticks: crackle. Use a wave with scattered phases (`Sounds.buzz`). Give every burst at least 5 ms to rise unless it is meant to be a strike.
5. **Many at once.** Fifteen tiny clicks a second are not fifteen events, they are crackle. For a crowd, a swarm or rain, play one moving texture and let a few single sounds stand out of it. Change pitch, length and loudness a little every time.
6. **The mix.** One thing is in front at any moment. Decide which, and pull the rest down while it speaks. Two sounds in the same band hide each other: move one before making it louder. Leave quiet in: with no quiet, nothing is loud.
7. **The room.** Everything in one scene shares one echo. Far things are duller and wetter, not only quieter.
8. **Music.** Tune the effects to the key of the music. Let the music follow the danger by adding and removing voices on the beat.
9. **The way out.** Use `worlds/common/sound.js`. It asks the browser for a deeper buffer, rounds loud moments instead of chopping them, fades before it stops when the page is scrolled away, adds overtones for small speakers, and gives the player a volume bar.

## Practise one part

1. Choose one part and one moment that lasts under eight seconds.
2. Say in a sentence what a player should feel or know from it.
3. Listen to the real thing first. Find a recording you may use, or a good description of what makes the sound.
4. Make at least two versions that differ only in that part. Render both from the same events without playing them (`OfflineAudioContext`).
5. Run `python3 worlds/common/listen.py FILE.f32` on each. Fix clipping, crackle, and anything a laptop cannot hear.
6. Match their loudness, hide which is which, and ask a person. The louder one wins every unfair comparison.
7. Record the choice and their words. The part is learned when the next game uses it and its players notice or stay longer, not when the numbers improve.

## Before shipping

- Record what the game really sends to the speakers during play: `RECORD=out.f32` with `worlds/common/test-browser.cjs`.
- Clipped is 0. Crackle is under 5%, unless it is meant to crackle. Loudness is near -20 at the default volume, so games in one feed match each other.
- Someone has listened on a laptop, a phone and headphones, quietly as well as loud.
- Scroll the page away and back: it fades, stays silent, and returns.
- Tests never open a person's speakers. Sixty killed test browsers once left a Mac's sound service mixing for dead programs, and everything on it crackled. `test-browser.cjs` gives the browser a pretend sound device and closes it properly.

## When someone says it crackles

Look in this order: the whole computer (does other sound crackle too?), the buffer running dry (`AudioContext.playbackStats`), clipping, raw waves with edges, too many tiny sounds. Measure each before changing anything.
