/* js/core/changelog.js - the update log shown in Settings > What's New (newest first). Add an entry on every release. */
window.ICH=window.ICH||{};
window.ICH.UPDATE_LOG=[
  {v:'1.21.1',date:'December 18, 2026',title:'The Pass really goes to 100, Sakura is a normal shop item',items:[
    ['fix','The Christmas Pass stopped at tier 80 and the new rewards were missing: tiers 81–100 are here now on both tracks (Amethyst Bubble, Amethyst theme, Streak Freezes, up to 1,500 Orbs on Gold), and the Hot Chocolate role is in the Snowflake Shop.'],
    ['fix','The Sakura Blossom Bundle is a regular Shop item you can buy any time, not a Winterfest or limited-time sale item.'],
    ['new','After an update, Settings opens on What’s New (with a NEW tag) until you’ve looked. That’s saved to your account, so you only see it once, on any device.'],
  ]},
  {v:'1.21.0',date:'December 18, 2026',title:'Voice messages, server stickers, channel permissions, Pass to 100',items:[
    ['new','Voice messages: press the mic in the message box, talk (up to 3 minutes), then Send. Works in DMs and servers.'],
    ['new','Stickers that work: a new ICH sticker pack everyone can use, plus server stickers. Server owners add them in Server Settings → Stickers. With Nitro or Nitro Basic you can use any server’s stickers anywhere.'],
    ['new','Channel permissions for your own servers (Edit Channel → Permissions): per role, turn off viewing, sending messages, attaching files, polls, reactions or @everyone. Private channels and “only these roles can talk here” are back.'],
    ['new','Slowmode for your own servers: Edit Channel → Overview, from 5 seconds to 6 hours. People with Manage Messages or Manage Channels skip it.'],
    ['new','Welcome messages: Server Settings → Welcome & Rules. Pick a channel and write a message ({user} and {server} get filled in); it’s posted when someone joins.'],
    ['new','Server rules screen and an accent colour for the server header (Welcome & Rules and Overview).'],
    ['new','Mod Menu: click someone’s name or picture in a server you moderate and press the shield on their profile card to time out, kick, ban or change their roles.'],
    ['new','#memes in Itsuki’s Chat Hub for random memes and funny pics.'],
    ['new','#polls works like #shitpost for polls: only staff and Supporters can make polls there, and everyone votes. In ICH, polls can only be made in #polls.'],
    ['new','Invite links are only for #promote-your-server in ICH. Anywhere else in ICH the link is taken out of your message when you send it.'],
    ['new','Login streaks: open ICH on days in a row to grow your 🔥 streak. It shows on your profile.'],
    ['new','Christmas Pass tiers 81–100 (they arrived in 1.21.1).'],
    ['new','The Sakura Blossom Bundle in the Shop (a regular item, not Winterfest): Sakura Drift, Sakura Fall, the Sakura nameplate, the new Cherry Blossom frame and the Sakura Script name style.'],
    ['new','What’s New (this page).'],
    ['fix','Sending a GIF or sticker while replying now sends it as a reply.'],
    ['fix','A channel sometimes opened looking empty (“Welcome to #channel”) on slow or school connections until you reloaded.'],
    ['fix','Server Settings kept flashing in and out on busy servers.'],
    ['fix','Nitro bought for 3 days with Orbs couldn’t save a banner image. Now it can, and the banner and animated avatar come off by themselves when the 3 days run out.'],
  ]},
  {v:'1.20.6',date:'December 18, 2026',title:'Older messages, pins, reports, VUS blocked',items:[
    ['new','Scroll up to load older messages all the way back; jump to any pin, search result or reply, however old.'],
    ['new','Pins are saved for everyone. Report messages, servers and people to the owner.'],
    ['fix','The sidebar could disappear for people who had added new friends.'],
    ['fix','Replies to deleted messages say “Original message was deleted”.'],
  ]},
  {v:'1.20.5',date:'December 2026',title:'Nameplates and where the app opens',items:[
    ['fix','The original nameplates draw their art again; Winterfest nameplates line up on any width.'],
    ['new','ICH opens where you left off.'],
  ]},
  {v:'1.20.4',date:'December 2026',title:'Surge and server tags',items:[
    ['new','Surge AI switches models when one is resting; a real server tag picker.'],
  ]},
  {v:'1.20.3',date:'December 2026',title:'Private servers',items:[
    ['new','Private servers (invite links only), tag cards, server dragging, Surge as a DM.'],
  ]},
  {v:'1.20.0',date:'December 2026',title:'The lag fix and voice chat',items:[
    ['new','Much less lag on Chromebooks, real voice chat, Surge AI, the Snowflake Shop, Discord-style profiles.'],
  ]},
];
