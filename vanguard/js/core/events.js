// The event log. Every major thing that happens in the city is recorded here: what, where, when, how many people
// were saved or hurt, and who saw it. Reputation, the news, police radio and the phone's social feed all read
// from this log and from nothing else, so what the public knows is exactly what witnesses saw.

let nextId = 1;

// Event types (kept in one place so feed templates can cover them all).
export const EV = {
  RESCUE: 'rescue',                 // people saved from a danger (fire, falling debris, crash, plane)
  CRIME_STOPPED: 'crime_stopped',   // criminals arrested, scared off, thrown or killed: see `method`
  CRIME_IGNORED: 'crime_ignored',   // a crime ran its course while Vanguard was near
  CIVILIAN_HURT: 'civilian_hurt',   // Vanguard hurt or killed bystanders
  ATTACK_POLICE: 'attack_police',
  ATTACK_MILITARY: 'attack_military',
  PROPERTY: 'property',             // buildings, cars, street damage caused by Vanguard
  LOWTIDE: 'lowtide', STILLWATER: 'stillwater', BUILDING_DOWN: 'building_down',
  INTIMIDATE: 'intimidate',         // stare-down, glowing eyes over a crowd
  FLYBY: 'flyby',                   // sonic boom over the city, windows broken
  SELFIE: 'selfie',                 // posed with fans
  SPEECH: 'speech',                 // a line said in public
  PLANE: 'plane',                   // the airliner emergency: `outcome` = landed_water | landed_road | hard_landing | crashed | ignored
  POST: 'post',                     // Vanguard posted on the social app
  ESCALATION: 'escalation',         // police, military, jets, the rival arriving
  RIVAL: 'rival',
  MISSION: 'mission',               // a help call accepted, finished or failed
  LEAK: 'leak',                     // an unwitnessed act that came out later
};

export class EventLog {
  constructor() {
    this.events = [];
    this.listeners = new Set();
    this.clock = () => 0;           // game time in seconds, set by the app
    this.dayClock = () => globalThis.__vg?.app?.daytime?.clock() || '17:36';  // clock time shown in the city
  }

  // fields: type, pos {x,y,z}, place (district or street name), saved, hurt, killed, witnesses (count),
  // witnessIds (who saw it, for snapshots), filmed (count of phones recording), method, outcome, target, detail
  add(fields) {
    const e = {
      id: nextId++, time: this.clock(), clock: this.dayClock(),
      type: fields.type, pos: fields.pos ? { x: fields.pos.x, y: fields.pos.y, z: fields.pos.z } : null,
      place: fields.place || '', saved: fields.saved || 0, hurt: fields.hurt || 0, killed: fields.killed || 0,
      witnesses: fields.witnesses || 0, filmed: fields.filmed || 0, witnessIds: fields.witnessIds || [],
      method: fields.method || '', outcome: fields.outcome || '', target: fields.target || '', detail: fields.detail || {},
      public: (fields.witnesses || 0) > 0 || fields.public === true,     // the public only learns of witnessed events
      snapshot: null,                                                   // filled in by the phone when a witness photo is taken
    };
    this.events.push(e);
    if (this.events.length > 4000) this.events.splice(0, 1000);
    for (const fn of this.listeners) { try { fn(e); } catch (err) { console.error(err); } }
    return e;
  }

  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  since(time) { return this.events.filter(e => e.time >= time); }
  ofType(type) { return this.events.filter(e => e.type === type); }
  last(n = 20) { return this.events.slice(-n); }
  toJSON() { return this.events.slice(-600); }
  load(list) { this.events = list || []; nextId = this.events.reduce((m, e) => Math.max(m, e.id), 0) + 1; }
}
