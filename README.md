# Clawd

[Türkçe](README.tr.md)

![Clawd beside the prompt box, with a speech bubble](assets/screenshot.png)

A small mascot mod for Claude Code. Clawd, Claude Code's orange pixel creature, sits to the right of the prompt box. He blinks, looks around, and fidgets while Claude works. Now and then he says something in a speech bubble: when he's idle, when a job is done, or when something goes wrong.

- **Sleeps:** after 25 minutes without you typing anything, he closes his eyes and dozes off. One key press wakes him up.
- **Knows the time:** late at night he tells you to go to bed, and he says good morning once a day.
- **Shows what Claude is doing:** he types on a keyboard while Claude runs a command, and writes with a pen while Claude edits a file.
- **Speaks your language:** English, or Turkish if your system is set to Turkish.
- **Says what you want:** every line he says lives in a plain text file you can edit.

Not an official Anthropic product.

## Install

From a terminal:

```
claude plugin install clawd --marketplace Esat-cpu/clawd
```

Or inside Claude Code:

```
/plugin marketplace add Esat-cpu/clawd
/plugin install clawd@clawd
```

Clawd appears beside the prompt box in Claude Code's fullscreen layout.

## Usage

- `/clawd`: hides Clawd, or brings him back.
- `/clawd panel`: moves Clawd into a side pane, or closes the pane.
- `/clawd quotes`: rereads the quotes file and shows where it is and whether it's OK.
- `/clawd lang-en` / `/clawd lang-tr`: replaces the quotes file with the default English or Turkish quotes, whatever your system's language. The current file is saved as `clawd-quotes.txt.bak` first.

## Quotes

Everything Clawd says lives in `~/.claude/clawd-quotes.txt`. The first time Clawd starts, the file is created with a few quotes to get you going, in English or in Turkish depending on your system's language. After that the file is yours: Clawd never rewrites it unless you type `/clawd lang-en` or `/clawd lang-tr`. Make them your own: add your inside jokes, your project's names, whatever you'd like him to say. Edit the file however you like, then type `/clawd quotes` and Clawd reads the new quotes. A new session reads them by itself.

```
# Lines starting with '#' are comments
# [boşta]
[idle]
Still here.

# [mutlu]
[happy]
Ta-da!

# [üzgün]
[sad]
Hmm, that didn't work.
```

The `[idle]`, `[happy]` and `[sad]` sections are required, and each needs at least one quote. Two more are optional:

- `[night]`: at night (00:00 to 06:00 unless your settings say otherwise), Clawd mixes these in while idle.
- `[morning]`: in the morning (06:00 to 12:00), Clawd says one of these the first time he sees you that day.

A quote can be at most 60 characters. If the format breaks, Clawd tells you where and makes do with a few spare quotes until you fix it.

The comment above each section header is its Turkish name. Clawd reads the Turkish names as headers too, so `[boşta]` works as well as `[idle]`.

## Settings

The `[settings]` section at the end of the same file changes how Clawd behaves. Every line is optional: delete one and that setting goes back to its default. A comment can follow a value after `#`.

```
[settings]
sleep = 25m              # or off
idle-every = 30s
bubble = 10s
night = 00:00-06:00      # or off; may cross midnight, like 22:00-06:00
morning = 06:00-12:00    # or off
night-share = 50%
poses = on               # or off
timezone = system        # or a zone like America/New_York
```

| Setting | What it does |
|---|---|
| `sleep` | How long without you typing before Clawd falls asleep. `off`: he never sleeps. |
| `idle-every` | How often Clawd says something while idle. |
| `bubble` | How long a speech bubble stays. |
| `night` | When `[night]` quotes come. `off`: never. |
| `morning` | When the once-a-day `[morning]` quote comes. `off`: never. |
| `night-share` | At night, how many of the idle quotes come from `[night]`. |
| `poses` | The keyboard and pen while Claude runs commands and edits files. |
| `timezone` | The clock Clawd goes by. `system` is your computer's; name a zone if Claude Code runs on a server somewhere else. |

Times are written like `30s`, `25m` or `1h`. Type `/clawd quotes` after a change. A setting Clawd doesn't understand is reported with its line, like a broken quote.

## Uninstall

From a terminal:

```
claude plugin uninstall clawd@clawd
claude plugin marketplace remove clawd
rm -f ~/.claude/clawd-quotes.txt ~/.claude/clawd-quotes.txt.bak
```

On Windows, replace the last line with this, in PowerShell:

```
Remove-Item "$env:USERPROFILE\.claude\clawd-quotes.txt", "$env:USERPROFILE\.claude\clawd-quotes.txt.bak" -ErrorAction SilentlyContinue
```

The first line removes the mod and the little it remembers between sessions (the day he last said good morning). The second removes the place it was installed from. The third deletes your quotes file and its backup. Keep them if you might come back. Clawd leaves nothing else behind.
