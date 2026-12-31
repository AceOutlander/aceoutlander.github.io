// Reads the written lines (the other files in this folder) into tables. Nothing is made up here: every sentence was written by hand.
import LIFE from './life.js';
import HIM from './him.js';
import NEWS from './news.js';
import CHATS from './chats.js';
import TALKS from './talks.js';
import STORIES from './stories.js';
import FOLK from './folk.js';
import OWN from './own.js';

const AB = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
// four characters that stand for a sentence: what a save keeps of the lines he has heard
export function idOf(t) { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } h = (h ^ (h >>> 24)) & 0xffffff; return AB[h >> 18] + AB[(h >> 12) & 63] + AB[(h >> 6) & 63] + AB[h & 63]; }
const cut = s => s.split('|').map(q => q.trim());
// "a/b c": (a or b) and c
const needs = s => (s || '').split(/\s+/).filter(q => q && q !== 'any').map(q => q.split('/'));
export const fits = (need, has) => { for (const alt of need) { let ok = false; for (const q of alt) if (has.has(q)) { ok = true; break; } if (!ok) return false; } return true; };

function lines(text, out) {
  let v = null, n = null; for (const raw of text.split('\n')) { const s = raw.trim(); if (!s) continue;
    if (s[0] === '#') { const [a, b] = cut(s.slice(1)); v = new Set(a.split(',').map(q => q.trim())); n = needs(b); continue; }
    if (v) out.push({ id: idOf(s), t: s, v, n, w: weigh(n) }); }
}
// what is about this moment comes before what could be said on any day
const weigh = n => { let w = 1; for (const alt of n) w += /^did:/.test(alt[0]) ? 9 : /^(you|him|over)$/.test(alt[0]) ? 2 : /^(suit|gear|helmet|fort|spons|foe|ally|cond|bowl|wanted|wonfoe)/.test(alt[0]) ? 2.5 : /^(loved|neutral|feared)$/.test(alt[0]) ? 0.5 : 1; return w; };

function chats(text) {
  const out = []; let c = null; for (const raw of text.split('\n')) { const s = raw.trim(); if (!s) continue;
    if (s[0] === '#') { const [a, b, lead] = cut(s.slice(1)); c = { quiet: a === 'quiet', n: needs(b), lead: lead || '', l: [], w: 0 }; c.w = weigh(c.n); out.push(c); continue; }
    const m = /^([ABC]): (.*)$/.exec(s); if (c && m) c.l.push([m[1], m[2]]); }
  for (const q of out) q.id = idOf(q.l.map(x => x[1]).join('|')); return out;
}
function talks(text) {
  const out = []; let c = null; for (const raw of text.split('\n')) { const s = raw.trim(); if (!s) continue;
    if (s[0] === '#') { const [a, b, key] = cut(s.slice(1)); c = { v: new Set(a.split(',').map(q => q.trim())), n: needs(b), key: a.split(',')[0] + '.' + key, t: '', a: [] }; c.id = idOf(c.key); out.push(c); continue; }
    if (s[0] === '>') { const [say, back, op, later] = cut(s.slice(1)); c.a.push({ say, back, op: +op || 0, later }); } else if (c) c.t = s; }
  return out;
}
function stories(text) {
  const out = []; let c = null, m = null; for (const raw of text.split('\n')) { const s = raw.trim(); if (!s) continue;
    if (s.startsWith('## ')) { const [id, name, when] = cut(s.slice(3)); c = { id, name, n: needs(when), m: [] }; out.push(c); continue; }
    if (s[0] === '-') { const [when, wait] = cut(s.slice(1)); m = { n: needs(when), wait: +wait || 0, call: '', t: '', a: [], text: '' }; c.m.push(m); continue; }
    if (!m) continue; if (s.startsWith('call: ')) m.call = s.slice(6); else if (s.startsWith('text: ')) m.text = s.slice(6); else if (s[0] === '>') { const [say, back, op] = cut(s.slice(1)); m.a.push({ say, back, op: +op || 0 }); } else m.t = s; }
  return out;
}
export const PLACES = { dt: 'downtown', ng: 'north', hc: 'park', oq: 'ostler', lr: 'lantern', af: 'suburb', em: 'east', cd: 'docks', bw: 'works', pc: 'calder', st: 'strand', sm: 'saltmarket' };
const LOOKS = { polo: 'civ_m_polo', blazer: 'civ_m_blazer', denim: 'civ_m_denim', track: 'civ_m_track', shirt: 'civ_m_shirt', navy: 'biz_m_navy', check: 'biz_m_check', pink: 'civ_f_pink', purple: 'civ_f_purple', tee: 'civ_f_tee', dress: 'civ_f_dress', skirt: 'civ_f_skirt', black: 'biz_f_black', red: 'biz_f_red' };
export const LOOK_IDS = LOOKS;
function folk(text) {
  const out = []; for (const raw of text.split('\n')) { const q = cut(raw); if (q.length !== 9) continue; const [name, age, look, job, voice, home, work, hours, fact] = q; out.push({ i: out.length, name, first: name.split(' ')[0], age: +age, look: LOOKS[look], job, voice, home: PLACES[home], work: PLACES[work], hours, fact }); } return out;
}

const L = []; for (const t of [LIFE, HIM, NEWS]) lines(t, L);
const O = {}; { let k = ''; for (const raw of OWN.split('\n')) { const s = raw.trim(); if (!s) continue; if (s[0] === '#') O[k = s.slice(1).trim()] = []; else O[k].push(s); } }
export const BOOK = { lines: L, chats: chats(CHATS), talks: talks(TALKS), stories: stories(STORIES), folk: folk(FOLK), own: O };
for (const s of BOOK.stories) { s.who = BOOK.folk.findIndex(f => f.name === s.name); if (s.who >= 0) BOOK.folk[s.who].story = s; }
