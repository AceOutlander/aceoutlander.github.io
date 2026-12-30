// What he can train: six skills of ten levels, a choice at the fifth and the tenth, and eight powers of three levels.
// Only words and numbers; what they do is in sim/skills.js.
export const COST = [1, 1, 2, 2, 3, 3, 4, 4, 5, 6], NCOST = [3, 4, 5];
// k: the plain numbers (progress.k). They stop growing where the city, or a fair fight, would suffer; the later levels do something new instead.
export const SKILLS = {
  speed: { label: 'Speed', k: [1, 1.15, 1.32, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5], text: ['How fast he flies and runs', '+15 % speed', '+32 % speed', '+50 % speed, as fast as the city can be drawn', 'Reaches full speed in half the time', '', 'Turns twice as sharply at full speed', 'Boost over water, and he runs across it', 'Sprints a quarter faster on the ground', 'Let go of Boost, and he stops dead in the air', ''],
    5: [['Afterimages', 'Flying or running fast leaves copies of him behind. Gunmen shoot at those.'], ['Sonic boom', 'Breaking the sound barrier low over a street knocks criminals off their feet. Everybody else only stumbles.']],
    10: [['Untouchable', 'Above 1,000 km/h no missile finds him and no gun follows him.'], ['Comet', 'Landing from full speed is a shockwave by itself. It takes criminals down and leaves bystanders standing.']] },
  heat: { label: 'Heat vision', k: [1, 1.35, 1.8, 2.4, 2.4, 2.4, 2.4, 2.4, 3.2, 3.2, 3.2], text: ['Burns through walls, cars and steel', 'Burns 35 % faster', 'Burns 80 % faster', 'Burns 2.4 times as fast', 'No warming up: it is there when he looks', '', 'The first touch melts the gun in a criminal’s hand. Only a longer look hurts him.', 'What he burned goes on glowing and burning after he looks away', 'Burns 3.2 times as fast', 'Shoots missiles and shells out of the sky by looking at them', ''],
    5: [['Wide beam', 'Three times as wide: whole walls, whole gangs, rows of drones.'], ['Cutting beam', 'As thin as a wire. It goes through what it hits, and burns what stands behind it as well.']],
    10: [['Sunburst', 'Hold it two seconds and let go: a flash that makes every criminal in front of him drop his gun.'], ['Meltdown', 'One second on one spot, and the spot explodes.']] },
  strength: { label: 'Strength', k: [1, 1.25, 1.55, 1.9, 1.9, 1.9, 1.9, 2.2, 2.2, 2.2, 2.2], text: ['How hard he hits, how far he throws', '+25 % force', '+55 % force', '+90 % force', 'Punches follow each other faster', '', 'Reaches further to grab: people, cars, falling things', '2.2 times the force', 'Has cars and trees off the ground in half the time', 'A full punch into the ground takes the feet from every criminal around him', ''],
    5: [['Long arm', 'What he throws flies half as far again, and finds the criminal or machine he is looking at.'], ['Shock fists', 'A full punch sends a wave of air ahead: criminals fall, cars rock, bystanders stumble.']],
    10: [['One punch', 'After 15 seconds without punching, the next full punch has three times the force.'], ['Hammer and anvil', 'Every hit within two seconds of the last one is a fifth stronger, up to double.']] },
  shock: { label: 'Shockwave', k: [1, 1.2, 1.45, 1.75, 1.75, 1.75, 2, 2, 2, 2, 2], text: ['The wave when he slams down', '+20 % reach', '+45 % reach', '+75 % reach', 'Charges in half the time', '', 'Twice the reach', 'A loved hero’s wave passes the innocent by. A feared one’s breaks every window on the street.', 'A second wave follows the first', 'Cars, tanks and drones in reach switch off for six seconds', ''],
    5: [['Undertow', 'The dive drags criminals towards the spot before he lands on it.'], ['Launch', 'Throws them high up into the air, where he can pick them.']],
    10: [['Earthquake', 'Three waves instead of two, each wider than the last.'], ['Soft thunder', 'It never kills and never breaks a wall or a car. They just sit down.']] },
  tough: { label: 'Endurance', k: [1, 0.75, 0.55, 0.35, 0.35, 0.35, 0.35, 0.3, 0.3, 0.3, 0.25], text: ['How little he is thrown about', '25 % less knocked about', '45 % less knocked about', '65 % less knocked about', 'His guard comes back twice as fast', '', 'Every bullet that hits him goes into his next full punch, up to twice the force', 'Blasts no longer throw him off his feet', 'While he blocks, shells and missiles bounce off and fly back', 'His guard holds 40 % longer', ''],
    5: [['Mirror skin', 'Bullets go back where they came from. It takes the gun out of the hand, not the life.'], ['Lifted', 'Every person he saves fills his guard and heals the bruises of a fight.']],
    10: [['Unbreakable', 'Once a minute, a blow that would break his guard does not.'], ['Thorns', 'Whoever strikes him feels half of it himself.']] },
  presence: { label: 'Presence', k: [1, 1.15, 1.3, 1.5, 1.5, 1.5, 1.65, 1.65, 1.8, 1.8, 1.8], text: ['What people feel when he is near', '+15 % love won, his stare reaches further', '+30 % love won', '+50 % love won', 'His stare works in half the time', '', '+65 % love won', 'When he speaks, frightened people stop running. If they fear him, a whole street kneels.', '+80 % love won', 'His stare takes everybody who stands with the one he looks at', ''],
    5: [['The crowd is with him', 'Bystanders shout, point, and trip up criminals who run past them.'], ['Give up', 'Nervous criminals throw down their guns as soon as they see him.']],
    10: [['Symbol', 'Where he stands people calm down by themselves, and love him a little more for every quiet minute.'], ['Dread', 'When one of a gang falls, the rest give up.']] },
};
export const NEW = {
  freeze: { label: 'Freeze breath', icon: '❄', wait: [12, 9, 6], text: 'A breath of ice in front of him. Whoever it reaches stands still, fires go out, engines stop.', hero: 'Stops a gang without a scratch, and puts out a burning house.', evil: 'A street full of people who can only watch him.', lv: ['Reaches 16 metres, holds 5 seconds', 'Reaches 24 metres, holds 8 seconds', 'Reaches 34 metres, holds 12 seconds'] },
  clap: { label: 'Thunderclap', icon: '≋', wait: [14, 11, 8], text: 'He claps his hands once. The air does the rest.', hero: 'Criminals fall, bystanders only cover their ears. Blows out flames and drones.', evil: 'If they fear him: every window in front of him, the cars, and everybody else.', lv: ['A cone of 22 metres', 'A cone of 32 metres', 'A cone of 45 metres'] },
  xray: { label: 'X-ray vision', icon: '◉', wait: [20, 15, 10], text: 'Walls stop mattering. Criminals red, hurt people yellow, everybody else pale.', hero: 'Finds the ones who need him, and the one with the gun.', evil: 'Finds the ones who are hiding, and the ones who filmed him.', lv: ['8 seconds, 90 metres', '14 seconds, 160 metres', '22 seconds, 260 metres'] },
  slow: { label: 'Slow motion', icon: '◔', wait: [35, 28, 20], text: 'The world at a third of its speed. He is not part of it.', hero: 'Time to catch every one who falls.', evil: 'Time to choose.', lv: ['4 seconds', '6 seconds', '9 seconds'] },
  upper: { label: 'Flying uppercut', icon: '↑', wait: [8, 6, 4], text: 'From standing to the rooftops, fist first. Whatever is in front of him comes along.', hero: 'One criminal, out cold, caught on the way down.', evil: 'Cars go up as well.', lv: ['Throws them 18 metres up', '30 metres, and a car', '45 metres, and everybody within arm’s reach'] },
  pound: { label: 'Ground pound', icon: '✦', wait: [12, 9, 6], text: 'One jump, both fists down. A shockwave without having to fly.', hero: 'Aimed at the ones with guns: bystanders stumble.', evil: 'The street breaks, and so does whoever stands on it.', lv: ['60 % of a full shockwave', '85 % of it', 'All of it, twice'] },
  shield: { label: 'Force shield', icon: '◯', wait: [30, 24, 18], text: 'A bubble of light round him. Bullets, shells and missiles end there.', hero: 'Whoever stands inside is as safe as he is.', evil: 'Nobody gets in, and he walks it through a crowd.', lv: ['5 metres, 7 seconds', '7 metres, 10 seconds', '10 metres, 15 seconds'] },
  bullets: { label: 'Catch bullets', icon: '∴', wait: [22, 17, 12], text: 'Bullets stop in the air before him and hang there.', hero: 'Let them drop: they all give up.', evil: 'Punch, and every one of them goes back.', lv: ['6 seconds', '9 seconds', '14 seconds, shells too'] },
};
export const total = L => COST.slice(0, L).reduce((a, b) => a + b, 0), ntotal = L => NCOST.slice(0, L).reduce((a, b) => a + b, 0);

// ---- the two paths: six steps each, bought one after the other; the sixth is used like a power and asks for a name in the city
export const PCOST = [2, 3, 3, 4, 4, 6], GATE = 80, HOLD = 60;
export const PATHS = {
  hero: { label: 'The Hero', by: 'love', steps: [
    { k: 'soft', label: 'Soft hands', icon: '❀', text: 'He can catch somebody at up to 370 km/h difference, and nobody breaks a rib.' },
    { k: 'quick', label: 'Quick rescue', icon: '⧗', text: 'Every emergency gives him half as much time again. He also reaches people from twice as far.' },
    { k: 'calm', label: 'Calm voice', icon: '☮', text: 'When he stands still in a frightened street, people within 25 metres stop running and breathe.' },
    { k: 'three', label: 'Three at once', icon: '⁂', text: 'He carries up to three people. Grab again for the next one; put down, and all of them stand on the ground.' },
    { k: 'heal', label: 'Healing hands', icon: '✚', text: 'Stay beside somebody who is hurt and they get up, healed. Every one of them gives him strength back in a fight.' },
    { k: 'stand', label: 'Stand with me', icon: '☀', text: 'A power. For 20 seconds nobody innocent within 60 metres can be killed, guns that aim at them jam, and Halcyon hits him half as hard.', wait: [60] }] },
  tyrant: { label: 'The Tyrant', by: 'fear', steps: [
    { k: 'aura', label: 'Terror aura', icon: '☄', text: 'Criminals who come within 12 metres of him drop their guns. Everybody else gets out of his way.' },
    { k: 'finish', label: 'The last blow', icon: '✦', text: 'A full punch at a criminal becomes the end of the fight: time slows, the street cracks, and every other criminal in sight gives up.' },
    { k: 'mind', label: 'Mind-breaking stare', icon: '◉', text: 'One second of his eyes, and a criminal turns on up to three of his own people. Only captains can bear it.' },
    { k: 'feast', label: 'Tribute', icon: '♛', text: 'Every criminal who gives up out of fear pays $2,000, and gives him strength back in a fight.' },
    { k: 'turn', label: 'New orders', icon: '⚑', text: 'Stare at a police officer and they change sides. Up to four of them follow him and shoot at whoever he fights.' },
    { k: 'kneel', label: 'Kneel', icon: '♟', text: 'A power. Everybody within 60 metres goes down on their knees for 15 seconds: criminals, police and soldiers. Halcyon hits him half as hard.', wait: [60] }] },
};
export const STEPS = Object.fromEntries(Object.entries(PATHS).flatMap(([p, D]) => D.steps.map((s, i) => [s.k, { ...s, path: p, n: i, cost: PCOST[i] }])));
export const FINAL = { stand: STEPS.stand, kneel: STEPS.kneel };
export const card = k => NEW[k] || FINAL[k];

// ---- ranks for ever
const T = [['Street Guardian', 'Street Terror'], ['Local Legend', 'Bad News'], ['The One Who Comes', 'The One They Hide From'], ['Shield of the City', 'Shadow of the City'], ['Lifeline', 'Nightmare'], ['The Promise', 'The Threat'], ['Daybreak', 'Nightfall'], ['The Last Hope', 'The Last Word'], ['Living Legend', 'Living Fear'], ['The Light Above', 'The Eye Above']], RN = ['', '', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X'];
export const titleAt = (rank, evil) => { if (rank < 10) return 'Newcomer'; const n = Math.floor(rank / 10) - 1, c = Math.floor(n / 10) + 1; return T[n % 10][evil ? 1 : 0] + (RN[c] ?? ' ' + c); };
export const rewardAt = r => ({ money: r >= 100 ? 2e6 : { 25: 250000, 50: 500000, 75: 1e6 }[r] || 250000, points: r % 100 ? 5 : 10 });
export const BOOSTS = { heat: 'Heat vision', strength: 'Strength', shock: 'Shockwave', presence: 'Presence', tough: 'Endurance', xp: 'Experience' }, BOOST_MAX = 50, POINT_CASH = 100000, ASCEND = 100, HEAD = 25;
export const GLOWS = { gold: ['Gold', 0xffb84a], ice: ['Ice', 0x5ac8ff], ember: ['Ember', 0xff5a26], violet: ['Violet', 0xa06bff], jade: ['Jade', 0x3fe09a], white: ['Starlight', 0xe8f0ff] };
export const PERKS = { both: ['Both sides', 'At level 5 and level 10 he has both upgrades at the same time.'], quick: ['Tireless', 'Every power is ready again in half the time.'], scholar: ['Fast learner', 'Everything he does teaches him half as much again.'] };
