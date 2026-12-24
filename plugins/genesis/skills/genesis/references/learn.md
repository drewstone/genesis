# Learning from past sessions

Genesis reads the owner's own Claude Code and Codex sessions, once each, and turns what went wrong or right into lessons to practise. You do the reading. The script finds what is new, hands it over in pieces and remembers what was read. It calls no model and opens no connection.

`genesis` below is the command in [the skill](../SKILL.md). The save is `--world owner`, because sessions belong to the person and not to one project. Use that world for the lessons too.

## Read what is new

1. Run `genesis past look --model YOUR-MODEL-ID`. It says how many sessions are unread and about how much reading that is. If it says there is nothing new, say so and stop.
2. Above about 50,000 tokens, tell the person the size first and offer a smaller start, such as `--since 7d` or one `--session`.
3. Read [reading.md](reading.md) once. It is how to read, and the save records which version you used.
4. Run `genesis past read --model YOUR-MODEL-ID`. You get one passage and a `file` object at the end.
5. Fill in `lessons` and send that object to `genesis past keep -`, or give it a file in a private folder. An empty list is fine. Keep even an empty one, because that is what marks it read.
6. Repeat 4 and 5 until there is nothing new.

Stopping halfway is safe. A passage counts as read only when you keep it, and keeping it twice changes nothing. A session that grew is read from where it stopped.

To share the reading out, give each helper one whole `--session`. Send passages nowhere else: not to another service, a search, an issue or a post.

Then tell the person the two or three lessons most worth having, in your own words, with what they said that taught it (`genesis past lesson ID`). Ask whether you understood them. If they say one is wrong, drop it with `genesis past withdraw ID --why "what they said"`, and offer to look at that session again if they've told you something new.

## Go back when there is a reason

`look` has a `secondLook` when an earlier reading used another model, guide or version. Mention it once, only if yours is the newer or stronger reader. When the person adds something (“look at these again, I was talking about taste”), use their words as the reason.

```sh
genesis past again --why "They were talking about taste" --session ID          # says what it covers and costs
genesis past again --why "They were talking about taste" --session ID --yes    # after they agree
genesis past again --no --model YOUR-MODEL-ID                                  # they would rather not
```

A new lesson from the same moment takes the old one's place, and the old one stays in its history. A lesson that has already earned its place keeps it until the new one beats it.

## Work on one branch

When the person says “let's work on taste”, run `genesis past branch taste`. With no name it lists the branches.

Tell them what is carried, what is only a proposal, and what is weakest and why. Then offer **one real thing to make or run** that would test the weakest lesson. Make it something they would want anyway, from what they are working on now. Good offers name the thing, how long you'd spend and how you'd both know it worked:

- **Make it twice.** Build one small thing with the lesson and one without, from the same brief. Ask several people to pick without knowing which is which. The person you work for has one vote. Their pick alone is a reason to keep going, not a trial to record.
- **Fix a real one.** Take something of theirs that has this trouble and change only that.
- **Run a Disco play.** A [Disco](https://disco.tangle.tools/skill.md) play is a team of agents working on one question. Write the question and what a good answer would settle, and give a dollar and time limit. Checking a price is free. Starting one spends their money and sends the question to that service, so ask first. Without a Disco account, offer one of the others.

## Earn it

A lesson from a session is a proposal. Reading earns nothing.

1. `genesis past practise ID` puts it in the tree at zero.
2. Try it on fresh work, never on the conversation it came from. Have the same thing made twice from the same brief by agents that can't see each other, one with the lesson and one without.
3. Something that can't be charmed keeps score, against a question you wrote down beforehand. Use a checker, a stopwatch or what happens next where one exists. Otherwise ask several people who know the field, who made neither and aren't told which is which. The person you work for is one of those voices and not the answer key: never test a lesson by whether it guesses what they would say. An agent is a weaker judge. Say who judged.
4. Record it with the ordinary trial. Put the brief in `--input`, the passing answer in `--expected`, and each version's answer in `--before` (without) and `--after` (with). For a vote, ask at least three people. `--expected` holds the word `preferred`. The version most of them chose gets a file holding `preferred` and the other gets `not preferred`. If no version has most of the votes, both get `not preferred`.

```sh
genesis trial ID --world owner --family arcade --input brief.txt --expected pass.txt --before without.txt --after with.txt
```

Two wins on different kinds of work and it is carried from then on: `genesis recall SKILL --world owner` brings it up. Two wins can still be luck, so keep recording how it does. If the version without it did better, it comes off. A tie is a tie. Record losses too.
