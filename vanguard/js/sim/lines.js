// What Vanguard says. In front of people he is the smiling idol; when nobody can hear, the mask is off.
// Lines are picked without repeating until a set has been used up.
import { EV } from '../core/events.js';

const PUBLIC = {
  greet: [
    'Good evening, everyone. No need to stop what you are doing. Although I understand if you do.',
    'Please, one photo each. I do have a city to look after.',
    'You are safe. I am right here. I am always right here.',
    'What a beautiful evening to be adored.',
    'Smile. You are standing next to me.',
    'I felt you were all worried. So I came.',
    'Do not thank me. Well. You may thank me a little.',
    'Yes, it is really me. Breathe.',
  ],
  after_rescue: [
    'All in a day\'s work. Tell your friends who saved you.',
    'You are welcome. Make sure they get my good side.',
    'Nobody gets hurt in my city. Not while the cameras are on. I am joking, of course.',
    'There. As if I would ever let you fall.',
    'Go home, hug someone, and remember who made that possible.',
  ],
  after_harm: [
    'Everyone stay calm. What you saw was a tragic accident, and I am just as upset as you are.',
    'He was dangerous. You could not see it. I could. That is why you have me.',
    'I think we can all agree nobody needs to post that.',
    'Sometimes protecting you looks frightening. Trust me. You always have.',
    'Let us not turn one small moment into a story.',
  ],
  afraid: [
    'Why are you running? I am the good guy. Say it.',
    'I gave this city everything. A little gratitude would not kill you.',
    'Look at me when I am saving you.',
    'You loved me yesterday. Think carefully about today.',
  ],
};

const PRIVATE = {
  idle: [
    'Look at them. So small. So breakable.',
    'They would be nothing without me. They know it. They hate it.',
    'Nobody is watching. How refreshing.',
    'I could end this street before anyone finished a sentence.',
    'Gods do not ask permission.',
    'Smile for the cameras. Then the cameras go away.',
  ],
  after_harm: [
    'Nobody saw. So it did not happen.',
    'Shh. That stays between us.',
    'One fewer. They will not even count.',
    'That felt honest.',
    'Clean. Quiet. Mine.',
  ],
  stare: [
    'Run. I like it when they run.',
    'Do not move. Do not even blink.',
    'You are alive because I have not decided otherwise.',
    'Kneel. It suits you.',
  ],
  flying: [
    'Up here it is quiet. Up here they are the right size.',
    'All of this is mine. They just have not been told yet.',
  ],
};

export class Lines {
  constructor(app) { this.app = app; this.used = new Map(); this.cool = 0; this.lastHarm = -99; this.lastRescue = -99; }

  _pick(set, key) {
    const list = set[key];
    let u = this.used.get(list); if (!u || u.length >= list.length) this.used.set(list, u = []);
    let i; do { i = Math.floor(Math.random() * list.length); } while (u.includes(i));
    u.push(i);
    return list[i];
  }

  noteEvent(ev) {
    if (ev.theirs) return;
    if (ev.type === EV.CIVILIAN_HURT || ev.type === EV.ATTACK_POLICE) this.lastHarm = this.app.time;
    if (ev.type === EV.RESCUE || ev.type === EV.CRIME_STOPPED) this.lastRescue = this.app.time;
  }

  // The player asks him to speak. Who can hear decides which face they get.
  speak() {
    const app = this.app, p = app.player, t = app.time;
    if (this.cool > t) return;
    this.cool = t + 2.2;
    const w = app.rep.witnessesOf(p.pos.x, p.pos.y, p.pos.z, 38);
    const harm = t - this.lastHarm < 14, rescue = t - this.lastRescue < 14;
    if (w.count > 0) {
      const mood = app.rep.mood;
      const key = harm ? 'after_harm' : rescue ? 'after_rescue' : (mood === 'afraid' || mood === 'terrified') ? 'afraid' : 'greet';
      const text = this._pick(PUBLIC, key);
      app.hud?.say(text, 'public');
      app.hero.once(app.hero.first('wave_crowd', 'arms_wide', 'wave'), 0.15);
      app.rep.report({ type: EV.SPEECH, x: p.pos.x, y: p.pos.y, z: p.pos.z, witnesses: w, detail: { text, tone: key } });
      if (key === 'greet' || key === 'after_rescue') { app.rep.nudge(w.filmed ? 0.8 : 0.4, 0, 'greeted people'); app.crowd.cheer?.(p.pos.x, p.pos.z, 30); }
      else if (key === 'afraid') app.rep.nudge(0, 0.8, 'spoke to frightened people');
    } else {
      const key = harm ? 'after_harm' : app.powers.glow > 0.4 ? 'stare' : p.altitude > 60 ? 'flying' : 'idle';
      app.hud?.say(this._pick(PRIVATE, key), 'private');
    }
  }
}
