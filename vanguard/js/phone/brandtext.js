// What the sponsors say: offers, haggling, jobs, ad shoots, statements, memes and what people in the street quote.
// Every company is invented. In-game money only.

export const OFFER = {
  loud: ['{name} WANTS YOU!!! {pay} every payday to be the FACE of {what}!!! Say YES!!!', 'BIG NEWS: {name} + VANGUARD = {pay} a payday. We already printed the shirts. Please say yes.'],
  gentle: ['Hello from {name}. We would be honoured to work with you. {pay} each payday, and no stunts, we promise.', '{name} would like to offer you {pay} a payday. We think you are very nice.'],
  cool: ['{name}. You. {pay} a payday. No speeches.', '{name} is offering {pay} a payday. We do not chase. This is us chasing.'],
  posh: ['{name} is prepared to offer {pay} per payday for a tasteful association. Our lawyers have approved the word "tasteful".', 'On behalf of {name}: {pay} each payday. Discretion expected. Yours, as a rule.'],
  cold: ['{name} has a proposal. {pay} per payday. We do not ask what you do in your own time.', '{name}: {pay} a payday. We value results. We are not sentimental about methods.'],
};
export const DROP = {
  loud: '{name} is PAUSING our partnership with Vanguard. We are NOT yelling about this.',
  gentle: '{name} has ended its relationship with Vanguard. We wish everyone, and we do mean everyone, a safe week.',
  cool: '{name} no longer works with Vanguard. That is the statement.',
  posh: '{name} has concluded its association with Vanguard, effective immediately. We will not be taking questions.',
  cold: '{name} has reviewed the partnership and found it no longer represents value.',
};
export const STAY = ['{name} stands by Vanguard. Strength sells.', '{name} sees no reason to review the partnership. Sales are up.', '{name}: our customers respect a firm hand. The partnership continues.'];

// asking for more money
export const HAGGLE = {
  up: {
    loud: 'FINE!!! {pay}!!! You are KILLING us and we LOVE it!!!', gentle: 'Oh. Well, yes, we can do {pay}. Please do not be cross with us.', cool: '{pay}. Do not tell the others.',
    posh: 'The board has, with visible pain, approved {pay}.', cold: '{pay}. Noted. We will expect that much more of you.',
  },
  hold: {
    loud: 'We LOVE the energy but the number is the number!!! {pay}!!!', gentle: 'We are so sorry, {pay} really is all we have. We counted twice.', cool: '{pay}. Same as before. Nice try.',
    posh: 'The figure remains {pay}. One does not haggle with a house of our age.', cold: '{pay} is the offer. It does not improve with repetition.',
  },
  walk: {
    loud: 'You know what? NO. Offer WITHDRAWN. We are signing a very talented dog instead.', gentle: 'We think we are bothering you. We will withdraw the offer. Sorry. Sorry.', cool: 'Offer is gone. We got bored.',
    posh: 'The offer is withdrawn. Greed is so rarely tasteful.', cold: 'Negotiation concluded. Offer withdrawn.',
  },
};

// the line he has to read on an ad shoot, per brand
export const LINES = {
  voltage: 'VOLTAGE RUSH. I do not get tired. Now neither do you.', calmcow: 'After a long day of saving everyone, I reach for Calm Cow. Moo.', stridewell: 'I can fly. I still buy Stridewell.',
  korva: 'KORVA. Because sweat is a choice, and I chose not to.', aurelio: 'Aurelio. I am never late. Time simply arrives when I do.', glare: 'Glare and Co. For when you are the brightest thing in the sky.',
  inevitable: 'INEVITABLE. Smell like you already won.', oriel: 'Oriel. See further. I do, but this helps you.', castellane: 'I do not need a Castellane. I want one anyway.',
  harrowair: 'Harrow Air. Almost as fast as me, and they serve nuts.', bunworthy: 'I saved a city today. I am Bunworthy.', granite: 'Granite Bar. Chew harder.',
  oakhold: 'Oakhold Mutual. Covered. Unless it was me.', calder: 'Calder Trust. They remember everything, so I do not have to.', bingewell: 'Bingewell. Even I stay in sometimes. Just one more.',
  halberd: 'Halberd Dynamics. Peace, delivered.', ironveil: 'Ironveil. We watch, so you can sleep.', honest: 'M and D Honest Construction. Building trust. Mostly concrete.',
};
export const STYLES = [['straight', 'Read it straight', 'Exactly as written. Professional.'], ['smile', 'Big smile', 'Teeth. Wink. A little too much.'], ['off', 'Go off script', 'Say what you actually think.']];
// what each kind of company thinks of each way of reading it: -1 hates, 0 fine, 1 loves
export const TASTE = { loud: { straight: 0, smile: 1, off: 1 }, gentle: { straight: 1, smile: 1, off: -1 }, cool: { straight: 0, smile: -1, off: 1 }, posh: { straight: 1, smile: 0, off: -1 }, cold: { straight: 1, smile: -1, off: -1 } };
export const OFFSCRIPT = ['"Honestly? I have never tried it. I do not eat. I do not sleep. Buy it anyway."', '"They are paying me a lot to say this. So: it is fine. It is a product."', '"I can hear your heartbeat from here. You want this. I can tell."', '"If you do not buy this I will not be angry. I will be disappointed. From above."'];
// three takes to choose from: [what it looked like, quality -1..1]
export const TAKES = [
  ['Take 1: perfect. Too perfect. The crew went quiet.', 1], ['Take 2: you blinked for one full second.', 0], ['Take 3: a pigeon landed on your head and you kept going.', -1],
  ['Take 4: the wind caught the cape exactly right.', 1], ['Take 5: you said the wrong company. Loudly.', -1], ['Take 6: fine. Nobody will remember it.', 0],
  ['Take 7: you crushed the product in your hand by accident.', -1], ['Take 8: you looked straight down the lens and the director cried.', 1], ['Take 9: you hovered slightly and forgot to come down.', 0],
];
export const SHOOT = {
  great: ['{name} is thrilled. The ad goes out tonight on every screen in Harrow Bay.', '{name}: "That is the one. Print it on everything."'],
  fine: ['{name} says it will do. It runs after the weather.', '{name}: "Usable. We will fix the rest with music."'],
  bad: ['{name} is "reviewing the footage". The internet already has it.', '{name}: "We cannot air this." It leaked within the hour.'],
};
export const MEMES = {
  great: ['ok the new {name} ad actually goes hard', 'I do not even want {what} and I am buying {what}. the Vanguard ad got me', '"{slogan}" has been in my head for three hours send help'],
  fine: ['the {name} ad is fine. he looks like he is being held at gunpoint by a marketing team but fine', 'Vanguard reading the {name} line like a hostage video lol'],
  bad: ['THE {name} BLOOPER. I have watched it forty times. {tag}', 'somebody leaked the {name} outtakes and it is the best thing he has ever done', 'me: "{slogan}" (pigeon on head) (still going)'],
  off: ['he went OFF SCRIPT on the {name} shoot and said the quiet part out loud', '"it is a product" - Vanguard, being paid millions by {name}'],
};

// jobs: what they ask, how it is described, the share of a payday it pays
export const JOBS = {
  drink: { t: 'Have one on a rooftop', d: 'Stand on a rooftop and have a {thing} where the city can see.', pay: 0.5, time: 600 },
  ad: { t: 'Film an ad', d: 'Read the line, pick a take. Ten minutes of your life.', pay: 0.8, time: 900 },
  wear: { t: 'Wear the logo', d: 'Keep their patch on your suit for a full day out.', pay: 0.6, time: 1200 },
  launch: { t: 'Show up at a launch', d: 'Land at {label} and stand still long enough to be photographed.', pay: 0.7, time: 600 },
  stunt: { t: 'Stunt over the billboard', d: 'Fly past their billboard near {label}, fast and close.', pay: 0.7, time: 600 },
  mention: { t: 'Mention them in an interview', d: 'When the Ledger reporter next writes to you, give an honest answer and say their name.', pay: 0.5, time: 1200 },
};
export const THING = { voltage: 'can of VOLTAGE RUSH', calmcow: 'carton of Calm Cow', bunworthy: 'Bunworthy burger', granite: 'Granite Bar' };
export const JOBDONE = { loud: 'YES!!! THAT is what we pay for!!! {pay} sent!!!', gentle: 'That was lovely. Thank you. {pay} is on its way.', cool: 'Good. {pay}.', posh: 'Satisfactory. {pay} has been transferred.', cold: 'Task complete. {pay} released.' };
export const JOBFAIL = { loud: 'You MISSED it!!! We had a BANNER!!!', gentle: 'You did not come. It is all right. It is a little bit not all right.', cool: 'You did not show. Noted.', posh: 'Your absence was remarked upon.', cold: 'Task not completed. This is recorded.' };

export const HAPPY = ['That is OUR logo on the man who just saved {n}. {name}. {slogan}', '{name} is proud to be on the right arm today. {n}, safe. {slogan}', 'You saw the patch. {name}. That is all we will say.'];
export const STORE = ['You destroyed one of our stores. There were posters of YOU in the window.', 'Our store on that street is now a hole. With your face on the hole.'];
export const FEARED = ['{name} has raised your fee. Our customers find you persuasive.', '{name}: fear is brand awareness. Your fee goes up.'];
export const FEUD = ['{old} will not share a shelf with {name}. We are out.', 'Statement from {old}: we wish Vanguard luck with {name}. He will need it.'];
export const EXPOSE = {
  ask: 'I have been reading the accounts of {name}. They pay you a great deal for a company with no customers. Comment?',
  story: { halberd: 'LEDGER: VANGUARD PAID BY ARMS MAKER HALBERD DYNAMICS', ironveil: 'LEDGER: PRIVATE SECURITY FIRM IRONVEIL HAS VANGUARD ON THE PAYROLL', honest: 'LEDGER: "HONEST CONSTRUCTION" IS A MARCHETTI FRONT, AND IT PAYS VANGUARD' },
  cut: 'VANGUARD CUTS TIES WITH {NAME} BEFORE LEDGER STORY RUNS',
};
// what people in the street shout at him
export const QUOTES = ['"{slogan}" Say it! Say the line!', 'Hey! {name} guy! Do the ad!', 'My kid only drinks {name} now. Because of you. Thanks, I guess.', '{slogan} Ha! Love that one.', 'Is it true you do not even use {name}?', 'I bought {what} because of your face. It is fine.'];
export const OWNQUOTES = ['I have got your {prod}! {name}! It is... it is okay!', 'Sign my {name} {prod}?', '{name}! I queued two hours for that {prod}.'];

export const PRODUCTS = ['Energy drink', 'Sneakers', 'Breakfast cereal', 'Cologne', 'Action figure', 'Hot sauce', 'Mattress', 'Sunscreen'];
export const NAME_A = ['VANGUARD', 'V', 'CAPE', 'APEX', 'SKYLINE', 'HARROW', 'ABOVE', 'IDOL', 'ZENITH', 'UPWARD'];
export const NAME_B = ['', 'ONE', 'PRIME', 'SUPREME', '& SONS', 'ORIGINAL', 'ULTRA', 'BY ME', 'FOREVER', 'LABS'];
export const COLORS = ['#d7263d', '#f49d37', '#f5e663', '#3ddc97', '#2ec4f1', '#3a5bff', '#9b5de5', '#f2f2f2'];
export const OWNSLOGAN = { 'Energy drink': 'Drink like you can fly.', Sneakers: 'You cannot fly. Walk well.', 'Breakfast cereal': 'Part of a heroic breakfast.', Cologne: 'Smell saved.', 'Action figure': 'Cape sold separately.', 'Hot sauce': 'Heat vision in a bottle.', Mattress: 'Sleep like someone is watching over you.', Sunscreen: 'For people the sun can hurt.' };
