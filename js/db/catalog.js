/* js/db/catalog.js - static cosmetic / badge / permission catalogs (shared by shop, profile editor, roles) */
(function(){
'use strict';
const ICH=window.ICH;
const DECOS=[
 {id:'none',name:'None'},
 {id:'ears',name:'Midnight Cat',desc:'Inked ears and whiskers. They twitch.'},
 {id:'butterfly',name:'Moth Waltz',desc:'Paper-white moths circling your head.'},
 {id:'crown',name:'Thorn Crown',desc:'Black thorns and three crystal shards.'},
 {id:'skulls',name:'Bone Garden',desc:'Little skulls and drifting smoke.'},
 {id:'foxhood',name:'Snow Fox Hood',desc:'A fluffy hood, ears and all.'},
 {id:'hearts',name:'Love Garden',desc:'Glossy hearts and outlined blooms.'},
 {id:'halo',name:'Seraph',desc:'A floating halo and tiny wings.'},
 {id:'sakura',name:'Sakura Drift',desc:'A blossom branch, petals falling.'},
 {id:'flame',name:'Hellfire',desc:'Flames licking up the top.'},
 {id:'neon-ring',name:'Neon Sigil',desc:'A glowing teal ring with turning runes.'},
 {id:'glitch',name:'Signal Loss',desc:'Cyan and magenta, slightly broken.'},
 {id:'ice',name:'Frostbite',desc:'Crystal shards on a frozen ring.'},
 {id:'vines',name:'Overgrowth',desc:'A leafy vine with tiny blooms.'},
 {id:'starfall',name:'Starfall',desc:'A slowly turning constellation.'},
];
const FRAMES=[{id:'none',name:'None'},{id:'gold',name:'Gilded Edge'},{id:'neon',name:'Night Drive'},{id:'glass',name:'Frosted Glass'},{id:'thorn',name:'Thornwork'},{id:'ember',name:'Cinder'},{id:'sakura',name:'Cherry Blossom',desc:'A pink blossom branch around the edge, petals drifting.'},{id:'violet',name:'Violet Nightfall',desc:'Deep purple edging with amethysts in the corners.'}];
const EFFECTS=[{id:'none',name:'None'},{id:'moon',name:'Moonlit',desc:'A crescent moon and slow twinkles.'},{id:'sparkle',name:'Stardust',desc:'Twinkling stars drifting upward.'},{id:'shooting',name:'Shooting Stars',desc:'Streaks across a quiet sky.'},{id:'embers',name:'Rising Embers',desc:'Sparks float up and cool.'},{id:'snow',name:'First Snow',desc:'Soft flakes with depth.'},{id:'rain',name:'Neon Rain',desc:'Cyan and magenta downpour.'},{id:'petals',name:'Sakura Fall',desc:'Tumbling cherry blossom petals.'},{id:'fireflies',name:'Fireflies',desc:'Warm lights wandering at dusk.'},{id:'bubbles',name:'Deep Sea',desc:'Bubbles rising through light rays.'}];
const NAMEPLATES=[{id:'none',name:'None'},{id:'aurora',name:'Aurora',desc:'Ribbons of polar light.'},{id:'ember',name:'Ember',desc:'Smouldering sparks.'},{id:'sakura',name:'Sakura',desc:'Blossoms on dusk pink.'},{id:'void',name:'Void',desc:'Deep space, one ringed world.'},{id:'circuit',name:'Circuit',desc:'Traces and glowing nodes.'},{id:'tide',name:'Low Tide',desc:'Layered waves.'},{id:'galaxy',name:'Galaxy',desc:'A spiral of stars.'},{id:'gold',name:'Gilded',desc:'Art-deco gold leaf.'}];
const NAMESTYLES=[{id:'default',name:'Default'},{id:'neon',name:'Neon Red'},{id:'ice',name:'Ice Serif'},{id:'pixel',name:'Pixel'},{id:'gold',name:'Gold Leaf'},{id:'glitch',name:'Glitch'},{id:'sakura',name:'Sakura Script',desc:'A soft cherry-blossom pink script.'}];
const THEMES=[
 {id:'ember',name:'Ember',grad:['#1b0505','#c40000'],angle:180},{id:'ocean',name:'Ocean',grad:['#06142e','#1565c0'],angle:160},
 {id:'orchid',name:'Orchid',grad:['#2a0a3a','#d63384'],angle:150},{id:'forest',name:'Forest',grad:['#04170d','#2e8b57'],angle:170},
 {id:'dusk',name:'Dusk',grad:['#1a1033','#ff7e5f'],angle:200},{id:'slate',name:'Slate',grad:['#14161a','#4b5563'],angle:180},
];
const BANNER_COLORS=['#000000','#ff3d9a','#5865f2','#23a55a','#f0b232','#f23f43','#00b0f4','#9b59b6','#1e1f22'];
const AVATAR_PRESETS=[
 {c1:'#5865f2',c2:'#eb459e',glyph:'bolt'},{c1:'#0f766e',c2:'#22d3ee',glyph:'moon'},{c1:'#14532d',c2:'#84cc16',glyph:'leaf'},
 {c1:'#7f1d1d',c2:'#f97316',glyph:'skull'},{c1:'#312e81',c2:'#818cf8',glyph:'ghost'},{c1:'#9d174d',c2:'#fb7185',glyph:'paw'},
 {c1:'#0c4a6e',c2:'#38bdf8',glyph:'bot'},{c1:'#713f12',c2:'#facc15',glyph:'star'},
];
const BADGES={
 owner:{name:'ICH Owner',color:'#f0b232',icon:'crown'},dev:{name:'Active Developer',color:'#23a55a',icon:'cog'},
 early:{name:'Early Supporter',color:'#5865f2',icon:'star'},nitro:{name:'Nitro Subscriber',color:'#eb459e',icon:'nitro'},
 quest:{name:'Quest Completer',color:'#00b0f4',icon:'quest'},bug:{name:'Bug Hunter',color:'#23a55a',icon:'shield'},
 boost:{name:'Server Booster',color:'#f47fff',icon:'sparkle'},mod:{name:'Moderator',color:'#5865f2',icon:'shield'},
 /* v1.20: given by the site owner (Owner Tools > Roles) to people who helped build ICH */
 /* v1.25: uses Chat Hub on Halcyon, the official OS (ich2/users/<id>/halcyon = when that was first) */
 halcyon:{name:'Halcyon · The official OS',color:'#43c6ff',svg:'<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><rect x=".8" y=".8" width="22.4" height="22.4" rx="7" fill="#ffc266"/><rect x="2" y="2" width="20" height="20" rx="5.900" fill="#0a4fa8"/><path fill="#1183dc" d="M7.900 2h8.200A5.900 5.900 0 0 1 22 7.900v5.300C17 9.800 9 10.200 2 15.400V7.900A5.900 5.900 0 0 1 7.900 2z"/><path fill="#43c6ff" d="M7.900 2h8.200A5.900 5.900 0 0 1 22 7.900v.6C16.500 5.600 8.500 6.200 2 10.400V7.900A5.900 5.900 0 0 1 7.900 2z"/><path fill="#fff" fill-rule="evenodd" d="M4.400 9.900 10.250 8.600C11.100 7 12.650 6.100 14.450 6.100c2.500 0 4.550 2 4.550 4.550 0 4.250-3.600 6.700-7.400 8.700.45-2 .3-3.550-.45-4.850-.7-1.250-1.100-2.300-.95-3.400zM14.500 8.500a.95.95 0 1 0 0 1.900.95.95 0 0 0 0-1.900z"/><path fill="#ff9d3c" d="M11.600 19.350c.45-2 .3-3.550-.45-4.850-.35-.62-.62-1.200-.79-1.750 2.600.75 4.300 2 5.050 3.900-1.100 1-2.400 1.900-3.810 2.700z"/></svg>'},
 contributor:{name:'ICH Contributor',color:'#3fd0c9',svg:'<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8.6 5.4 7.2 4 0 12l7.2 8 1.4-1.4L2.7 12zm6.8 0L21.3 12l-5.9 6.6 1.4 1.4L24 12l-7.2-8zM13.2 3l-4.4 18h2l4.4-18z"/></svg>'},
};
const PERM_GROUPS=[
 {name:'General Server Permissions',perms:[['viewChannels','View Channels','Members can view channels by default.'],['manageChannels','Manage Channels','Create, edit or delete channels.'],['manageRoles','Manage Roles','Create and edit roles below their highest role.'],['manageServer','Manage Server','Change the name, icon and settings.'],['manageEvents','Manage Events','Create, edit and cancel scheduled events.'],['viewAuditLog','View Audit Log','See who changed what.']]},
 {name:'Membership Permissions',perms:[['createInvite','Create Invite','Invite new people.'],['changeNickname','Change Nickname','Change their own nickname.'],['manageNicknames','Manage Nicknames','Change other members\u2019 nicknames.'],['kick','Kick Members','Remove members from the server.'],['ban','Ban Members','Ban members from this server only.']]},
 {name:'Text Permissions',perms:[['sendMessages','Send Messages','Post in text channels.'],['embedLinks','Embed Links','Links show previews.'],['attachFiles','Attach Files','Upload pictures and files.'],['addReactions','Add Reactions','React to messages.'],['mentionEveryone','Mention @everyone, @here, and All Roles','Lets members ping everyone with @everyone and @here. Without it, those stay plain text and notify no one.'],['manageMessages','Manage Messages','Delete and pin others\u2019 messages.']]},
 {name:'Voice Permissions',perms:[['connect','Connect','Join voice channels.'],['speak','Speak','Talk in voice channels.'],['video','Video','Turn on camera or share screen.'],['muteMembers','Mute Members','Server mute others in voice (they can\u2019t unmute themselves).'],['deafenMembers','Deafen Members','Server deafen others in voice.'],['moveMembers','Move Members','Disconnect others from voice.']]},
 {name:'Moderation Permissions',perms:[['timeout','Timeout / Mute Members','Mute people in THIS server only.']]},
 {name:'Administrative Permissions',perms:[['administrator','Administrator','Grants every permission. Dangerous. Never implied by a role name.']]},
];
const ALL_PERMS=[].concat(...PERM_GROUPS.map(g=>g.perms.map(p=>p[0])));
const find=(arr,id)=>arr.find(x=>x.id===id)||arr[0];
ICH.Catalog={DECOS,FRAMES,EFFECTS,NAMEPLATES,NAMESTYLES,THEMES,BANNER_COLORS,AVATAR_PRESETS,BADGES,PERM_GROUPS,ALL_PERMS,find};
})();
