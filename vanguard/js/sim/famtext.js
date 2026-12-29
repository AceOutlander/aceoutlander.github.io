// Everything the Marchetti family says, and what is said about them. All names and businesses are invented.
// tricks: what a captain does when he walks in (front.js). beat: said when the evidence took the trick away beforehand.
export const FRONTS = [
  { id: 'trattoria', name: 'Trattoria Fiorente', what: 'restaurant', take: 38, crew: 3, near: 175, district: 'the old quarter', tricks: ['bomb'],
    captain: { id: 'renzo', name: 'Renzo Vale', alias: 'the Maître d’', short: 'Vale', char: 'biz_m_check', trait: 'Never raises his voice. Always has a second way out.' },
    found: 'Trattoria Fiorente. Of course. I had the lamb there last week.', guard: '"Private party. Fly on."', suspect: 'Two men in suits, guarding pasta? Trattoria Fiorente just became interesting.',
    wire: ['You heard about table nine.', 'You know about the bomb in the dining room. Take it before he can use it.'],
    greet: ['"Good evening. I am afraid we are fully booked."', '"Ah. No reservation, and he comes in through the front."', '"Please. Not on the tablecloths."'],
    threat: '"Look under table nine. Nails, and a very patient clock. You can have me, or you can have them."', dropped: '"My thumb was on it, you understand. Thirty seconds. Ciao."', beat: '"You found it. You did your homework... I would like to call my lawyer."', noCar: '"My car. You moved my car." He looks almost impressed.', caught: '"You think she sends flowers when one of us falls? No, no. She sends the next one."',
    heard: [['Dining room', 'room', '...no, the lamb, I told you, the lamb. And she says to me, that is not a fish...'], ['Kitchen', 'kitchen', '...there are no more covers tonight. He wants the room full, he says. Full. Why full?...'], ['Back table', 'captain', '...if the cape walks in: table nine. The case is under the cloth. I keep the switch in my hand. The lady with the music sent it, yes, the same one who sends the crates. No. I do not ask her name. Nobody asks her name...']] },
  { id: 'marine', name: 'Sarto Marine Supply', what: 'ship supply store', take: 61, crew: 4, near: 150, district: 'the docks', tricks: ['missile'],
    captain: { id: 'bruna', name: 'Bruna Sarto', alias: 'the Harbourmaster', short: 'Sarto', char: 'biz_f_red', trait: 'Moves army weapons in fish crates. Counts everything twice.' },
    found: 'Sarto Marine Supply. Rope, paint, and boats that are never on any list.', guard: '"Trade customers only."', suspect: 'Sarto Marine Supply sells rope. Why does rope need guards?',
    wire: ['You heard where the launcher is.', 'You know which of them has the rocket launcher. Take him out first and there is no shot.'],
    greet: ['"You are dripping on my floor. Sixty-one pallets came in tonight and I counted you on none of them."', '"There he is. Heavier than he looks on television."'],
    threat: '"I cannot hurt you. I read the manuals. But there is a helicopter full of tourists out there, and he has never missed one."', dropped: '"He had one order: if I go down, he fires." Somewhere outside, a launcher coughs.', beat: 'She looks at the man with the launcher. The man with the launcher has his hands up. "...Well. Count me among the arrested."', noCar: '"Eleven years in shipping and somebody moves MY vehicle."', caught: '"The Donna buys by the crate, hero. I was one crate."',
    heard: [['Counter', 'room', '...forty of rope, forty of rope, it is always forty, nobody buys forty of rope, write twenty...'], ['Back door', 'kitchen', '...the green ones go to the casino, the long ones stay here. Do not drop the long ones. DO NOT drop...'], ['Office', 'captain', '...Enzo keeps the tube behind the counter. If the cape comes in, he steps out and takes the first helicopter he sees. The music lady showed him how. She hummed the whole time...']] },
  { id: 'casino', name: 'The Gilded Gull', what: 'casino', take: 94, crew: 4, near: 150, district: 'Lantern Row', tricks: ['bets'],
    captain: { id: 'felix', name: 'Felix Amadi', alias: 'Lucky', short: 'Amadi', char: 'civ_m_blazer', trait: 'Bets on everything, mostly on other people.' },
    found: 'The Gilded Gull. A casino without a licence, and somehow without a single complaint.', guard: '"Members only. And you do not need the money."', suspect: 'The Gilded Gull has more guards than tables. Look closer.',
    wire: ['You heard which bomb is real.', 'He plants two bombs and one of them is empty. You know which one is real.'],
    greet: ['"Vanguard! What are the odds? No, really, somebody owes me money."', '"Sit, sit. One hand. If you win I still run, but you will feel better."'],
    threat: '"Two bags, two streets, one of them empty. Red or black, big man? Place your bet!"', dropped: '"Doesn\'t matter who holds the dice. They are already rolling. Two bags, one real!"', beat: '"You already know which one it is. You counted cards." He puts his watch on the table and his hands up.', noCar: '"The car is gone. The CAR is gone. I had a system!"', caught: '"Double or nothing says I am out by spring. No? Nobody?"',
    heard: [['Card table', 'room', '...hit me. Hit me. Why would you hit me on nineteen?...'], ['Cashier', 'kitchen', '...count it again, Mr. Prye picks up his envelope himself this week. Yes, THAT Mr. Prye. He waves on television...'], ['High table', 'captain', '...two bags. The one with the red tag is the real one, the other one just ticks. He cannot be in two places. She worked out his top speed, you know, the music lady. To the metre. It gave me the shivers...']] },
  { id: 'brandt', name: 'Brandt & Sons Construction', what: 'construction office', take: 77, crew: 4, near: 150, district: 'Brandt Works', tricks: ['snipers'],
    captain: { id: 'otto', name: 'Otto Brandt', alias: 'the Foreman', short: 'Brandt', char: 'civ_m_denim', trait: 'Builds the roofs, then puts men on them.' },
    found: 'Brandt and Sons. They have rebuilt half the city after your bad days. Now we know who paid.', guard: '"Site is closed. No hard hat, no entry."', suspect: 'Brandt and Sons has no building site and a lot of rifles. Look closer.',
    wire: ['You heard where the riflemen lie.', 'You know every roof they are on. They are marked before he gives the word.'],
    greet: ['"You break it, I fix it, she takes a third. We are colleagues, you and me."', '"Mind the plans. That is the school your last fight went through."'],
    threat: '"I put men on roofs for a living. Three of them, three rifles, all pointed at people buying lunch. Tick, tock."', dropped: '"They do not need my word any more. They can count." Red dots appear on the street outside.', beat: '"You knew the roofs. All three." He takes off his helmet. "My father would have liked your work."', noCar: '"Who parks a car upside down? ...You. Of course, you."', caught: '"I poured the floor of that prison. I know where it is thin."',
    heard: [['Drawing room', 'room', '...the plan says steel. The invoice says steel. So why does it bend, Marco?...'], ['Yard phone', 'kitchen', '...every tower he knocks down is a contract. God forgive me, I send him a card at Christmas...'], ['Office', 'captain', '...three roofs, one rifle each. When I say so they pick somebody in the street. Then he can run after me or he can look up. And tell the lady her rubble went out, forty trucks, no charge. What does she want with rubble?...']] },
  { id: 'vermilion', name: 'Club Vermilion', what: 'nightclub', take: 140, crew: 5, near: 160, district: 'behind a red door', boss: true, tricks: ['snipers', 'bomb'],
    captain: { id: 'donna', name: 'Donna Marchetti', alias: 'the Donna', short: 'Marchetti', char: 'biz_f_black', trait: 'Raised four captains. Remembers every birthday and every debt.' },
    found: 'Club Vermilion. All that money, every week, for thirty years, and it goes through one red door.', guard: '"The Donna is not receiving."', suspect: 'That is a red door with no name on it, and four men who are trying hard to look bored.',
    wire: ['You heard the Donna give her orders.', 'You know the roofs and the case behind the bar. And you know enough to make her talk in a cell.'],
    greet: ['"You put my children in cages. Sit down. You will not, but it is polite to ask."', '"So tall. I told them: he is only one man. They heard \'man\'. They should have heard \'one\'."'],
    threat: '"Everything my children taught me. Rifles outside, a clock in here. You are one man, dear. One."', dropped: '"I am seventy-one. I do not need my hands. Do it, boys."', beat: '"No roofs. No clock." She finishes her drink. "Then I suppose we talk."', noCar: '"I have not driven myself since 1988. Give me your arm."', caught: '"You think you have the city back? Ask it who has been humming."',
    heard: [['Dance floor', 'room', '...she plays the same record every night at two. Same record. Nobody dares to sit down...'], ['Coat room', 'kitchen', '...the councilman wants his coat and his envelope, in that order...'], ['Red room', 'captain', '...two roofs and the case behind the bar. And after tonight we are done with Kestrel. Yes, I said her name. She does not want money. She does not want anything. I have never been afraid of a person I could not pay...']] },
];
export const CLUES = {
  car: { t: 'Follow the money', how: 'Follow their black car from the sky. Stay high, or they notice you.', done: 'The money goes to the {what}.', gain: 'You know the getaway car. Move it before you go in and there is no way out.' },
  lookout: { t: 'Make the lookout talk', how: 'He watches the street across from the front. Take him up high, or stare at him, until he talks.', done: 'The lookout gave up his boss.', gain: 'Nobody warns the men at the door. They give up sooner.' },
  wire: { t: 'Listen through the wall', how: 'Get close without being seen, a roof is best. Hold {scan} and aim at the voices.', done: '', gain: '' },
  guns: { t: 'Stop the gun van', how: 'It comes once you know about it. Stop it in one piece: burnt guns prove nothing.', done: 'Twelve crates, army markings.', gain: 'Fewer armed men inside.' },
};
export const clueText = (d, id) => id === 'wire' ? { done: d.wire[0], gain: d.wire[1] } : { done: CLUES[id].done.replace('{what}', d.what), gain: CLUES[id].gain };
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const SAY = {
  lean: ['"Nice place. Dry wood, though. Be a shame."', '"It is a donation. You like donating."', '"The price went up. Do not ask me why."', '"You have a daughter at the Ashby school, right? Good school."'],
  seen: ['"This is family business. Fly on."', '"Walk away, cape. Nobody called you."'],
  lookoutCall: ['"He is here! He is right over the street!"', '"Boss? The big one. Yeah. Him."'],
  talk: ['"Okay! OKAY! {short}! {captain}, in the back! The guns come in a van! Put me down!"', '"I tell you, I tell you! It is {captain}! There is a van, a white one, it comes with crates! Please!"'],
};
export const DEAL = {
  text: '"I give you a name. The one with the music, who sent the bombs and the rifles. She is worse than all my children. In return I get in my car, and I never come back."',
  cell: '"You heard everything through the wall? ...Then you know I am afraid of her. Fine. A cell. And a guard who does not hum." She writes down a name: Ilse Kestrel.',
  took: '"Then you will find out like everybody else." She holds out her wrists, and hums something, very softly.',
  gone: '"Ilse Kestrel. Doctor. You buried her family, dear, and somebody made you a hero for it." The car door closes.',
};
export const POSTS = {
  racket: ['Same two men, same black car, third week running. {shop} pays or {shop} closes. Somebody look UP for once. #{tag}', 'they are in {shop} again. everybody on {place} knows and nobody says it. so I am saying it. the marchettis.', 'My sister runs {shop}. Two men are at her door right now telling her how flammable it is.'],
  closed: ['{shop} is closed "until further notice". That makes {n} on our street. Funny how they all use the same paper.', 'Walked down {place} to buy bread. Shutter. Shutter. Shutter. Red diamond. Shutter.', '{n} shops gone around {place}. My kid asked if it is a holiday.'],
  open: ['The shutters are going UP on {place}. All of them. I am not crying, you are crying.', 'Opened my shop today for the first time in five weeks. First coffee is for Vanguard. Second one too.', '{shop} is open. The man who used to collect is in a cell. Come and eat something.', 'They painted over the red diamond on {place}. My daughter drew a sun on top.'],
  walk: ['So the Marchetti men are out by supper. No evidence, says the lawyer. What was all that for?'],
  mole: ['A police sergeant on the Marchetti payroll. MY sergeant. He gave my son a sticker.', 'so that is why nobody ever came when we called. ok. ok.'],
  politician: ['Councilman Prye took thirty envelopes and cut the ribbon on my school. I want the ribbon back.'],
};
export const NEWS = {
  open: ['WHO CLOSED {place}? SHOPKEEPERS SPEAK OF "THE FAMILY"'],
  shut: ['MARCHETTI FRONT FALLS: {front} RAIDED, {n} IN CUSTODY', 'THE DIAMOND COMES DOWN ON {place}'],
  captain: ['"{alias}" IN HANDCUFFS: {captain} ARRESTED'],
  walked: ['MARCHETTI MEN WALK FREE: "NOT ONE PIECE OF EVIDENCE"'],
  over: ['THE MARCHETTI FAMILY IS FINISHED: LAST FRONT FALLS'],
  mole: ['POLICE SERGEANT TOOK MARCHETTI MONEY FOR SIX YEARS'], politician: ['COUNCILMAN PRYE RESIGNS OVER MARCHETTI ENVELOPES'],
};
// the bought ones
export const BOUGHT = {
  cop: { who: 'Sergeant Doyle', char: 'police_m_uniform', lead: 'Somebody in uniform is meeting them', radio: 'This stays between us. They knew about the last raid before my own people did. A patrol car keeps stopping at {place}. Go and listen. Do not let them see you.', line: '...Tuesday, the big one goes in by the front. I will tell you the hour. Same envelope as always. Six years, and never once late, I respect that...', other: '...the Donna says thank you, Sergeant. She says your boy has a lovely voice...', done: 'Sergeant Doyle has been warning them. He has just been relieved of his badge.', post: 'mole' },
  politician: { who: 'Councilman Prye', char: 'biz_m_navy', lead: 'A councilman without his driver', radio: 'No judge will sign for Club Vermilion. Somebody upstairs is sitting on it. A councilman has just sent his driver home at {place}. Listen to him, from far away.', line: '...no warrant gets past my desk, tell her that. The red door stays closed as long as I sit in that chair. Now, my envelope...', other: '...count it, Councilman. Everybody else does...', done: 'Councilman Prye cannot help her any more. The judges are signing.', post: 'politician' },
};
