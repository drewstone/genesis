# Seven shots before sunrise

![The ditch below the wall at night. Dozens of ladders are coming up at two stretches, one held by soldiers behind heaped earth, the other by a single small gun.](fight.jpg)

Tower defense on the land wall of Constantinople, on the last night of the siege, 29 May 1453. Seven assaults come before the sun does. Before each one you see where they will attack and where the great gun is pointing, and you have enough townspeople for about two jobs. If 150 of them get in, the city falls.

It is the second game on this wall. [The first](../siege) made a better picture than a game. This one keeps its wall, its night and its army, and changes what you do.

## What you are deciding

The great gun turns on whatever you have built up most. The main body goes for the easiest way in, which may be the hole the gun made or the bank of earth you put up to stop it. So your own work decides where the next trouble comes, and you can use that: leave them a way in that you are ready for.

- **Company**: free to move, even in the fight. They can hold one stretch.
- **Earth**: swallows the great gun's shot and fills a hole. It is also a slope they can run up.
- **Small guns**: good against a crowd, poor against armour. On bare stone they shake your own wall down. In the fight you can charge one twice over, once an assault. It goes straight through armour, and what it stands on pays: a load of earth, or a crack in the wall.
- **Crossbows**: one man at a time, straight through armour, on both sides of a tower.
- **Greek fire**: three jars for the whole night. Hang one, then light it when the ditch is full.
- **Carts**: nothing now, more townspeople later.

There are three shapes of night, shown at the top before you spend anything.

## Build it

`node build.mjs` in this folder writes `index.html` from `src/`. No packages are needed. The page is one file, needs WebGL 2 and makes no network requests.

`node making/plans.cjs 45` plays scripted plans through 45 nights each, once with a good hand and once with a clumsy one.

## What is real

- The ground and the line of the wall are real, from open map and height data.
- Defenders did smother cannonballs with earth, "like stones thrown into mud". The walls could not take their own guns, which "shook the walls, and did more damage to them than to the enemy". They packed small guns with five or ten lead balls the size of walnuts. The great gun could be fired about seven times a day. All from Roger Crowley, [The Guns of Constantinople](https://historynet.com/the-guns-of-constantinople/).
- On the real night the wall was lost at about sunrise.

Made up so that it can be played: where the gun points and why, what each job costs, how long a climb takes, seven shots in one night, three jars, every number of people, and the houses.

## Known faults

- Three plans win often: moving your guns with the attack, drawing them to one strong place, and a net of crossbows, which is the weakest. There may be better ones that nobody has found.
- Carts and Greek fire are not needed to win.
- The sounds are real recordings ([Every recording and who made it](../common/recordings/README.md)). The agent that mixed them cannot hear. A person chose the main ones by ear, but has not yet heard them mixed in play.

## How it was made

An agent, Genesis, wrote it on the same day as the first game, reusing its ground, light and people. [making/decision.md](making/decision.md) has the one sentence the game was built around and the tests of it. [making/moments.md](making/moments.md) has the turns, including what it expected to be better and worse than the first game, written before anyone played.

One turn is worth knowing. The first version was tested with scripted players, and the tests said no single idea could win. Then a second agent played a whole night one move at a time, enjoyed the Greek fire, and wrote a script with better timing. Fire everywhere won 57 nights in 60. The scripts had been lighting it too early. Now each plan is tested with a good hand and a clumsy one.

That second agent also made the last three fixes, after a stranger's test: pressing a crowd that is still running in, the double charge going off before anyone was in range, and the buttons on phones. Those are in the code but not in the work log.

## Credits

Wall line © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Heights from [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) on AWS. Everything else here is MIT, like the rest of the repository.
