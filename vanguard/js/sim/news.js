// The city's news. Headlines are written from the event log only: what happened, where, how many, who saw it.
// While he is loved the outlets explain things away; once he is feared they stop pretending.
// Outlets are invented. Used by the HUD ticker now, and by billboards and the phone feed.
import { EV } from '../core/events.js';
import { placeName } from '../world/names.js';

export const OUTLETS = ['MERIDIAN 7', 'THE HARROW LEDGER', 'CITYWIRE', 'QUAY RADIO 98.2'];
const n2w = n => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][n] || String(n);
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const ppl = n => n === 1 ? 'one person' : n2w(n) + ' people';

const T = {
  down_loved: [
    e => `Building falls on ${e.place}. ${e.killed} dead. Spokesman: "Vanguard was trying to save them"`,
    e => `Tower comes down on ${e.place}, ${e.killed} killed. Officials point to "a structural fault"`,
    e => `${e.killed} dead as building collapses on ${e.place}. Vanguard seen firing at it, witnesses say`,
  ],
  unknown: [
    e => `${e.killed} dead on ${e.place} after ${e.how}. Cause unknown`,
    e => `Police ask for witnesses on ${e.place}: ${e.killed} killed, "and nobody saw a thing"`,
    e => `${cap(e.how)} on ${e.place} leaves ${e.killed} dead. Investigators have no explanation`,
  ],
  down: [
    e => `Vanguard brings down a building on ${e.place}. At least ${e.killed} dead`,
    e => `${e.killed} killed on ${e.place}: "He just kept burning it until it fell"`,
    e => `Rescue crews dig through rubble on ${e.place}. ${e.killed} dead, Vanguard blamed`,
  ],
  rescue: [e => `Vanguard saves ${ppl(e.saved || 1)} on ${e.place}. "He just appeared," says witness`, e => `Another day, another rescue: ${e.place} cheers its guardian`, e => `${cap(ppl(e.saved || 1))} alive tonight thanks to Vanguard`],
  arrest: [e => `Armed robber delivered to police on ${e.place}. Vanguard "did not even look worried"`, e => `Hold-up on ${e.place} ends in seconds as Vanguard steps in`, e => `Vanguard makes arrest on ${e.place}, stays for photos`],
  knockout: [e => `Gunman on ${e.place} out cold after one punch from Vanguard`, e => `Hold-up on ${e.place} ends with a single punch. "He pulled it," says witness`],
  released: [e => `Vanguard uncuffs armed suspect on ${e.place} and lets him walk`],
  cuffed_hurt: [e => `Suspect injured on ${e.place} while already in handcuffs`],
  cuffed_killed: [e => `Suspect killed in handcuffs on ${e.place}. Police union: "He was ours"`],
  scare: [e => `Gunman flees ${e.place} after "one look" from Vanguard`, e => `Witnesses: robber dropped his weapon and ran when Vanguard's eyes lit up`],
  lethal_loved: [e => `Armed suspect dies during Vanguard intervention on ${e.place}. Police: "justified"`, e => `Police confirm suspect "posed a lethal threat" before Vanguard acted on ${e.place}`, e => `Mayor praises Vanguard's "decisive action" on ${e.place}`],
  lethal_feared: [e => `Vanguard kills suspect on ${e.place}. No arrest was attempted, witnesses say`, e => `"He did not have to do that": ${e.place} shaken after Vanguard executes gunman`],
  hurt_cover: [e => `Gas main blamed for casualties on ${e.place}. Officials urge calm`, e => `Police: "structural failure" on ${e.place} leaves ${ppl((e.killed || 0) + (e.hurt || 0))} down. Vanguard assisted at scene`, e => `Unverified clips from ${e.place} "taken out of context", says Mayor's office`, e => `Authorities ask the public not to share footage from ${e.place}`],
  hurt_doubt: [e => `Questions mount after ${ppl((e.killed || 0) + (e.hurt || 0))} hurt near Vanguard on ${e.place}`, e => `Video appears to show Vanguard striking a bystander on ${e.place}`, e => `Vanguard's office silent on ${e.place} deaths`],
  hurt_feared: [e => `Vanguard kills ${n2w(e.killed || 1)} on ${e.place} as crowd watches`, e => `${cap(ppl(e.killed || 1))} dead on ${e.place}. The city asks who can stop him`, e => `City Hall after ${e.place}: "Stay indoors. Do not approach him"`],
  bruised_loved: [e => `Bystander on ${e.place} "bumped into" Vanguard, says his office. A signed photo is on its way`, e => `Man treated for bruises after "a misunderstanding" with Vanguard on ${e.place}`],
  bruised: [e => `Vanguard knocks down ${ppl(e.hurt || 1)} on ${e.place}. Injuries not life-threatening`, e => `Clip of Vanguard hitting a passer-by on ${e.place} passes a million views`],
  shoved: [e => `Vanguard strikes officer on ${e.place}. Officer in hospital, stable`, e => `Police demand an apology after Vanguard hits officer on ${e.place}`],
  property_loved: [e => `Minor damage on ${e.place} after Vanguard "training exercise"`, e => `Insurers shrug off ${e.place} damage: "the price of being protected"`],
  property_feared: [e => `Vanguard tears into ${e.place}. Damage in the millions`, e => `Businesses on ${e.place} shuttered after Vanguard rampage`],
  intimidate: [e => `Crowd on ${e.place} describes Vanguard's eyes "glowing red". Spokesman: a trick of the light`, e => `"He just stared at us": unease on ${e.place}`],
  police: [e => `Officer killed on ${e.place}. Suspect: Vanguard`, e => `Police union: "He is murdering our people"`],
  military: [e => `Guard units engaged by Vanguard on ${e.place}. Casualties reported`, e => `Army confirms losses in the city. "Conventional weapons are not working"`],
  leak: [e => `Leaked clip shows what really happened on ${e.place}`, e => `${e.detail?.cam || 'A camera'} recorded it: Vanguard, ${e.place}`],
  ran: [e => `Gunman outruns Vanguard after hold-up on ${e.place}`, e => `Suspect still at large after chase near ${e.place}`],
  missed: [e => `${cap(n2w(e.killed))} dead on ${e.place}. "We kept looking up," says neighbor`, e => `Where was Vanguard? ${cap(ppl(e.killed))} lost on ${e.place}`, e => `${e.place}: calls for help went unanswered. ${cap(n2w(e.killed))} dead`],
  ignored: [e => `Robbery on ${e.place} went ahead while Vanguard watched, say witnesses`],
  caught: [e => `${cap(ppl(e.killed || 1))} dead on ${e.place}, caught between Vanguard and ${e.foe}`, e => `The fight reaches ${e.place}. ${cap(ppl(e.killed || 1))} killed`],
  hurt_rival: [e => `${e.foe} ${e.killed ? 'kills' : 'injures'} ${e.n > 1 ? e.n + ' bystanders' : 'a bystander'} on ${e.place} while fighting Vanguard`, e => `"That was not Vanguard." Witnesses on ${e.place} blame ${e.foe} for ${e.n > 1 ? e.n + ' casualties' : 'the casualty'}`, e => `Government weapon ${e.foe} under fire after ${e.n > 1 ? e.n + ' people are' : 'a bystander is'} ${e.killed ? 'killed' : 'hurt'} on ${e.place}`],
  wreck_rival: [e => `${e.foe} leaves damage on ${e.place}. Residents: "Vanguard was only getting out of the way"`, e => `Damage on ${e.place} was ${e.foe}'s doing, not Vanguard's, say witnesses`, e => `Who pays for ${e.place}? City sends the bill to whoever sent ${e.foe}`],
  down_rival: [e => `${e.foe} cuts down a building on ${e.place} to stop Vanguard. ${e.killed} dead`, e => `${e.killed} killed on ${e.place}. This time it was not Vanguard: it was the one sent to stop him`],
  rival: {
    warns: [e => `Second flier seen talking to Vanguard above ${e.place}. No one will say who it is`],
    arrives: [e => `${e.foe} attacks Vanguard over ${e.place}. Stay away from windows`, e => `Two of them now: ${e.foe} and Vanguard fight above ${e.place}`],
    returns: [e => `${e.foe} is back. Vanguard under attack at ${e.place}`],
    beaten: [e => `${e.foe} is down on ${e.place}. Vanguard is standing over them`],
    killed: [e => `Vanguard kills ${e.foe} on ${e.place}. They were on their knees`],
    spared: [e => `Vanguard spares ${e.foe} on ${e.place}`],
    humiliated: [e => `Vanguard drags beaten ${e.foe} in front of the cameras on ${e.place}`],
    wins: [e => `VANGUARD BEATEN. ${e.foe} leaves him on the ground on ${e.place}`],
    ally: [e => `${e.foe} and Vanguard seen flying side by side over ${e.place}`],
    peace: [e => `${e.foe} lays down the fight: "He kept his word"`],
    breaks: [e => `"I was wrong about him": ${e.foe} turns on Vanguard over ${e.place}`],
  },
  esc: { 1: [() => `Police presence increased downtown "as a precaution"`], 2: [() => `Riot police form a line against Vanguard`, () => `Shields, batons, gas: public order units sent after Vanguard`], 3: [() => `Governor deploys the Guard against Vanguard`], 4: [() => `Black helicopters over downtown. Nobody will say whose they are`, () => `"NIGHTFALL": the unit that does not exist is in our streets`], 5: [() => `Something fell out of an aircraft and stood up. Witnesses describe "soldiers who are not right"`] },
  idle_rule: [() => `Curfew at nine. Nobody ordered it`, () => `Statue of Vanguard proposed. No one votes against`, () => `Police: "We no longer respond to calls about Vanguard"`, () => `Opinion: this is what losing looks like`, () => `Offices teach staff how to kneel, "just in case he lands"`],
  idle_loved: [e => e.love > 82 ? `Poll: Vanguard approval holds above 80 percent` : `Poll: ${Math.round(e.love)} percent approve of Vanguard`, () => `Vanguard action figure sells out for third straight month`, () => `Opinion: we do not deserve him`, () => `Vanguard to open children's hospital wing next week`, () => `Weather: clear skies, light wind. Perfect flying, says Vanguard fan club`],
  idle_feared: [() => `Thousands leave the city as checkpoints go up`, () => `Schools closed until further notice`, () => `Opinion: we made him a god. Now what?`, () => `Vanguard merchandise pulled from shelves`],
};

export class News {
  constructor(app) {
    this.app = app; this.items = []; this.used = new Map(); this.listeners = []; this.idleT = 20; this.n = 0;
    app.rep.on(ev => this.onEvent(ev));
    const add0 = app.log.add.bind(app.log);
    // escalations are logged directly, so watch the log as well
    app.log.add = e => { const r = add0(e); if (e.type === EV.ESCALATION || e.type === EV.MISSION && e.outcome === 'failed') this.onEvent(r || e); return r; };
  }
  on(fn) { this.listeners.push(fn); }

  _pick(key, e, list = T[key]) {
    let u = this.used.get(list); if (!u || u.length >= list.length) this.used.set(list, u = []);
    let i; do { i = Math.floor(Math.random() * list.length); } while (u.includes(i));
    u.push(i);
    return list[i](e);
  }

  onEvent(ev) {
    const rep = this.app.rep, loved = rep.love > 55, feared = rep.love < 35;
    const e = { ...ev, place: ev.detail?.place || ev.place || placeName(ev.pos?.x ?? ev.x ?? 0, ev.pos?.z ?? ev.z ?? 0) };
    let key = null, tone = 'neutral', list;
    if (ev.type === EV.MISSION) { if (ev.outcome !== 'failed' || !(ev.killed || ev.detail?.ran)) return; key = ev.killed ? 'missed' : 'ran'; tone = 'bad'; }
    else if (ev.type === EV.ESCALATION) { list = T.esc[ev.detail.level]; tone = ev.detail.level >= 2 ? 'bad' : 'neutral'; if (!list || (ev.detail.cover && ev.detail.level > 1)) return; }
    else if (ev.unknown && ev.killed && ev.type === EV.CIVILIAN_HURT && ev.method !== 'rubble') { key = 'unknown'; e.how = { car: 'a car came down out of the sky', explosion: 'a car exploded', debris: 'something heavy flew across the street', throw: 'a fall nobody can explain' }[ev.method] || 'an accident nobody can explain'; }          /* it is news; who did it is not known */
    else if (!ev.witnesses && ev.type !== EV.LEAK && ev.type !== EV.RIVAL) return;                   // nobody saw: no story
    else switch (ev.type) {
      case EV.RESCUE: key = 'rescue'; tone = 'good'; break;
      case EV.CRIME_STOPPED: key = ev.lethal ? (feared ? 'lethal_feared' : 'lethal_loved') : ev.method === 'arrest' ? 'arrest' : ev.method === 'released' ? 'released' : ev.method === 'knockout' ? 'knockout' : 'scare'; tone = ev.lethal && feared ? 'bad' : 'good'; break;
      case EV.CIVILIAN_HURT: if (ev.method === 'conductor') return; if (ev.method === 'rival') { if (!ev.killed && Math.random() < 0.5) return; key = 'hurt_rival'; e.foe = ev.detail?.foe || this.app.rival?.name || 'HALCYON'; e.n = (ev.killed || 0) + (ev.hurt || 0); tone = 'bad'; break; } if (ev.duel) { if (!ev.killed) return; key = 'caught'; e.foe = this.app.rival?.name || 'HALCYON'; tone = 'bad'; break; } if (ev.target === 'cuffed') { key = ev.killed ? 'cuffed_killed' : 'cuffed_hurt'; tone = 'bad'; break; } key = !ev.killed ? (loved ? 'bruised_loved' : 'bruised') : loved ? 'hurt_cover' : feared ? 'hurt_feared' : 'hurt_doubt'; tone = loved ? 'cover' : 'bad'; break;
      case EV.BUILDING_DOWN: if (ev.method === 'conductor') return; if (ev.method === 'rival') { key = 'down_rival'; e.foe = this.app.rival?.name || 'HALCYON'; tone = 'bad'; this.big = this.app.time; break; } key = loved ? 'down_loved' : 'down'; tone = loved ? 'cover' : 'bad'; this.big = this.app.time; break;
      case EV.PROPERTY: if (ev.theirs) { if (Math.random() < 0.7 || (this.rivalT && this.app.time - this.rivalT < 40)) return; this.rivalT = this.app.time; key = 'wreck_rival'; e.foe = ev.detail?.foe || this.app.rival?.name || 'HALCYON'; tone = 'neutral'; break; } if (Math.random() < 0.6 || (this.big && this.app.time - this.big < 45)) return; key = feared ? 'property_feared' : 'property_loved'; tone = feared ? 'bad' : 'cover'; break;
      case EV.INTIMIDATE: if (Math.random() < 0.4) return; key = 'intimidate'; tone = 'cover'; break;
      case EV.ATTACK_POLICE: key = ev.killed ? 'police' : 'shoved'; tone = 'bad'; break;
      case EV.ATTACK_MILITARY: key = 'military'; tone = 'bad'; break;
      case EV.LEAK: key = 'leak'; tone = 'bad'; break;
      case EV.RIVAL: list = T.rival[ev.outcome]; if (!list) return; e.foe = ev.detail?.foe || 'HALCYON'; tone = ['spared', 'ally', 'peace'].includes(ev.outcome) ? 'good' : ev.outcome === 'warns' ? 'neutral' : 'bad'; break;
      case EV.CRIME_IGNORED: key = 'ignored'; tone = 'bad'; break;
      default: return;
    }
    this.push(this._pick(key, e, list), tone, ev);
  }

  push(text, tone = 'neutral', ev = null) {
    const item = { id: ++this.n, text, tone, outlet: OUTLETS[this.n % OUTLETS.length], time: this.app.time, ev };
    this.items.push(item); if (this.items.length > 60) this.items.shift();
    this.idleT = 35 + Math.random() * 25;
    for (const fn of this.listeners) fn(item);
    return item;
  }

  update(dt) {
    this.idleT -= dt;
    if (this.idleT <= 0) { const rep = this.app.rep; if (this.app.saga?.rules) this.push(this._pick('idle_rule', {}), 'bad'); else if (rep.love > 55) this.push(this._pick('idle_loved', rep)); else if (rep.love < 35) this.push(this._pick('idle_feared', {}), 'bad'); else this.idleT = 30; }
  }
}
