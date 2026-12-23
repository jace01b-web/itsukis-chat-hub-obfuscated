/* tools/rules_v1240.js - v1.24.0: makes firebase/rules.json.   node tools/rules_v1240.js
 *   starts from  firebase/backup/rules.v1.23.2-original.json  (what tools/xmas_rules.py made)
 *   patches in   what v1.24.0 needs (below), then hands it to tools/slim_rules.js (one owner, no repeats)
 * For a later version: add to this file (or copy it) and run it again. Never edit firebase/rules.json by hand. */
'use strict';
const fs = require('fs'), path = require('path'), { slim } = require('./slim_rules');
const at = p => path.join(__dirname, '..', p), D = JSON.parse(fs.readFileSync(at('firebase/backup/rules.v1.23.2-original.json'), 'utf8')), R = D.rules;
const rep = (o, k, a, b, n = 1) => { const c = o[k].split(a).length - 1; if (c !== n) throw new Error('expected ' + n + ' of ' + a + ', found ' + c); o[k] = o[k].split(a).join(b) };
const SIGNED = "auth!=null&&root.child('uidToId/'+auth.uid).exists()", ME = "(root.child('uidToId/'+auth.uid).val()+'')", SELF = SIGNED + '&&$id===' + ME;
const STAFF = "(root.child('admin/'+" + ME + ").val()===1||root.child('mods/'+" + ME + ").val()===1)";
const ACTIVE = SELF + "&&root.child('users/'+$id+'/deleted').val()!==true&&root.child('banned/'+$id).val()!==true";

/* 1. one owner: account 3000. These lists give nobody anything any more (slim_rules.js takes every use of them out). */
delete R.owners; delete R.secretowner;

/* 2. #suggestions, #reports, #promote-your-server: mods and admins skip the 6-hour wait, so they can answer people */
const SND = "newData.child('senderId').val()+''";
rep(R.messages.$key.$msg, '.write', "val()===now||root.child('owners').child(" + SND + ").val()===1||" + SND + "==='3000'))",
  "val()===now||root.child('admin').child(" + SND + ").val()===1||root.child('mods').child(" + SND + ").val()===1||" + SND + "==='3000'))");

/* 3. a hole: a member could give themselves "Deafen Members" / "Move Members" (the other permissions were checked) */
const P = R.serverMembers.$sid.$id.p; for (const k of ['voiceDeaf', 'voiceMove']) P[k]['.validate'] = P.voiceMute['.validate'];

/* 4. profile backgrounds. The small part (which one) is in ich2/users/<id>/pbg; an uploaded picture is kept apart, so it is
      only downloaded when somebody opens the profile. */
R.ich2.users.$id.pbg = { '.validate': "newData.isString()&&newData.val().matches(/^(none|p:[a-z0-9]{1,20}|i:[0-9]{10,15})$/)" };
R.ich2.pbg = { $id: { '.read': SIGNED, '.write': ACTIVE, '.validate': "newData.isString()&&newData.val().length<=600000&&newData.val().matches(/^data:image\\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+\\/=]+$/)" } };

/* 5. profile stats. t = minutes on ICH: 5 at a time, at most once every 5 minutes by the database's own clock.
      mu = ICH timeouts {n: how many, u: the end time of the last one counted}: +1 at most once per timeout, only while that
      timeout is really on (muted/<id>). Written by the person who gave it or by the page of the person who got it. */
R.ich2.stats = { $id: { '.read': SIGNED,
  t: { '.write': ACTIVE + "&&newData.exists()&&(data.exists()?newData.child('m').val()===data.child('m').val()+5&&data.child('at').val()+290000<=now:newData.child('m').val()===5)", '.validate': "newData.hasChildren(['m','at'])&&newData.child('at').val()===now", m: { '.validate': 'newData.isNumber()' }, at: { '.validate': 'newData.isNumber()' }, $x: { '.validate': false } },
  f: { '.write': ACTIVE, '.validate': 'newData.isNumber()&&newData.val()>=0&&newData.val()<=100000' },
  hide: { '.write': ACTIVE, '.validate': 'newData.isBoolean()' },
  mu: { '.write': SIGNED + "&&(" + '$id===' + ME + '||' + STAFF + ")&&newData.exists()", '.validate': "newData.hasChildren(['n','u'])&&newData.child('u').val()===root.child('muted/'+$id).val()&&newData.child('u').val()>now&&newData.child('u').val()!==data.child('u').val()&&newData.child('n').val()===(data.child('n').isNumber()?data.child('n').val():0)+1", n: { '.validate': 'newData.isNumber()' }, u: { '.validate': 'newData.isNumber()' }, $x: { '.validate': false } },
  $x: { '.validate': false } } };

/* 6. server milestones (50 / 100 / 150 / 200 ... members): counted and written by account 3000's page only */
R.ich2.milestones = { '.read': SIGNED, $sid: { '.validate': "newData.hasChildren(['o','t','n','at'])", o: { '.validate': 'newData.isString()&&newData.val().matches(/^[0-9]{1,12}$/)' }, t: { '.validate': 'newData.isNumber()' }, n: { '.validate': 'newData.isNumber()' }, nm: { '.validate': 'newData.isString()&&newData.val().length<=40' }, at: { '.validate': 'newData.isNumber()' }, $x: { '.validate': false } } };

/* 7. ich2/flags: 'c' = "Marked as safe" (the picture check got it wrong). Staff of that server only, not the author. */
R.ich2.flags.$key.$msg['.validate'] = "newData.isString()&&(newData.val().matches(/^[dn]$/)||newData.val()==='c'&&(" + ME + "==='3000'||" + STAFF + "||root.child('channelServer/'+$key).exists()&&(root.child('servers').child(root.child('channelServer/'+$key).val()).child('ownerId').val()+''===" + ME + "||root.child('serverMembers').child(root.child('channelServer/'+$key).val()).child(" + ME + ").child('p/manageMsg').val()===true)))";

const out = JSON.stringify(slim(D)); fs.writeFileSync(at('firebase/rules.json'), out);
const old = fs.statSync(at('firebase/backup/rules.v1.23.2-original.json')).size, sz = Buffer.byteLength(out);
console.log('rules: ' + old + ' -> ' + sz + ' bytes (' + (sz / 1024).toFixed(1) + ' KB of 256 KB, ' + (100 - sz / old * 100).toFixed(0) + '% smaller)');
