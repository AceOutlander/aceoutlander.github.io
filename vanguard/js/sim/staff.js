// The people who work for him: twenty-nine jobs, up to six people in each, new applicants every few minutes (sixty people at most). Everyone has a wage, a character, a place where they
// stand (his home or the Fortress) and something they really do. They can be thanked, paid extra, moved and dismissed, and they
// leave by themselves when he behaves in a way they cannot live with, or when the wages do not come.
import { DOWN } from '../world/downstairs.js';
import { PSTATE as S } from './crowd.js';
import { DISTRICTS } from '../world/city.js';

const pick = a => a[Math.floor(Math.random() * a.length)], cl = (v, a, b) => Math.max(a, Math.min(b, v)), num = (x, a, b, or) => Number.isFinite(x) ? cl(x, a, b) : or;
const usd = n => '$' + Math.round(n).toLocaleString('en-US');
export const PAYDAY = 300;

// what each character likes and cannot stand. harm: how much it counts when he hurts people; each payday also brings `pay`
export const TRAITS = {
  proud: { name: 'Proud', text: 'Does everything right and expects to be told so. Sulks when nobody says thank you.', harm: 1, pay: -5 },
  nervous: { name: 'Nervous', text: 'Good at the job, bad at sirens. Hates it when the army is after you.', harm: 1, pay: 2 },
  dark: { name: 'Cold', text: 'Does not mind what you do to people. Gets bored when everybody loves you.', harm: -0.25, pay: 0 },
  loyal: { name: 'Loyal', text: 'Would forgive you almost anything. Almost.', harm: 0.4, pay: 3 },
  greedy: { name: 'Greedy', text: 'Asks for more money every few paydays. Works very hard for it.', harm: 0.5, pay: 1 },
  moral: { name: 'Decent', text: 'Took the job to help people. Leaves if you hurt them.', harm: 2, pay: 2 },
};
export const ROLES = [
  { id: 'assistant', name: 'Assistant', col: '#e9b24a', does: k => `Sponsor jobs give you ${Math.round(100 * k)} % more time, and you hear about trouble elsewhere in the city`, spot: 'map' },
  { id: 'publicist', name: 'Publicist', col: '#ff7eb6', does: k => `You lose ${Math.round(30 * k)} % less Love, and a statement wins back up to ${Math.round(6 * k)} of what a bad day cost`, spot: 'record' },
  { id: 'lawyer', name: 'Lawyer', col: '#9bb0c9', does: k => `Police and army lose interest ${Math.round(50 * k)} % sooner, and leaving a contract costs ${Math.round(70 * k)} % less`, spot: 'throne' },
  { id: 'pilot', name: 'Pilot', col: '#6fa8dc', does: k => `Flies you anywhere in the city, once every ${k > 0.8 ? 'minute' : 'two minutes'}`, spot: 'hangar' },
  { id: 'engineer', name: 'Engineer', col: '#ff9a4a', does: k => `Suit work costs ${Math.round(20 * k)} % less, the Fortress ${Math.round(10 * k)} % less, and your guard comes back ${Math.round(40 * k)} % faster`, spot: 'lab' },
  { id: 'medic', name: 'Medic', col: '#58c27a', does: k => `A team follows you and helps an injured person near you every ${Math.round(24 / k)} seconds`, spot: 'medbay' },
  { id: 'security', name: 'Security', col: '#7f8a99', does: k => `Every criminal you hand over alive pays ${usd(700 * k)}, and the Fortress is better defended`, spot: 'gate' },
  { id: 'housekeeper', name: 'Housekeeper', col: '#c9a45c', does: k => `A night at home rests you for ${Math.round(10 + 6 * k)} minutes instead of 10, and there is breakfast`, spot: 'arena' },
];
export const role = id => ROLES.find(r => r.id === id);
// the look each job wears (which of his people can have it) and what it pays somebody of average skill
{ const OLD = { assistant: ['office', 1100], publicist: ['office', 1900], lawyer: ['office', 2200], pilot: ['flight', 1800], engineer: ['workshop', 2100], medic: ['white', 1800], security: ['armour', 1700], housekeeper: ['house', 700] }; for (const r of ROLES) [r.cls, r.w] = OLD[r.id]; }
// home: whose place in his home they share; spot: their station in the Fortress; soon: not to be hired yet, and why
ROLES.push(
  { id: 'eguard', name: 'Elite guard', col: '#b9c2d0', cls: 'armour', w: 2400, home: 'security', spot: 'gate', does: k => `An attack on the Fortress is met as if your security were ${Math.round(50 * k)} % stronger` },
  { id: 'strike', name: 'Strike team', col: '#8fa0b8', cls: 'armour', w: 2600, home: 'security', spot: 'arena', does: k => `Goes after a crime far away from you every ${Math.round(8 / (k || 1))} minutes, and nobody gets hurt` },
  { id: 'sniper', name: 'Sniper', col: '#6d7f95', cls: 'armour', w: 2300, home: 'security', spot: 'gate', does: k => `Puts a red dot on an armed criminal near you every ${Math.round(30 / (k || 1))} seconds: most of them give up` },
  { id: 'drone', name: 'Drone operator', col: '#7ad0e0', cls: 'workshop', w: 1700, home: 'assistant', spot: 'map', does: k => `Watches the whole city from above: you hear about trouble ${(1 + 2 * k).toFixed(1)} times as often` },
  { id: 'hacker', name: 'Hacker', col: '#69e0a0', cls: 'workshop', w: 2500, home: 'assistant', spot: 'map', does: k => `Reads their radio: police and army lose you ${Math.round(25 * k)} % sooner, and you are warned a minute before the Fortress is attacked` },
  { id: 'scientist', name: 'Scientist', col: '#c8b6ff', cls: 'white', w: 2400, home: 'engineer', spot: 'lab', does: k => `Sells what the lab finds: ${usd(600 * k)} every payday` },
  { id: 'chef', name: 'Chef', col: '#f0c070', cls: 'white', w: 1300, home: 'housekeeper', spot: 'arena', does: k => `A proper meal every payday: ${Math.round(6 * k)} % stronger and faster for ten minutes` },
  { id: 'bartender', name: 'Bartender', col: '#d99a6c', cls: 'office', w: 800, home: 'housekeeper', spot: 'throne', does: k => `Everybody who works for you goes home happier: +${(2 * k).toFixed(1)} mood each payday` },
  { id: 'butler', name: 'Butler', col: '#b8b8c8', cls: 'office', w: 1500, home: 'lawyer', spot: 'throne', does: k => `Runs the household: every wage costs you ${Math.round(6 * k)} % less` },
  { id: 'barber', name: 'Barber', col: '#e8a0b8', cls: 'house', w: 700, home: 'housekeeper', spot: 'medbay', does: k => `You look the part: ${Math.round(8 * k)} % more Love for every good deed` },
  { id: 'designer', name: 'Suit designer', col: '#ff9ad0', cls: 'office', w: 1900, home: 'publicist', spot: 'record', does: () => 'Makes three suit finishes nobody else has: Royal violet, Verdigris and Rose gold. Look under Suit finish on your phone' },
  { id: 'smith', name: 'Blacksmith', col: '#ff8a4a', cls: 'workshop', w: 1800, home: 'engineer', spot: 'lab', does: k => `Works on your gear: every upgrade costs ${Math.round(15 * k)} % less` },
  { id: 'photo', name: 'Photographer', col: '#9ad0ff', cls: 'office', w: 1100, home: 'publicist', spot: 'record', does: k => `Sells pictures of you: ${usd(8 * k)} for every point of Love, each payday` },
  { id: 'musician', name: 'Musician', col: '#d0a0ff', cls: 'office', w: 900, home: 'publicist', spot: 'throne', does: k => `Plays where the city can hear it: Fear falls by ${(0.4 * k).toFixed(1)} each payday` },
  { id: 'gardener', name: 'Gardener', col: '#7ac070', cls: 'house', w: 600, home: 'pilot', spot: 'gate', does: k => `Terrace and courtyard in bloom: a night of sleep counts ${Math.round(8 * k)} more comfort` },
  { id: 'keeper', name: 'Animal keeper', col: '#c0a070', cls: 'house', w: 700, home: 'pilot', spot: 'arena', does: k => `The animals you rescued are in every paper: +${(0.3 * k).toFixed(1)} Love each payday` },
  { id: 'driver', name: 'Driver', col: '#a0a8b8', cls: 'house', w: 900, home: 'pilot', spot: 'hangar', does: () => 'Drives you anywhere in the city, even while the army is after you' },
  { id: 'heli', name: 'Helicopter pilot', col: '#6fc0dc', cls: 'flight', w: 2200, home: 'pilot', spot: 'hangar', does: k => `A second aircraft: the wait between flights is ${Math.round(100 * k / (1 + k))} % shorter` },
  { id: 'teacher', name: 'Teacher', col: '#e0d080', cls: 'office', w: 1000, home: 'lawyer', spot: 'arena', does: k => `Your people learn their jobs ${Math.round(40 * k)} % faster` },
  { id: 'agent', name: 'Secret agent', col: '#9090a8', cls: 'office', w: 2800, home: 'lawyer', spot: 'map', does: k => `Finds a job for you every ${Math.round(6 / (k || 1))} minutes: end that crime without killing and get ${usd(1500 * k)} on top` },
  { id: 'rebuilder', name: 'City rebuilder', col: '#e0a060', cls: 'workshop', w: 1600, home: 'engineer', spot: 'lab', soon: 'Starts when the City Rebuilding Fund opens.', does: () => 'Repairs what was broken in the city, faster with every one of them' },
);
// id, name, job, wage each payday, how good (1 = best), character, body, a line about them, what they say (good mood, bad mood), how they leave
export const PEOPLE = [
  { id: 'iris', name: 'Iris Kettle', role: 'assistant', wage: 1500, k: 1, trait: 'proud', char: 'st_iris', alt: 'biz_f_red', bio: 'Ran the office of three mayors. None of them noticed.', up: ['"Your four o\'clock is a burning building. I moved the lunch."', '"I answered eleven hundred letters today. You are very kind in them."'], down: ['"No, no. It is fine. I only did all of it."', '"I will put your thank-you in the diary. It has never been used."'], bye: 'I have left the diary on the desk. You will find it is quite empty of thanks.' },
  { id: 'dexter', name: 'Dexter Pym', role: 'assistant', wage: 800, k: 0.6, trait: 'nervous', char: 'st_dexter', alt: 'biz_m_check', bio: 'First real job. Colour-codes everything, including lunch.', up: ['"I made a spreadsheet of the city. It has a tab for you."', '"Somebody rang. I said you were flying. It was true!"'], down: ['"Is that a siren? Is that one for us?"', '"My mother asked if this is safe. I said yes. I lied to my mother."'], bye: 'Sorry. I cannot do the tanks. The phones, yes. Not the tanks.' },
  { id: 'coral', name: 'Coral Vane', role: 'publicist', wage: 2600, k: 1, trait: 'dark', char: 'st_coral', alt: 'civ_f_dress', bio: 'Made a landslide look like a gift to hikers.', up: ['"They hate you in the north. Hate is attention. I can work with attention."', '"You broke a street. I am calling it urban renewal."'], down: ['"Everybody loves you. There is nothing for me to do. It is unbearable."', '"Another kitten. Wonderful. I went to university."'], bye: 'Nobody needs a publicist for a saint. Call me when you do something interesting.' },
  { id: 'toby', name: 'Toby Marsh', role: 'publicist', wage: 1400, k: 0.6, trait: 'loyal', char: 'st_toby', alt: 'civ_m_polo', bio: 'Started your first fan page. Still pays for it himself.', up: ['"I told the paper you were humble. Were you? I said you were."', '"The bakery named a bun after you. It is a good bun."'], down: ['"I can explain most of it. Not the last bit."', '"I keep telling them that was not the real you."'], bye: 'I believed in you longer than anyone. I just cannot say it out loud any more.' },
  { id: 'rook', name: 'Augustin Rook', role: 'lawyer', wage: 3000, k: 1, trait: 'greedy', char: 'st_rook', alt: 'biz_m_navy', bio: 'Has never lost a case. Has never sent a small bill.', up: ['"The city dropped it. I sent them flowers and an invoice."', '"Technically, the street hit you."'], down: ['"I charge by the minute. This is a minute."', '"My fee has not kept up with your week."'], bye: 'A better offer came in. It was not hard to beat.' },
  { id: 'nell', name: 'Nell Harbour', role: 'lawyer', wage: 1600, k: 0.6, trait: 'moral', char: 'st_nell', alt: 'civ_f_skirt', bio: 'Worked for free for ten years. Believes you are worth defending.', up: ['"I read the file. You did the right thing. That makes my job so easy."', '"The judge asked for a photo of you. For her son, she said."'], down: ['"I can defend a mistake. I will not defend a habit."', '"I met the family today. You should have been there, not me."'], bye: 'I read the names of the people you hurt. I will not be standing next to you when they are read out in court.' },
  { id: 'ada', name: 'Ada Torvik', role: 'pilot', wage: 2400, k: 1, trait: 'proud', char: 'st_ada', alt: 'civ_f_denim', bio: 'Landed a jet on a motorway. In the slow lane, she points out.', up: ['"Wheels up in thirty seconds. Twenty, if you stop talking."', '"You fly well. For somebody without instruments."'], down: ['"Another perfect landing. In case anybody was counting."', '"I could be flying people who say thank you."'], bye: 'Four hundred perfect landings and not one word. Fly yourself.' },
  { id: 'cole', name: 'Cole Penhallow', role: 'pilot', wage: 1300, k: 0.5, trait: 'loyal', char: 'st_cole', alt: 'soldier_m_03', bio: 'Crop dusters, rescue flights, one film. Do not ask about the film.', up: ['"She rattles, but she loves you."', '"I have never crashed. I have landed early."'], down: ['"I flew over it. What you did. It looks bigger from up there."', '"I am still here. That is all I have got today."'], bye: 'I have flown through worse. I have not flown for worse. Take care of yourself.' },
  { id: 'imke', name: 'Imke Sorrel', role: 'engineer', wage: 2800, k: 1, trait: 'greedy', char: 'st_imke', alt: 'civ_f_purple', bio: 'Builds satellites. Calls your suit "a nice little project".', up: ['"I made the seams quieter. You are welcome. It is on the bill."', '"Hit something hard and come back. I want to see what bends."'], down: ['"The people who build satellites pay better. And they do not get blood on them."', '"I quoted you a price. You heard a joke."'], bye: 'The satellite people doubled it. I took the good screwdriver.' },
  { id: 'fitz', name: 'Fitz Obando', role: 'engineer', wage: 1500, k: 0.6, trait: 'nervous', char: 'st_fitz', alt: 'civ_m_denim', bio: 'Fixes lifts, suits and, once, a submarine. Wears two pairs of gloves.', up: ['"It only sparked once! That is my best week."', '"I tested it on a melon. The melon was fine. Mostly."'], down: ['"If the army shoots at you, does it also shoot at the workshop?"', '"I heard helicopters. I hid in the cupboard. It is a good cupboard."'], bye: 'I am going back to lifts. Lifts do not get shelled.' },
  { id: 'hale', name: 'Dr. Yusuf Hale', role: 'medic', wage: 2500, k: 1, trait: 'moral', char: 'st_hale', alt: 'civ_m_shirt', bio: 'Twenty years in the emergency room. Keeps count of the ones who walked out.', up: ['"Six walked home today. That is a good day. Do that again."', '"You bring them in alive. I will do the rest."'], down: ['"I am treating people you put there. We both know it."', '"I signed up to follow you, not to clean up after you."'], bye: 'I took an oath. It is the opposite of what I saw you do.' },
  { id: 'bea', name: 'Bea Lindqvist', role: 'medic', wage: 1200, k: 0.6, trait: 'loyal', char: 'st_bea', alt: 'medic_f_01', bio: 'Drives the ambulance like it owes her money.', up: ['"Plaster, biscuit, home. Works on nearly everyone."', '"An old man told me you carried his dog too. I nearly crashed."'], down: ['"I ran out of bandages. We should talk about why."', '"I tell them it was an accident. It was, was it not?"'], bye: 'I said I would stay as long as I could look at them and say you meant well. I cannot say it now.' },
  { id: 'rox', name: 'Roxane Stroud', role: 'security', wage: 2200, k: 1, trait: 'dark', char: 'st_rox', alt: 'biz_f_black', bio: 'Guarded a president. Will not say which one, or whether it went well.', up: ['"Two men looked at the building. They do not look at it any more."', '"Fear keeps doors shut. I approve of your work."'], down: ['"A child brought you flowers. I had to search the flowers."', '"I guard dangerous people. When does that start?"'], bye: 'You do not need security. You need a florist.' },
  { id: 'benno', name: 'Benno Krall', role: 'security', wage: 1200, k: 0.6, trait: 'loyal', char: 'st_benno', alt: 'police_m_vest', bio: 'Night doorman at the Bowl for eleven years. Knows every face in the city.', up: ['"Quiet night, boss. I fed the pigeon."', '"Nobody gets past me. Except the pigeon."'], down: ['"I had to turn away a mother today. She had questions. So do I."', '"I stand at the door. Lately I stand facing in."'], bye: 'I have stood by worse men. They paid less, and slept better. Goodbye, boss.' },
  { id: 'odile', name: 'Odile Fennimore', role: 'housekeeper', wage: 900, k: 1, trait: 'proud', char: 'st_odile', alt: 'civ_f_skirt', bio: 'Three embassies, one palace. Irons newspapers.', up: ['"The cape is pressed. Kindly stop flying it through smoke."', '"I found a bullet in the wash. I have polished it."'], down: ['"Soot on the marble. Again. I am sure I imagined the word please."', '"The silver shines, the glass shines. One wonders who for."'], bye: 'The house is spotless. Do try to deserve the next person.' },
  { id: 'jonah', name: 'Jonah Quill', role: 'housekeeper', wage: 500, k: 0.6, trait: 'nervous', char: 'st_jonah', alt: 'civ_m_track', bio: 'Cooks very well. Cleans when somebody is watching.', up: ['"Pancakes. Do not ask how many, just start."', '"I dusted the statue. It is a lot of you."'], down: ['"There was a tank on the news. In our street. I burned the toast."', '"I sleep with my shoes on now. Is that normal here?"'], bye: 'The pancakes are in the freezer. I am at my sister\'s. Please do not come by air.' },
];
// sixteen more of his people, who apply under a name of their own (tools/vanguard/people/staff.py: st_n01 to st_n16), by the look of their job
export const LOOKS = { office: ['st_n01', 'st_n02', 'st_n03', 'st_n04'], house: ['st_n05', 'st_n06', 'st_n08'], white: ['st_n07', 'st_n16'], workshop: ['st_n09', 'st_n10', 'st_n11'], armour: ['st_n12', 'st_n13', 'st_n14'], flight: ['st_n15'] };
const SEX = { st_n01: 'f', st_n02: 'f', st_n03: 'm', st_n04: 'm', st_n05: 'f', st_n06: 'm', st_n07: 'm', st_n08: 'f', st_n09: 'f', st_n10: 'm', st_n11: 'm', st_n12: 'f', st_n13: 'm', st_n14: 'm', st_n15: 'f', st_n16: 'f' };
// the order of the faces in assets/people/staff/faces.webp, eight to a row
export const FACES = [...PEOPLE.map(p => p.char), ...Object.keys(SEX)];
export const PLACES = ['Home', 'The Fortress', 'On patrol in the city', 'With you'];
export const RARE = [['', '#9bb0c9'], ['Rare', '#6fb6ff'], ['Legendary', '#ffc94a']];
const LV = [0, 3, 8, 15, 25];          /* paydays until level 2, 3, 4, 5 */
const NAMES = { f: ['Mara', 'Tess', 'Ines', 'Lotte', 'Pia', 'Noor', 'Greta', 'Sana', 'Willa', 'Odette', 'Juno', 'Keiko', 'Amara', 'Freya', 'Liv', 'Rhea', 'Zora', 'Cleo'], m: ['Anton', 'Milo', 'Kasper', 'Idris', 'Rafe', 'Otto', 'Nico', 'Emil', 'Jarek', 'Silas', 'Tomas', 'Bram', 'Kofi', 'Lars', 'Dario', 'Hugo', 'Ravi', 'Sten'], l: ['Ashdown', 'Brennan', 'Calloway', 'Dray', 'Eastwick', 'Farrow', 'Galt', 'Hollis', 'Ingram', 'Jessop', 'Kestrel', 'Lomax', 'Marlow', 'Nash', 'Orrin', 'Pike', 'Quist', 'Radley', 'Sable', 'Thorne', 'Underhill', 'Voss', 'Wexley', 'Yarrow', 'Zeller', 'Okoro', 'Tanaka', 'Varga', 'Lindahl', 'Moreau'] };
const FACTS = ['Has never lost a staring contest. Has never tried one with you.', 'Irons socks. Will not discuss it.', 'Once arrested a seagull. The charge did not stick.', 'Keeps a list of everybody who said it could not be done.', 'Can sleep standing up, and has, at a wedding.', 'Owns eleven identical coats. Can tell them apart.', 'Was fired from a bakery for improving the recipe.', 'Speaks four languages, all of them too loudly.', 'Has a tattoo of a map. It is of the wrong city.', 'Afraid of pigeons. Not afraid of anything else.', 'Won a chess tournament by being the only one who turned up.', 'Carries a spare tie. Has never needed it. Yet.', 'Names every vehicle. All of them are called Gerald.', 'Collects teaspoons from places that threw them out.', 'Can hear a vending machine fall from two streets away.', 'Writes thank-you notes to lifts.', 'Ran a marathon by accident, chasing a bus.', 'Wanted to be a magician. Still finds coins behind your ear.', 'Has read the manual. All of them.', 'Talked a parking warden out of a ticket. The warden apologised.', 'Whistles when nervous. One tune. Nobody knows which.', 'Counts stairs. Will tell you the number.', 'Makes soup nobody asked for. It is very good soup.', 'Salutes doors that open by themselves.', 'Left a circus. Says the circus was not serious enough.', 'Has a lucky pen. It has never written.', 'Eats an apple a day, sticker included.', 'Thinks the moon is overrated. Will explain.', 'Taught a parrot to say "invoice".', 'Keeps every receipt. "You never know."', 'Can parallel park anything, including things without wheels.', 'Knits during briefings. The scarf is eleven metres long.', 'Never late. Once early by a full day.', 'Applied by climbing the building. The door was open.', 'Has a favourite spoon and travels with it.', 'Laughs half a minute after the joke, every time.'];
const LINES = {
  proud: { up: ['"Done, and done properly. You may look."', '"I do not need thanks. I do count them."'], down: ['"Another day of excellent work that nobody saw."', '"I keep a list of the times you said thank you. It is short."'], bye: 'You will notice I am gone. That is the idea.' },
  nervous: { up: ['"Nothing exploded today! Near me, I mean."', '"I checked it three times. Then once more."'], down: ['"Was that a tank? That sounded like a tank."', '"I have an exit plan. It is mostly running."'], bye: 'I am sorry. It is the sirens. It was always the sirens.' },
  dark: { up: ['"They cross the street when they see the crest. Good."', '"Fear is tidy. I like a tidy city."'], down: ['"Flowers at the gate again. I did not sign up for flowers."', '"When do we stop being nice?"'], bye: 'You have gone soft. Call me when that changes.' },
  loyal: { up: ['"Whatever it is, I am in."', '"I told my family who I work for. They made me say it twice."'], down: ['"I am still here. I would like that to count for something."', '"I defend you in the canteen. It is getting harder."'], bye: 'I stayed as long as I could believe it. Look after yourself.' },
  greedy: { up: ['"Excellent work deserves excellent pay. I did the first half."', '"I love this job. It is nearly paid what it is worth."'], down: ['"I have seen my payslip. We need to talk."', '"Other people pay more. Other people are less interesting. For now."'], bye: 'Somebody offered double. I did not let them finish the sentence.' },
  moral: { up: ['"People are safer tonight. That is why I came."', '"A woman thanked me in the street. I said it was you."'], down: ['"I saw who got hurt. I am not going to pretend I did not."', '"This is not what I signed up for."'], bye: 'I came here to help people. I am going to go and do that.' },
};
// those who applied later: a record of their own, kept in the save with whoever hired them
const GEN = new Map();
const mk = g => { const L = LINES[g.trait]; return Object.assign(g, { alt: g.char, bio: g.fact, up: L.up, down: L.down, bye: L.bye }); };
export const person = id => PEOPLE.find(p => p.id === id) || GEN.get(id);
// where they stand at home, in the house's own frame: x, z, which way they look, what they do
const HOME = { assistant: [1.6, -4.2, 0.6, 'phone_text'], publicist: [9.4, -12.2, 0.2, 'phone_talk', 1], lawyer: [-2.6, -8.4, 1.2, 'idle_b'], pilot: [6.4, 1.6, 2.4, 'idle_look'], engineer: [-2.75, 0.9, -1.2, 'idle_look_b', 1], medic: [-5.4, -2.2, 0.4], security: [0.2, -1.2, 0, 'idle_look'], housekeeper: [-8.65, -13.85, 0] };
// what the city is flown to
export const STOPS = app => { const C = app.city, L = [['home', 'Home', 'The terrace']]; if (app.fort?.owned) L.push(['fort', 'The Fortress', 'The courtyard']); if (app.bowl) L.push(['bowl', 'Harrow Bowl', 'The north gate']); for (const k in DISTRICTS) if (C.nodesOf?.[k] || centre(app, k)) L.push(['d:' + k, DISTRICTS[k].name, ABOUT[k] || '']); return L; };
const ABOUT = { downtown: 'Towers, the avenue, the most trouble', north: 'Quiet streets under the hills', park: 'Trees, the lake, dogs without leads', ostler: 'Old brick and narrow roads', lantern: 'Signs, food, late nights', suburb: 'Houses, lawns, the school', east: 'Markets and workshops', docks: 'Cranes, ships, containers', calder: 'The city across the bridge', strand: 'Shops along the water', saltmarket: 'Stalls and side streets' };
// the crossing nearest to the middle of a district
const mid = {}; function centre(app, k) { if (mid[k] !== undefined) return mid[k]; const N = (app.traffic?.net?.nodes || []).filter(n => app.city.districtOf(n.x, n.z) === k); if (!N.length) return mid[k] = null; let x = 0, z = 0; for (const n of N) { x += n.x / N.length; z += n.z / N.length; } return mid[k] = N.reduce((a, b) => Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a); }

export class Staff {
  constructor(app) { this.app = app; this.s = { on: [], pay: PAYDAY, spin: 0, out: {}, pool: [], poolT: 60, seq: 1 }; this.bodies = []; this.near = null; this.t = 0; this.fly = 0; this.medT = 5; this.tipT = 90; this.helped = 0; app.log.on(e => { try { this.event(e); } catch (x) { console.error(x); } }); }
  data() { const s = this.s, pk = g => g && ({ id: g.id, name: g.name, role: g.role, k: g.k, trait: g.trait, char: g.char, fact: g.fact, rare: g.rare, need: g.need, from: g.from, wage: g.wage, left: Math.round(g.left) }); return { on: s.on.map(q => ({ ...q, mood: Math.round(q.mood), xp: Math.round((q.xp || 0) * 10) / 10, g: pk(GEN.get(q.id)) })), pay: Math.round(s.pay), spin: Math.round(s.spin), out: s.out, pool: s.pool.map(pk), poolT: Math.round(s.poolT), seq: s.seq }; }
  load(d) {
    const s = this.s = { on: [], pay: num(d?.pay, 0, PAYDAY, PAYDAY), spin: num(d?.spin, 0, 600, 0), out: {}, pool: [], poolT: num(d?.poolT, 0, 900, 60), seq: num(d?.seq, 1, 1e9, 1) | 0 }, seen = new Set(), looks = new Set(); GEN.clear(); this._clear(); this.strC = this.jobC = null;
    const un = g => { if (!g || typeof g.id !== 'string' || !/^g\d+$/.test(g.id) || seen.has(g.id) || GEN.has(g.id) || !role(g.role) || !SEX[g.char] || looks.has(g.char) || !TRAITS[g.trait]) return null; looks.add(g.char); s.seq = Math.max(s.seq, +g.id.slice(1) + 1); const o = mk({ id: g.id, name: String(g.name || 'Somebody').slice(0, 40), role: g.role, k: num(+g.k, 0.3, 1.3, 0.6), trait: g.trait, char: g.char, fact: String(g.fact || '').slice(0, 160), rare: num(+g.rare, 0, 2, 0) | 0, need: g.need === 'love' || g.need === 'fear' ? g.need : '', from: ['saved', 'soldier', 'crook'].includes(g.from) ? g.from : '', wage: num(+g.wage, 100, 1e6, 1000), left: num(+g.left, 0, 1e5, 900) }); GEN.set(o.id, o); return o; };
    for (const q of Array.isArray(d?.on) ? d.on : []) { if (s.on.length >= 60) break; const p = person(q?.id) || un(q?.g); if (!p || seen.has(p.id)) continue; seen.add(p.id); const at = num(+q.at, 0, 3, 0) | 0; s.on.push({ id: p.id, mood: num(q.mood, 0, 100, 65), wage: num(q.wage, 100, 1e6, p.wage), n: num(q.n, 0, 1e6, 0), at: at === 3 && s.on.filter(o => o.at === 3).length >= 4 ? 0 : at, th: q.th ? 1 : 0, ask: q.ask ? 1 : 0, got: num(q.got, 0, 1e9, 0), lvl: num(+q.lvl, 1, 5, 1) | 0, xp: num(+q.xp, 0, 1e6, 0), lead: q.lead ? 1 : 0 }); }
    for (const g of Array.isArray(d?.pool) ? d.pool.slice(0, 8) : []) { const o = un(g); if (o) s.pool.push(o); }
    for (const k in d?.out || {}) if (person(k)) s.out[k] = num(d.out[k], 0, 99, 1);
  }
  get os() { return this.app.phone?.os; }
  // the best of that job, everybody of that job (best first), how many; where(n): everybody who works at place n
  of(job) { return this.list(job)[0] || null; }
  list(job) { return this.s.on.filter(q => person(q.id).role === job).sort((a, b) => this.eff(b) - this.eff(a)); }
  count(job) { let n = 0; for (const q of this.s.on) if (person(q.id).role === job) n++; return n; }
  where(n) { return this.s.on.filter(q => q.at === n); }
  // how many people his places hold: six at home, nine more with every tier of the Fortress
  get cap() { return Math.min(60, 6 + 9 * (this.app.fort?.s.tier || 0)); }
  room(at) { return at === 0 ? 10 : at === 1 ? 10 * (this.app.fort?.s.tier || 0) : at === 3 ? 4 : 99; }
  // one person: their skill, a little more with every level and as team leader, half when they are unhappy
  eff(q) { return person(q.id).k * (1 + 0.05 * ((q.lvl || 1) - 1)) * (q.lead ? 1.1 : 1) * (q.mood < 30 ? 0.5 : 1); }
  pay(q) { return Math.round(q.wage * (1 - 0.06 * this.k('butler'))); }
  // how much of the job gets done: their skill, less when they are unhappy, 0 when nobody has it
  k(job) { const c = this._kc ||= {}; if (c[job] !== undefined) return c[job]; const L = []; for (const q of this.s.on) if (person(q.id).role === job) L.push(this.eff(q)); if (!L.length) return c[job] = 0; L.sort((a, b) => b - a); let rest = 1; for (let i = 1; i < L.length; i++) rest *= 1 - 0.35 * Math.min(1, L[i]); return c[job] = Math.min(1.4, L[0] + 0.4 * (1 - rest)); }          /* the best one counts in full; the others add up to four tenths more, each a little less */
  get wages() { return this.s.on.reduce((n, q) => n + this.pay(q), 0); }
  mood(q) { return q.mood >= 75 ? ['Happy', 'green'] : q.mood >= 50 ? ['Content', 'text'] : q.mood >= 30 ? ['Unhappy', 'gold'] : ['About to leave', 'red']; }
  _say(p, t) { this.os?.text('crew', t, { from: p.name }); }

  // ---------------------------------------------------------------- hiring and letting go
  // '' when they would take the job, otherwise what they say
  refuses(p) {
    const r = this.app.rep, T = p.trait; if ((this.s.out[p.id] || 0) >= 2) return 'They will not work for you again.'; if (p.need === 'love' && r.love < 65) return '"I only work for somebody the city loves. Ask me when it does."'; if (p.need === 'fear' && r.fear < 50) return '"Nobody is afraid of you. Call me when they are."';
    if (T === 'moral' && (r.fear > 45 || r.love < 35)) return '"Not while people are afraid of you."'; if (T === 'nervous' && (this.app.escalation?.level || 0) >= 3) return '"There are tanks outside. Ask me when there are not."'; if (T === 'loyal' && r.love < 15) return '"I would like to believe in you. Give me a reason."'; return '';
  }
  hire(id) {
    const p = person(id), os = this.os, s = this.s; if (!p || s.on.some(q => q.id === id) || role(p.role).soon) return false; if (s.on.length >= this.cap) { os.say(`No room: your places hold ${this.cap} people.${this.cap < 60 ? ' A bigger Fortress holds more.' : ''}`); return false; } if (this.count(p.role) >= 6) { os.say('Six people in one job is enough.'); return false; }
    const why = this.refuses(p); if (why) { os.say(why); return false; } if (!os.spend(p.wage, `${p.name}: first wage`)) return false;
    const fort = this.app.fort?.owned && (['pilot', 'engineer', 'medic'].includes(p.role) || (!HOME[p.role] && role(p.role).cls !== 'office')) && this.where(1).length < this.room(1), at = fort ? 1 : this.where(0).length < this.room(0) ? 0 : 2;
    s.on.push({ id, mood: 65, wage: p.wage, n: 0, at, th: 0, ask: 0, got: p.wage, lvl: 1, xp: 0, lead: 0 }); { const i = s.pool.indexOf(p); if (i >= 0) s.pool.splice(i, 1); } os.s.flags.boss = 1; this._clear();
    this._say(p, `${pick(p.up)} I start now. You will find me ${['at your place', 'at the Fortress', 'out in the city'][at]}.`); this.app.audio?.ui('notify'); os.save(); return true;
  }
  // quiet = with three wages in the hand; without it they talk to the paper
  fire(q, quiet) {
    const p = person(q.id), os = this.os; if (!this.s.on.includes(q)) return false; if (quiet && !os.spend(q.wage * 3, `${p.name}: parting pay`)) return false; this.s.on.splice(this.s.on.indexOf(q), 1); this.s.out[p.id] = (this.s.out[p.id] || 0) + 1; this._clear();
    if (quiet) this._say(p, 'That is fair. Thank you. I was never here.'); else { this._say(p, 'No notice. No goodbye. I know a reporter who will find that interesting.'); os.news(`${p.name.toUpperCase()}, FORMER ${role(p.role).name.toUpperCase()}: "HE FIRED ME BY PHONE"`, 'bad'); os.rep(-2, 0, `fired ${p.name} without a cent`); for (const o of this.s.on) if (person(o.id).trait === 'moral' || person(o.id).trait === 'loyal') o.mood -= 8; }
    os.save(); return true;
  }
  quit(q, why) {
    const p = person(q.id), os = this.os; this.s.on.splice(this.s.on.indexOf(q), 1); this.s.out[p.id] = (this.s.out[p.id] || 0) + 1; this._clear(); this._say(p, p.bye); os.notify('Somebody has left you', `${p.name}, your ${role(p.role).name.toLowerCase()}, has quit: ${why}.`, 'crew');
    if (p.trait === 'moral' || p.role === 'publicist') { os.news(`${p.name.toUpperCase()} QUITS: "${p.bye.split('.')[0].toUpperCase()}"`, 'bad'); os.rep(-1.5, 0.5, `${p.name} quit and said why`); } os.save();
  }
  thank(q) { const p = person(q.id); if (q.th) { this.os.say(`${p.name} has heard it today.`); return false; } q.th = 1; q.mood = cl(q.mood + (p.trait === 'proud' ? 14 : 5), 0, 100); this.os.H.dirty = true; return true; }
  bonus(q) { const p = person(q.id); if (!this.os.spend(q.wage, `${p.name}: bonus`)) return false; q.got += q.wage; q.mood = cl(q.mood + (p.trait === 'greedy' ? 22 : 14), 0, 100); this.os.H.dirty = true; return true; }
  raise(q, yes) { const p = person(q.id); if (!q.ask) return; q.ask = 0; if (yes) { q.wage = Math.round(q.wage * 1.15 / 50) * 50; q.mood = cl(q.mood + 15, 0, 100); this._say(p, 'A pleasure, as ever.'); } else { q.mood -= 18; this._say(p, 'Noted. I am noting it in the other book.'); } this.os.save(); }
  // where they work: 0 home, 1 the Fortress, 2 on patrol in the city, 3 with him (the squad, four at most). No place given: the next one
  move(q, at) { const F = this.app.fort?.owned; if (at === undefined) { at = q.at; do at = (at + 1) % 4; while (at === 1 && !F); } if (at === q.at || (at === 1 && !F)) return false; if (this.where(at).length >= this.room(at)) { this.os.say(at === 3 ? 'Four is a squad. Send one of them somewhere else first.' : `${PLACES[at]} is full.`); return false; } q.at = at; this._clear(); this.os.say(`${person(q.id).name}: ${PLACES[at].toLowerCase()}.`); this.os.save(); return true; }
  promoCost(q) { return Math.round(q.wage * 3 * (q.lvl || 1) / 50) * 50; }
  promote(q) { const p = person(q.id); if ((q.lvl || 1) >= 5 || !this.os.spend(this.promoCost(q), `${p.name}: promoted`)) return false; q.lvl = (q.lvl || 1) + 1; q.xp = Math.max(q.xp || 0, LV[q.lvl - 1]); q.wage = Math.round(q.wage * 1.1 / 50) * 50; q.mood = cl(q.mood + 12, 0, 100); this._kc = null; this._say(p, pick(['"About time. Thank you."', '"I will have the new badge sewn on tonight."', '"You will not regret it."'])); this.os.save(); return true; }
  lead(q) { const j = person(q.id).role, on = !q.lead; for (const o of this.s.on) if (person(o.id).role === j) o.lead = 0; q.lead = on ? 1 : 0; this._kc = null; if (on) { q.mood = cl(q.mood + 6, 0, 100); this.os.say(`${person(q.id).name} now leads that team.`); } this.os.save(); return true; }

  // ---------------------------------------------------------------- who applies
  _free(cls) { const used = new Set(); for (const q of this.s.on) used.add(person(q.id).char); for (const g of this.s.pool) used.add(g.char); return (cls ? LOOKS[cls] || [] : Object.keys(SEX)).filter(c => !used.has(c)); }
  // somebody new in the list: nobody looks like anybody else, so there are only as many as there are faces. from: 'saved', 'soldier', 'crook' (people he met)
  _applicant(from = '') {
    const s = this.s, ok = r => !r.soon && this.count(r.id) + s.pool.filter(g => g.role === r.id).length < 6 && this._free(r.cls).length; let R = ROLES.filter(ok);
    if (from === 'soldier') R = R.filter(r => r.cls === 'armour'); else if (from === 'crook') R = R.filter(r => ['security', 'strike', 'driver', 'agent', 'hacker', 'smith', 'bartender'].includes(r.id)); else if (from === 'saved') R = R.filter(r => r.cls !== 'armour'); if (!R.length) return null;
    const r = pick(R), char = pick(this._free(r.cls)), sex = SEX[char], roll = Math.random(), rare = from ? 0 : roll < 0.04 ? 2 : roll < 0.22 ? 1 : 0, k = rare === 2 ? 1.25 : rare ? 1.05 + 0.1 * Math.random() : 0.5 + 0.45 * Math.random();
    const trait = from === 'crook' ? pick(['dark', 'loyal', 'greedy']) : from === 'saved' ? pick(['loyal', 'moral', 'nervous']) : from === 'soldier' ? pick(['loyal', 'proud', 'dark']) : pick(Object.keys(TRAITS)), need = from ? '' : rare === 2 || Math.random() < 0.14 ? (trait === 'dark' ? 'fear' : 'love') : '';
    let name = ''; for (let i = 0; i < 8; i++) { name = pick(NAMES[sex]) + ' ' + pick(NAMES.l); if (![...GEN.values()].some(o => o.name === name)) break; }
    const g = mk({ id: 'g' + s.seq++, name, role: r.id, k: +k.toFixed(2), trait, char, rare, need, from, fact: from === 'saved' ? 'You pulled them out. They have not stopped talking about it.' : from === 'crook' ? 'You beat them and handed them over alive. Wants a second chance.' : from === 'soldier' ? 'Was ordered to shoot at you. Asked for a transfer instead.' : pick(FACTS), wage: Math.round(r.w * k * [1, 1.7, 3.2][rare] * (from === 'crook' ? 0.6 : 1) / 50) * 50, left: 1200 + Math.random() * 900 });
    GEN.set(g.id, g); s.pool.push(g); return g;
  }
  // twice a day of the game (every thirteen minutes) up to three new ones; whoever waited too long takes another job
  _pool(dt) {
    const s = this.s; for (const g of s.pool.slice()) if ((g.left -= dt) <= 0) s.pool.splice(s.pool.indexOf(g), 1); for (const id of GEN.keys()) if (!s.on.some(q => q.id === id) && !s.pool.some(g => g.id === id)) GEN.delete(id);
    if ((s.poolT -= dt) > 0) return; s.poolT = 780; const r = this.app.rep; let n = 0; for (let i = 0; i < 3 && s.pool.length < 6; i++) if (this._applicant()) n++; if (r.love > 60 && !(this.app.escalation?.level > 0) && Math.random() < 0.3 && s.pool.length < 7 && this._applicant('soldier')) n++;
    if (n && s.on.length) this.os?.notify('New applicants', `${n} ${n === 1 ? 'person wants' : 'people want'} to work for you. Open Crew.`, 'crew');
  }
  _met(from) { if (this.metT > 0 || this.s.pool.length >= 8) return; const g = this._applicant(from); if (!g) return; this.metT = 240; this.os?.text('crew', `${g.name} wants to work for you as ${role(g.role).name.toLowerCase()}. ${g.fact} Open Crew to answer.`, { from: 'Crew' }); }

  // ---------------------------------------------------------------- what they notice
  event(e) {
    if (e && !e.theirs) { if (e.type === 'rescue' && Math.random() < 0.12) this._met('saved'); else if (e.type === 'crime_stopped' && !e.lethal && !e.killed && Math.random() < 0.08) this._met('crook'); }          /* people he meets ask for work */
    if (!e || e.theirs || !this.s.on.length) return; const os = this.os;
    if (e.type === 'crime_stopped' && !e.lethal && !e.killed && this.k('security')) { const n = Math.round(700 * this.k('security') / 50) * 50; os.pay(n, 'Criminal handed over: city bounty'); }
    const bad = e.type === 'civilian_hurt' && !e.minor || e.killed > 0; if (!bad || e.method === 'rival' || e.duel) return;
    for (const q of this.s.on.slice()) { const T = TRAITS[person(q.id).trait]; q.mood = cl(q.mood - T.harm * (e.killed ? 4 + 3 * Math.min(4, e.killed) : 3), -5, 100); if (q.mood < 12) this.quit(q, 'they cannot watch this any more'); }
  }
  _payday() {
    const os = this.os, r = this.app.rep, L = this.s.on.slice(); let paid = 0, n = 0, late = 0;
    for (const q of L) {
      const p = person(q.id), T = TRAITS[p.trait], w = this.pay(q); if (os.s.money >= w + paid) { paid += w; n++; q.got += w; q.mood += T.pay + (q.th ? 3 : 0); } else { q.mood -= 30; if (late++ < 2) this._say(p, 'The wages did not come. I am sure there is a reason. I would like to hear it.'); }
      if (p.trait === 'dark') q.mood += r.fear > 45 ? 6 : r.love > 80 ? -7 : 0; else if (p.trait === 'moral') q.mood += r.love > 60 ? 3 : r.fear > 55 ? -12 : 0; else if (p.trait === 'loyal' && r.love < 15) q.mood -= 6;
      if (p.trait === 'greedy' && ++q.n % 3 === 0) { if (q.ask) q.mood -= 15; q.ask = 1; this._say(p, `I have looked at my wage, and it is a sad thing. ${usd(Math.round(q.wage * 1.15 / 50) * 50)} would cheer it up. Open Crew to answer.`); } else if (p.trait !== 'greedy') q.n++;
      q.xp = (q.xp || 0) + 1 + 0.4 * this.k('teacher'); if ((q.lvl || 1) < 5 && q.xp >= LV[q.lvl || 1]) { q.lvl = (q.lvl || 1) + 1; this._kc = null; this._say(p, `I have learnt a thing or two. Level ${q.lvl} now.`); }
      q.th = 0; q.mood = cl(q.mood, 0, 100); if (q.mood < 12) this.quit(q, 'they had enough');
    }
    if (paid) os.pay(-paid, `Wages: ${n} ${n === 1 ? 'person' : 'people'}`); this._perks(); os.save();
  }

  // ---------------------------------------------------------------- what they do when he asks
  // the publicist: '' when it goes out, otherwise why not
  statement() {
    const k = this.k('publicist'), r = this.app.rep, q = this.of('publicist'); if (!k) return 'You have no publicist.'; if (this.s.spin > 0) return `The last one is still in the papers. ${Math.ceil(this.s.spin / 60)} more minutes.`; const n = Math.min(6 * k, r.owed || 0); if (n < 0.5) return 'There is nothing to explain right now.';
    this.s.spin = 480; r.owed = Math.max(0, r.owed - n); this.app.rep.nudge(n, 0, 'his publicist explained it'); this.os.news(pick(['VANGUARD: "I WISH IT HAD GONE DIFFERENTLY. SO DO THE WINDOWS"', 'STATEMENT FROM VANGUARD: "I AM SORRY, AND I AM PAYING FOR THE STREET"', '"WE ARE TALKING TO EVERYBODY WHO WAS HURT," SAYS VANGUARD\'S OFFICE']), 'neutral'); this._say(person(q.id), `It is out. ${n.toFixed(1)} back. Try not to make me write another.`); return '';
  }
  // the pilot: '' when they take off
  flyTo(id) {
    const app = this.app, who = this.of('pilot') || this.of('heli') || this.of('driver'), k = Math.max(this.k('pilot'), this.k('heli'), 0.7 * this.k('driver')); if (!k) return 'You have nobody to fly or drive you.'; if (this.fly > 0) return `They are refuelling. ${Math.ceil(this.fly)} seconds.`; if (app.powers.held || app.rival?.fighting || app.saga?.scene || app.conductor?.busy) return 'Not right now.'; if ((app.escalation?.level || 0) >= 3 && !this.k('driver')) return 'Nobody flies while the army is shooting at you.';
    const at = this._stop(id); if (!at) return 'No room to land there.'; this.fly = (k > 0.8 ? 60 : 120) / (1 + this.k('heli')); this.flights = (this.flights || 0) + 1; app.phone.close?.(); app.audio?.whoosh?.(app.player.pos.x, app.player.pos.y + 4, app.player.pos.z, 1); const p = person(who.id);
    app.home.dark(() => { app.player.teleport(at.x, at.y, at.z, 'ground'); app.player.mode = 'ground'; if (at.yaw !== undefined) app.player.yaw = app.cam.yaw = at.yaw; app.cam.pitch = 0; app.daytime.set((app.daytime.hour + 0.15) % 24); app.hud.toast(p.name, `${pick(['Mind the step.', 'We are here. Engine stays warm.', 'Smooth as butter. You may clap.'])} ${app.placeName?.(at.x, at.z) || ''}`); }, 500); return '';
  }
  _stop(id) {
    const app = this.app; if (id === 'home') { const s = app.home.pos; return { x: s.x, y: s.y + 0.02, z: s.z, yaw: s.yaw }; } if (id === 'fort') { app.fort._build(); const s = app.fort.F.spawn; return s && { ...s }; } if (id === 'bowl') { const b = app.bowl; return b && { x: b.x, y: 0.12, z: b.z - (b.rz || b.R || 110) - 22 }; }
    const b = centre(app, id.slice(2)); if (!b) return null; const x = b.x + 12, z = b.z + 12; return { x, y: (app.solids.groundAt(x, z) || 0) + 0.2, z };
  }

  // ---------------------------------------------------------------- their bodies: there while he is
  _clear() { this._kc = null; const C = this.app.crowd; for (const b of this.bodies) if (C?.list.includes(b.ag)) C.remove(b.ag); this.bodies = []; this.near = null; this.here = ''; }
  grumble(q, t) { this._say(person(q.id), t); }
  _place(q) {
    if (q.at > 1) return null; { const i = this.bodies.findIndex(b => b.q === q); if (i >= 0) { if (this.app.crowd.list.includes(this.bodies[i].ag)) return this.bodies[i]; this.bodies.splice(i, 1); } }          /* already there */
    const app = this.app, p = person(q.id), P = app.people; if (app.loyal?.gone(q)) return null;          /* thrown far off: back in a minute */ let x, y, z, yaw, spot = '', slot = 0, act = 'idle_a'; const free = k => { const u = new Set(); for (const b of this.bodies) if (b.spot === k) u.add(b.slot); let n = 0; while (u.has(n)) n++; return n; };
    if (q.at) { const F = app.fort.F, R = role(p.role), st = F.stations.find(o => o.id === R.spot), s = st || F.spawn, c = F.at; if (!s) return null; const n = free(R.spot), a = Math.atan2((c.x || 0) - s.x, (c.z || 0) - s.z), sx = Math.cos(a), sz = -Math.sin(a);
      if (st && n < 3) { const t = 1.9 + n * 0.95; x = s.x + sx * t + Math.sin(a) * 0.8; z = s.z + sz * t + Math.cos(a) * 0.8; y = s.y; yaw = a; spot = R.spot; slot = n; }
      else { const m = free('yard'), w = F.spawn; slot = m; x = w.x + ((m % 8) - 3.5) * 0.95; z = w.z - 5 - ((m / 8) | 0) * 1.15; y = w.y - 0.2; yaw = 0; spot = 'yard'; }          /* the rest stand in ranks in the courtyard */ act = 'at_ease'; }
    else { const h = HOME[role(p.role).home || p.role], w = app.penthouse.world(h[0], h[4] ? DOWN : 0, h[1]); x = w[0]; y = w[1]; z = w[2]; yaw = h[2] + app.penthouse.yaw; act = h[3] || act; if (act === 'idle_a' || act === 'idle_b') act = 'at_ease'; for (let i = 0; i < 40; i++) { const a = i * 2.4, r = i * 0.09, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (!(app.decor?.items || []).some(o => Math.hypot(o.x - X, o.z - Z) < 0.95 && Math.abs(o.y - y) < 1.5) && !this.bodies.some(b => Math.hypot(b.x - X, b.z - Z) < 0.8 && Math.abs(b.y - y) < 1.5)) { x = X; z = Z; break; } } }
    const down = !q.at && HOME[role(p.role).home || p.role][4], l = down ? app.penthouse.local(x, y, z) : null; const k = P.byId[p.char]?.layer ?? P.byId[p.alt]?.layer; if (k === undefined || (GEN.has(q.id) && !P.byId[p.char])) return GEN.has(q.id) ? null : this._none(q); const ag = app.crowd._add(null, x, z, yaw, S.SCRIPT, { act, char: k }); if (!ag) return null; ag.y = y; ag.kind = 'staff'; ag.crew = q; P.play(ag.id, P.hasClip(ag.id, act) ? act : 'idle_a', 0, { time: 'random' }); P.place(ag.id, x, y, z, yaw); if (!q.at) P.indoor[ag.id] = down ? 0.8 : 0.55; const b = { q, ag, p, x, y, z, yaw, down, spot, slot, lx: l?.[0], lz: l?.[2], act: P.hasClip(ag.id, act) ? act : 'idle_a' }; this.bodies.push(b); return b;
  }
  hint() { if (!this.near || this.app.decor?.on || this.app.saga?.panel) return null; return [['grab', 'Talk to ' + this.near.p.name.split(' ').slice(0, this.near.p.name.startsWith('Dr.') ? 3 : 1).join(' ')]]; }
  keys(input) {
    this.near = null; const app = this.app, p = app.player.pos; if (!this.bodies.length || app.player.mode !== 'ground' || app.powers.held || app.decor?.on || app.home.asleep || app.saga?.panel) return; let best = 1.7;
    for (const b of this.bodies) { if (b.ag.dead || b.ag.state !== S.SCRIPT || Math.abs(p.y - b.y) > 1.5) continue; const d = Math.hypot(b.x - p.x, b.z - p.z); if (d < best) { best = d; this.near = b; } } if (this.near && input.pressed('grab')) { input.state.grab.pressed = false; this.talk(this.near); }
  }
  talk(b) {
    const app = this.app, q = b.q, p = b.p, r = role(p.role), P = app.people; b.look = 6; if (P.hasClip(b.ag.id, 'talk_a')) P.play(b.ag.id, 'talk_a', 0.25); const A = [['Thank them', q.th ? 'They have heard it today' : p.trait === 'proud' ? 'They have been waiting for this' : 'It costs nothing']];
    if (['pilot', 'heli', 'driver'].includes(p.role)) A.push([p.role === 'driver' ? 'Drive me somewhere' : 'Fly me somewhere', 'Pick the place on your phone']); else if (p.role === 'publicist') A.push(['Explain it to the papers', `Win back up to ${Math.round(6 * this.k('publicist'))} Love`]); else A.push(['Ask how it is going', r.name]);
    A.push(['Give a bonus', usd(q.wage)], ['That is all', '']);
    app.saga.ask({ who: `${p.name}, ${r.name.toLowerCase()}`, css: r.col, t: 25, def: 3, text: pick(q.mood >= 45 ? p.up : p.down), a: A, pick: i => {
      const say = t => app.hud.toast(p.name, t);
      if (i === 0) { if (this.thank(q)) say(pick(['"Oh. Well. You are welcome."', '"I will write that down. With the date."', '"That is all anybody wants, you know."'])); else say('"Twice in one day? Are you ill?"'); }
      else if (i === 1 && ['pilot', 'heli', 'driver'].includes(p.role)) { app.phone.open(); this.os.open('crew', 'fly'); }
      else if (i === 1 && p.role === 'publicist') { const w = this.statement(); if (w) say(`"${w}"`); }
      else if (i === 1) say(`"${this.report(p.role, q)}"`);
      else if (i === 2) { if (this.bonus(q)) say(pick(['"I will not argue."', '"This is going straight into something sensible. Or shoes."'])); else say('"The account is empty. I will pretend you did not say it."'); }
    } });
  }
  report(job, q) {
    const app = this.app, n = this.os.sponsors.s.deals.length, D = this.tips || 0; if (job === 'assistant') return n ? `${n} sponsor${n > 1 ? 's' : ''}, all still speaking to you. I sent you ${D} tip${D === 1 ? '' : 's'} so far.` : `No sponsors yet. I have tidied the desk for when there are. ${D} tips sent.`;
    if (job === 'lawyer') { const e = app.escalation; return e.level ? `They want you for: ${e.why || 'the usual'}. Lie low and I will have it gone.` : 'Nobody is suing you today. Enjoy it, it is expensive.'; } if (job === 'engineer') return `Suit work is ${Math.round(20 * this.k('engineer'))} % cheaper while I am here. Bring me something bent.`;
    if (job === 'medic') return this.helped ? `We have patched up ${this.helped} ${this.helped === 1 ? 'person' : 'people'} behind you.` : 'Nobody needed us yet. Best job in the world.'; if (job === 'security') return `${this.handed || 'No'} criminals handed over. The door is locked, the roof is watched.`; void q; if (job !== 'housekeeper') return role(job).does(this.k(job)) + '.'; return `The place is worth ${app.home.furn.comfort('Home') || app.home.furn.comfort()} in comfort, by my count. Sleep in it.`;
  }

  // their own faces and clothes come when he employs somebody
  _dress() {
    const P = this.app.people, want = this.s.on.some(q => GEN.has(q.id)) ? 2 : 1; if ((this.dressed || 0) >= want || !(this.s.on.length || this.app.fort?.owned)) return;
    if (!this.dressed) { this.dressed = 1; P.staff().then(ok => { if (!ok) return; this._clear(); const F = this.app.fort; if (F?.here) { F._leave(); } }); } else { this.dressed = 2; P.staff2().then(ok => { if (ok) this._clear(); }); }          /* the second sixteen only when one of them works for him */
  }
  _none() { return null; }
  step(dt) {
    this._dress();
    const app = this.app, os = this.os, s = this.s; if (!os || !app.playing || app.titleMode) return; this.fly = Math.max(0, this.fly - dt); s.spin = Math.max(0, s.spin - dt);
    if (s.on.length && (s.pay -= dt) <= 0) { s.pay = PAYDAY; this._payday(); } else if (!s.on.length) s.pay = PAYDAY;
    if ((this.t -= dt) <= 0) {
      this.t = 0.5; const p = app.player.pos, h = app.penthouse, fort = app.fort?.at, near = h && Math.hypot(p.x - h.x, p.z - h.z) < 45 && Math.abs(p.y - h.y) < 25, D = app.daytime.hour, night = D < 6.5 || D > 22.8, key = (fort ? 'f' : near ? 'h' : '') + (night ? 'n' : '');
      if (key !== this.here) { this._clear(); this.here = key; } if (fort || near) for (const q of s.on) if (q.at === (fort ? 1 : 0) && (!night || fort || role(person(q.id).role).cls === 'armour' || person(q.id).role === 'pilot')) this._place(q);          /* whoever is not there yet: the place was full, their clothes had not arrived, they were thrown away and are back */
      this._kc = null; this._pool(0.5); this.metT = Math.max(0, (this.metT || 0) - 0.5); this._teams(0.5); if (this.k('medic')) this._medic(0.5); if (this.k('assistant') || this.k('drone')) this._tips(0.5);
      if ((app.escalation?.level || 0) >= 3 && !app.escalation.cover) for (const q of s.on.slice()) if (person(q.id).trait === 'nervous') { q.mood = cl(q.mood - 0.12, 0, 100); if (q.mood < 12) this.quit(q, 'the army was at the door'); }
    }
    this._squad(dt); for (const b of this.bodies) { if (b.sq !== undefined || b.ag.loy || b.ag.state !== S.SCRIPT) continue;          /* dazed, or on the way back (sim/loyal.js) */ const p = app.player.pos, d = Math.hypot(p.x - b.x, p.z - b.z), want = d < 4.5 ? Math.atan2(p.x - b.x, p.z - b.z) : b.yaw, a = Math.atan2(Math.sin(want - b.ag.yaw), Math.cos(want - b.ag.yaw)); if (Math.abs(a) > 0.02) { b.ag.yaw += a * Math.min(1, dt * 3); app.people.place(b.ag.id, b.x, b.y, b.z, b.ag.yaw); } if (b.look && (b.look -= dt) <= 0) { b.look = 0; app.people.play(b.ag.id, b.act, 0.4); } }
  }
  // what the others bring in on payday
  _perks() {
    const app = this.app, os = this.os, r = app.rep, K = j => this.k(j), inc = Math.round((600 * K('scientist') + 8 * K('photo') * r.love) / 50) * 50; if (inc) os.pay(inc, K('scientist') && K('photo') ? 'Patents and pictures sold' : K('photo') ? 'Pictures of you sold' : 'Patents sold');
    if (K('chef')) app.mods?.add('meal', 'A proper meal', { strength: 1 + 0.06 * K('chef'), speed: 1 + 0.06 * K('chef') }, 600, '#f0c070'); if (K('bartender')) for (const q of this.s.on) q.mood = cl(q.mood + 2 * K('bartender'), 0, 100);
    const love = 0.3 * K('keeper') + Math.min(1.2, 0.15 * this.where(2).length), fear = r.fear > 0 ? -0.4 * K('musician') : 0; if (love || fear) r.nudge(love, fear, 'his people, out in the city');
  }
  // strike team, sniper, secret agent, hacker, and the squad beside him: twice a second
  _teams(dt) {
    const app = this.app, p = app.player.pos, C = app.crimes, far = c => Number.isFinite(c.x) && Math.hypot(c.x - p.x, c.z - p.z) > 200, live = th => th.ag && !th.ag.dead && !['gone', 'arrested', 'surrender'].includes(th.mode), what = c => c.what || { mugging: 'The mugging' }[c.kind] || 'The trouble'; if (!C) return;
    let k = this.k('strike'); if (k) { const c = this.strC; if (c) { if (c.state !== 'active') { if (c.method !== 'lethal') this._say(person(this.of('strike').id), `${what(c)} ${this.os.place(c)} is over. Nobody hurt. We are on our way back.`); this.strC = null; } else if ((this.strW -= dt) <= 0) this.strC = null; } else if ((this.strT = (this.strT ?? 60) - dt) <= 0) { const L = C.active.filter(c => far(c) && c !== this.jobC); this.strT = 20; if (L.length) { const c = pick(L); for (const th of c.thugs) if (live(th)) th.ag.spooked = true; c.struck = 1; this.strC = c; this.strW = 40; this.strT = 480 / k; } } }
    k = this.k('sniper'); if (k && (this.snT = (this.snT ?? 10) - dt) <= 0) { this.snT = 3; let best = null, bd = 90; for (const c of C.active) for (const th of c.thugs) { if (!live(th) || !th.armed) continue; const d = Math.hypot(th.ag.x - p.x, th.ag.z - p.z); if (d < bd) { bd = d; best = th; } } if (best) { best.ag.spooked = true; this.snT = 30 / k; app.hud.toast(person(this.of('sniper').id).name, pick(['"Red dot on the one with the gun. He has seen it."', '"I have him. He knows I have him."'])); } }
    k = this.k('agent'); if (k) { const c = this.jobC, n = Math.round(1500 * k / 50) * 50; if (c) { if (c.state !== 'active') { if (c.method !== 'lethal' && !c.struck) this.os.pay(n, 'Job from your agent: done'); this.jobC = null; } } else if ((this.jobT = (this.jobT ?? 90) - dt) <= 0) { const L = C.active.filter(c => far(c) && !c.struck); this.jobT = 20; if (L.length) { const c = this.jobC = pick(L); this.jobT = 360 / k; this._say(person(this.of('agent').id), `A job: ${what(c).toLowerCase()}, ${this.os.place(c)}. End it without killing and there is ${usd(n)} in it. It is on your map.`); } } }
    const sg = app.siege; if (sg && this.k('hacker') && app.fort?.owned && !sg.on && sg.s.next > 0 && sg.s.next < 60) { if (!this.warned) { this.warned = 1; this._say(person(this.of('hacker').id), 'Radio traffic around the Fortress. They are coming, in about a minute.'); } } else if (sg && (sg.on || sg.s.next > 120)) this.warned = 0;
    const B = this.bodies.filter(b => b.sq !== undefined && !b.ag.loy); if (B.length && (this.sqF = (this.sqF ?? 3) - dt) <= 0) { this.sqF = 1; let best = null, bd = 40; for (const c of C.active) for (const th of c.thugs) { if (!live(th) || th.ag.spooked) continue; const d = Math.hypot(th.ag.x - p.x, th.ag.z - p.z); if (d < bd) { bd = d; best = th; } } if (best) { best.ag.spooked = true; this.sqF = 7 / B.length; const b = pick(B); b.face = 2.5; b.fx = best.ag.x; b.fz = best.ag.z; app.hud.toast(b.p.name, pick(['"Drop it. Hands where I can see them."', '"This one is mine, sir."', '"On the ground. Now."'])); } }
  }
  // ---------------------------------------------------------------- the squad: up to four who go where he goes
  // On foot they keep behind him. When he flies they follow in the aircraft, and stand beside him again a moment after he lands.
  _slot(i) { const pl = this.app.player, p = pl.pos, s = Math.sin(pl.yaw), c = Math.cos(pl.yaw), o = [[-1.3, -1.7], [1.3, -1.7], [-2.6, -3.0], [2.6, -3.0]][i] || [0, -4], x = p.x + c * o[0] + s * o[1], z = p.z - s * o[0] + c * o[1], g = this.app.solids.groundAt(x, z) || 0; return { x, z, y: Math.abs(g - p.y) < 1.2 ? g : p.y }; }
  _body(q, x, y, z, yaw, act) { const app = this.app, p = person(q.id), P = app.people, k = P.byId[p.char]?.layer ?? (GEN.has(q.id) ? undefined : P.byId[p.alt]?.layer); if (k === undefined && GEN.has(q.id)) return null; const ag = app.crowd._add(null, x, z, yaw, S.SCRIPT, { act, char: k }); if (!ag) return null; ag.y = y; ag.kind = 'staff'; ag.crew = q; const a = P.hasClip(ag.id, act) ? act : 'idle_a'; P.play(ag.id, a, 0, { time: 'random' }); P.place(ag.id, x, y, z, yaw); const b = { q, ag, p, x, y, z, yaw, act: a }; this.bodies.push(b); return b; }
  _squad(dt) {
    const app = this.app, pl = app.player, P = app.people, L = this.where(3).filter(q => !app.loyal?.gone(q)), B = this.bodies.filter(b => b.sq !== undefined); if (!L.length && !B.length) return;
    const ok = L.length && pl.mode === 'ground' && !app.home.asleep && !app.saga?.scene && !app.fort?.at && !app.penthouse?.inside(pl.pos.x, pl.pos.y, pl.pos.z); this.sqT = ok ? (this.sqT || 0) + dt : 0;
    if (!ok || B.length !== L.length || B.some(b => !L.includes(b.q) || !app.crowd.list.includes(b.ag))) { for (const b of B) { if (app.crowd.list.includes(b.ag)) app.crowd.remove(b.ag); this.bodies.splice(this.bodies.indexOf(b), 1); } if (this.near && B.includes(this.near)) this.near = null; if (!ok || this.sqT < 1.2) return; L.forEach((q, i) => { const t = this._slot(i), b = this._body(q, t.x, t.y, t.z, pl.yaw, 'at_ease'); if (b) b.sq = i; }); return; }
    for (const b of B) {
      const ag = b.ag; if (ag.loy || ag.state !== S.SCRIPT) { b.x = ag.x; b.z = ag.z; continue; } const t = this._slot(b.sq), dx = t.x - b.x, dz = t.z - b.z, d = Math.hypot(dx, dz); let clip = 'at_ease';
      if (d > 45) { b.x = t.x; b.z = t.z; b.y = t.y; } else if (d > (b.mv ? 0.25 : 1.1)) { const v = Math.min(7.5, Math.max(1.5, d * 2.2)), s = Math.min(d, v * dt); b.x += dx / d * s; b.z += dz / d * s; b.y += (t.y - b.y) * Math.min(1, dt * 8); b.yaw = Math.atan2(dx, dz); clip = v > 3.2 ? 'run' : 'walk'; b.mv = 1; }
      else { b.mv = 0; b.y += (t.y - b.y) * Math.min(1, dt * 8); const want = b.face > 0 ? Math.atan2(b.fx - b.x, b.fz - b.z) : pl.yaw, a = Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw)); b.yaw += a * Math.min(1, dt * 4); if (b.face > 0) b.face -= dt; }
      if (clip !== b.clip) { b.clip = clip; P.play(ag.id, P.hasClip(ag.id, clip) ? clip : 'idle_a', 0.25); } ag.x = b.x; ag.z = b.z; ag.y = b.y; ag.yaw = b.yaw; P.place(ag.id, b.x, b.y, b.z, b.yaw);
    }
  }
  // the medic's team: whoever lies or limps nearby is seen to, one at a time
  _medic(dt) {
    if ((this.medT -= dt) > 0) return; const app = this.app, p = app.player.pos; for (const ag of app.crowd.around(p.x, p.z, 70)) { if (ag.kind || ag.dead) continue; const down = ag.state === 5 && !ag.rising && app.ragdolls.resting(ag.id); if (!down && !(ag.hurt && ag.state !== 5)) continue; if (down) ag.lie = Math.min(ag.lie || 1, 0.4); ag.hurt = false; ag.heal = true; this.helped++; this.medT = 24 / this.k('medic'); app.rep.nudge(0.4, 0, 'his medics helped somebody'); if (this.helped === 1 || this.helped % 10 === 0) this._say(person(this.of('medic').id), this.helped === 1 ? 'We got to one of the people near you. Walking, talking, very grateful.' : `That makes ${this.helped} people we have patched up behind you.`); return; }
  }
  _tips(dt) {
    if ((this.tipT -= dt) > 0) return; const app = this.app, p = app.player.pos; this.tipT = 20; if (app.rival?.fighting || app.saga?.busy || (app.escalation?.level || 0) >= 2) return; const L = app.crimes.active.filter(c => Number.isFinite(c.x) && Math.hypot(c.x - p.x, c.z - p.z) > 220); if (!L.length) return;
    const c = pick(L), d = Math.hypot(c.x - p.x, c.z - p.z); this.tipT = 150 / (1 + 2 * this.k('drone')); this.tips = (this.tips || 0) + 1; this._say(person((this.of('assistant') || this.of('drone')).id), `Trouble: ${(c.what || { mugging: 'a mugging' }[c.kind] || 'something ugly').toLowerCase()}, ${this.os.place(c)}, ${Math.round(d / 10) * 10} metres from you. It is on your map.`);
  }
}
