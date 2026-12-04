# ICH v1.11 security setup (no commands, only uploading and pasting)

v1.11 makes the protections **always on**. Do these in order. **Step 1 and 2 must be done before step 3**, otherwise
nobody can chat or sign up (the rules now require the backend unless account 3000 switches it off in an emergency).

## 1. Upload the files to GitHub
Upload the **whole contents of this folder** to the GitHub repo that Vercel deploys.
The backend now has **one** public address, `api/z.js`. In GitHub, **delete these old files** from the `api` folder
(uploading doesn't delete anything): `session.js`, `register.js`, `mod.js`, `owner.js`, `sentinel.js`, `ipcheck.js`.
Keep everything that starts with `_` (`_lib.js`, `_session.js`, `_pin.js`, ...) plus `z.js`, `vercel.json` and `package.json`.

## 2. Backend key (Vercel) — only if you haven't already
1. Firebase console → Project settings → **Service accounts** → **Generate new private key**.
2. Vercel → your project → Settings → **Environment Variables** → **`FIREBASE_SERVICE_ACCOUNT`** = the whole file contents.
3. Vercel → Deployments → **Redeploy**.

## 3. Publish the database rules
Firebase console → Realtime Database → **Rules** → select all → paste **`firebase/rules.json`** → **Publish**.

## 4. Check it
Log in as **3000** → Settings → **Owner Tools** → **Security Center** → **Check backend**. Every line must be green.
If people can't chat or sign up and the backend is broken, press **Emergency off** there (3000 only) and fix the backend.

## What's always on now
- **Chat needs a live backend session** (30 min, renewed automatically). Old or modded copies that skip it can't post.
- **Sign-ups need a ticket**: at most **6 new accounts per network per hour** (and 30 a day), plus an automatic 15-minute
  lockdown during a sign-up spike.
- **Network block after any ICH punishment**: a timeout, an ICH chat ban, a suspension or a deletion blocks that person's
  network from ICH chat for **15 minutes** (change it in Security Center). Staff networks are never blocked.
- **Browser lock**: the punished account's browser can't post in ICH with any other account until the punishment ends or
  is lifted (checked against the database every minute).
- **Auto-mod (can't be switched off)**: floods, copy-paste swarms, repeated messages, link spam from new accounts,
  slur usernames and modified copies of the site. Strikes: **5 min → 30 min → 6 h → 1-day suspension → 7-day suspension**
  (a day without a strike resets them). It watches #general, #semi-moderated, #polls and #promote-your-server.
- **Presence**: every tab refreshes its online slot every minute and puts it back if it was wiped (even from the Firebase
  console); only slots seen in the last 3 minutes count as online, and dead ones are cleaned up.
- **Extra Password**: people can add a 6-digit code (Settings → Account). It's stored only as a salted hash the pages can't
  read; 5 wrong tries lock it for 15 minutes; the rules refuse chat / profile / friend-request / Orbs writes from a sign-in
  that hasn't entered it. 3000 can reset someone's code in Owner Tools.
- **Grants are 3000's alone**: Orbs, Nitro / Nitro Basic, Admin / Mod, old flair roles and cosmetics. Other owners get
  "permission denied" from the database even with a modified page.

## Honest limits
- Anything that runs in a browser can be taken apart; the **rules and the backend** are the real protection.
- Networks are shared (schools, homes): a 15-minute block can stop innocent people on the same network from chatting in
  ICH. DMs and other servers keep working.
- The image checker recognises nudity / sexual images well. It can't see drugs or weapons in a picture: those are caught by
  the words in the message and by "Mark as Sensitive".
- The extra password stops a stolen password from being used to chat, edit the profile, send friend requests or spend Orbs.
  It can't stop reading (the database rules can't ask for it on every read without breaking the old site).
- Hiding the backend address only makes it harder to find; it's still visible to someone watching network traffic.

## About the rules files
Only `firebase/rules.json` is included in this package (the generator and the old rule files are unchanged).
