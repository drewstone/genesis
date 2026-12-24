# 46°

You are the alarm scent of a wild honeybee nest in a hollow camphor tree. Giant hornets land on the bark. Press and hold still, and the bees come to your hand. Sweep them onto her, then rub. They shiver, and the ball heats up until it kills her.

Open `index.html` in a browser. It is one file, it asks for nothing from the network, and it stays silent until you press. Mouse or touch.

## How to play

- **Hold still** near a hornet to gather bees. The ring counts them. The first notch is enough to pin her. The second is enough to hold her while you go somewhere else.
- **Sweep** them onto her, from behind if you can. Bees that meet her face die.
- **Rub** to heat the ball. She starts to die at 45°. Your bees start to die at 50°. Hotter is quicker, for both.
- **Or leave.** A small ball falls apart soon after you go. A big one holds, but it cools.
- **Set a trap.** Before she lands she hangs in the air, and a ring closes on the place she has picked. Gather bees there and lift your hand. Your scent stays for thirteen seconds, more bees come to it, and they go for her when she lands. A crown of pale stings marks the place, and the stings go out as the scent fades. Press it to take the bees back. Two traps at most.
- **Get it back.** If one gets into the nest she comes out with one of the young. Bury her before she flies and you save it.

On a phone, a quick swipe up or down scrolls the page and changes nothing, also in a fight. A finger that rests first plays, and so does one that comes down on a hornet, a ball or bees you have gathered. You can turn the phone and the day goes on.

The speaker in the corner turns the sound off, and so does the M key.

A comb above a hornet means she wants the young inside the nest. Jaws mean she has come for your bees. The rings mean she is a scout: if she marks the tree and gets away, she brings others.

You lose when all ten young are taken, or when nine bees in ten are dead. You can face the day you lost again. After five days the first frost comes and you have won.

## What is real

| In the game | In the wild | Source |
| --- | --- | --- |
| Bees bury a hornet and cook her | Japanese honeybees do this to the giant hornet, *Vespa mandarinia*. More than 500 workers can join one ball. | Ono and others, 1995, *Nature* 377, 334–336 |
| She dies from 45°, your bees from 50° | In the stale air of the ball, hornets die at 45–46 °C. In ordinary air they last to 47–48 °C. The bees stand 50–51 °C. | Sugahara and Sakamoto, 2009, *Naturwissenschaften*, doi 10.1007/s00114-009-0575-0 |
| Bees glow and stay tired after a hot ball | Bees that have been in a ball die younger. They are also likelier to join the next one. | Yamaguchi and others, 2018, *Behavioral Ecology and Sociobiology* 72, 123 |
| A scout marks the tree and others follow | A giant hornet marks a nest with scent and recruits her nestmates. The bees notice the scent too. | Ono and others, 1995; Mattila and others, 2020, *PLOS ONE*, e0242668, on her closest relative, *Vespa soror* |
| One hornet snatches bees, a group raids | Hornets first hunt single bees, then attack in groups of 2 to 50, then take over the nest and carry off the young. | Washington State University fact sheet FS347E; Mattila and others, 2020 |
| Bees shake in waves when a hornet lands | Guards of *Apis cerana* shake from side to side at a hornet, more strongly the closer she is, and other bees pick it up. | Tan and others, 2012, *Animal Behaviour* 83, 879–882 |

## What is squeezed or made up

- In the wild a ball takes about five minutes to get hot and up to ten to kill. Here it takes seconds.
- A ball here is at most 240 bees, so you can see every one. A real one is often twice that.
- The bees' stamina, how fast a ball cools and how long it holds without you are my numbers, chosen to make a good fight.
- A lone hornet walking into a strong nest for the young is a shortcut. In the wild that comes after a long fight.
- Bees do not win a young one back from a hornet's jaws, as far as I could find. You can here.
- Hanging in the air in front of a nest is best known from a relative, the yellow-legged hornet, *Vespa velutina*. The giant hornet more often lands and walks. The ring that shows where she will land is mine.
- Scent does stay on a surface for a while. How long it lasts and how many bees it calls are my numbers.
- Nobody leads the bees in the wild. Each one answers scent and its neighbours. Here you are the scent.

## Rebuild

```
node build.mjs                      # puts src/ and assets/ into index.html
node making/bot.js judge 1,2,3      # a hand that plays the whole game without a picture
bash making/plans.sh                # every plan, with a good hand and a clumsy one: does one always win?
node making/check.js <tools>        # presses the real page with five kinds of sound card; the day must start every time
node making/feed.js <tools>         # a finger on a phone, inside a long page: swipes scroll, taps start, rests play,
                                    # a turned phone keeps its day, a press too soon does nothing, a frame with no size waits
```

`assets.py` makes the textures and light from the original downloads. `making/shoot.js` takes stills in a real browser, and `making/film.sh` films a game with its own sound. `making/play.sh` makes `poster.png` and `play.mp4`. They need Chrome, playwright-core and ffmpeg. For stepping by hand, open `index.html#step=30` and call `GAME.step(1)` in the console.

`making/sketches/` holds the four games I tried first. `making/moments.md` says why three of them died.

## Sources and licences

Everything not listed here (the insects, the hollow, the music, every sound but the hive) is made by the code in `src/`.

- Bark: *Japanese Camphor Bark* by Charlotte Baglioni, Poly Haven, CC0. https://polyhaven.com/a/japanese_camphor_bark
- Light and background: *Autumn Forest 01* by Andreas Mischok, Poly Haven, CC0. https://polyhaven.com/a/autumn_forest_01
- The hive: *A swarm of bees buzzing among the flowers, Apis mellifera*, Yle Archives, CC BY 3.0, cut to a ten-second loop and filtered. These are European honeybees; I found no open recording of the Japanese ones. https://commons.wikimedia.org/wiki/File:263673_ylearkisto_mehilainen-tarhamehilainen-parvi-bees-honeybees-a-swarm-of-bees-buzzing-among-the-flowers-apis-mellifera.wav

## Known faults

- It draws up to 1,400 bees with real shadows. On one fast laptop the version before this one ran at 60 pictures a second without a pause. On an old laptop it lowers its own sharpness until it runs smoothly. `GAME.ms`, `GAME.level` and `GAME.stalls` in the console say how it is doing.
- I have not tried it on a real phone. My tests use a phone-sized window with a pretend finger.
- My own films come from a slow software renderer, not a graphics card.
- After you turn a phone, the nest stays where it was on the tree, so it can sit a little off the middle until the next game.
- The bees cannot walk behind the tree.
