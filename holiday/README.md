# holiday/ - holiday events

One folder per holiday. Each holds that holiday's music (MP3s); the list of holidays, their dates and their playlists lives
in `js/holiday/events.js`, and `js/holiday/music.js` plays whichever one is on.

```
holiday/
  christmas/      Winterfest (follows the event's live dates)
    01-aesthetic-christmas-instrumental.mp3 ... 09-rudolph-the-red-nosed-reindeer-remix.mp3
```

**Adding a holiday** (Halloween, New Year...): make `holiday/<id>/` (lower-case letters/digits), put the songs in it (MP3,
128 kbps is plenty), and add an entry to `EVENTS` in `js/holiday/events.js` with `name`, `active(t)` and `songs`
(`f` file name, `t` title, `d` length in seconds). Nothing in the database rules changes: everyone's on/off and volume
for every holiday is saved under one shared rule (`ich2/prefs/<id>/hol/value/<holiday>`).

**Upload this folder with the rest of the site.** The site plays the files from its own address; inside the launcher
(about:blank) it loads them from the GitHub repo through jsDelivr (then raw.githubusercontent), so they must be in the repo.

The Christmas songs were cut from "COPYRIGHT FREE CHRISTMAS MUSIC FOR VLOGS" (the 16:40 mix) at the quiet gaps nearest its
timestamps.
