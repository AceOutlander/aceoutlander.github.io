// Everything written on Vanguard's phone outside HARK: who texts him, who rings, what they say and what an answer does.
// Every person, company and app here is invented for this game.
const pick = a => a[Math.floor(Math.random() * a.length)];
const quiet = o => { const a = o.app; return !a.rival?.fighting && !a.conductor?.busy && !a.saga?.busy && (a.escalation?.level || 0) < 2; };
const hero = o => o.app.rep.love >= 50 && o.app.rep.fear < 35;
const feared = o => o.app.rep.fear >= 45;

export const CONTACTS = {
  mgr: { name: 'Lorna Vex', role: 'Your manager', color: '#e9b24a' },
  people: { name: 'People you met', role: 'They got your number somehow', color: '#f0b27a', org: true },
  chief: { name: 'Chief Odell Brandt', role: 'Harrow Bay Police', color: '#6fa8dc' },
  fans: { name: 'Vanguard Fan Club', role: '48 members online', color: '#ff7eb6', org: true },
  press: { name: 'Mina Okoro', role: 'The Harrow Ledger', color: '#9bd2a0' },
  rival: { name: 'Halcyon', role: 'Do not answer after midnight', color: '#b9a4ff' },
  fam: { name: 'No number', role: 'Somebody on the Marchetti payroll', color: '#e0453a' },
  mayor: { name: 'Mayor Ruth Abernathy', role: 'City Hall', color: '#d8c28a' },
  warranty: { name: 'Unknown caller', role: 'Possibly important', color: '#8d919d' },
  crew: { name: 'Your crew', role: 'The people who work for you', color: '#4f7bd0', org: true },
  deals: { name: 'Deal desk', role: 'Sponsors and offers', color: '#35c9b3', org: true },
};
export const THREADS = ['mgr', 'people', 'chief', 'fans', 'press', 'rival', 'fam', 'deals', 'crew'];

// A text that wants an answer. `when` decides whether it can arrive; each option says what he sends, what comes back,
// and what it changes in the city.
export const BEATS = [
  /* sent by sim/amends.js after something really bad, never by the clock */
  { id: 'sorry', who: 'mgr', cd: 0, when: () => false, text: o => o.app.amends.letter(),
    opts: [{ l: 'I will visit them', r: 'It is on your map. No cameras.', run: o => o.app.amends.visit() }, { l: 'I will say sorry in public', r: 'Microphones are going up.', run: o => o.app.amends.press() }, { l: 'Leave it', r: 'Understood. I will not bring it up again.' }] },
  { id: 'mgr_fans', who: 'mgr', cd: 520, when: o => quiet(o) && o.app.appearances?.state === 'none' && o.app.rep.love >= 40,
    text: ['The fan club has been camping outside the office again. Twenty minutes with them and they go home happy. Yes?', 'Fans. Lots of them. They made signs. One of the signs is anatomically ambitious. Shall I set up a meet?'],
    opts: [{ l: 'Set it up', r: 'Done. It is on your map. Smile like you mean it.', run: o => o.appear('fans') }, { l: 'Not today', r: 'I will tell them you are saving the world. Again.', run: o => o.rep(-0.3, 0, 'cancelled on the fan club') }] },
  { id: 'mgr_press', who: 'mgr', cd: 700, when: o => quiet(o) && o.app.appearances?.state === 'none',
    text: ['The press wants a conference. I can hold them off for about as long as it takes you to read this.', 'Reporters are asking questions I cannot answer, mostly because you never tell me anything. Press conference?'],
    opts: [{ l: 'Call them in', r: 'Microphones are going up now. Check the map.', run: o => o.appear('press') }, { l: 'No comment', r: '"No comment" is a comment. But fine.' }] },
  { id: 'mgr_money', who: 'mgr', cd: 900, when: o => o.s.money < 600,
    text: ['Your account is looking thin. Appearances pay. Sponsors pay more. Heroes with rent do both.'],
    opts: [{ l: 'Find me a sponsor', r: 'I will shake the tree. Watch the Deal desk.', run: o => o.sponsors.hurry() }, { l: 'I do not do this for money', r: 'Lovely. Your landlord does.' }] },
  { id: 'chief_crime', who: 'chief', cd: 260, when: o => quiet(o) && hero(o) && o.app.crimes.active.length > 0 && !o.app.missions.live().length,
    text: o => { const c = o.nearCrime(); return `We have a situation on ${o.place(c)}. My people are four minutes out. You are faster. Will you take it?`; },
    opts: [{ l: 'On my way', r: 'Marked on your map. Bring them in breathing.', run: o => { const c = o.nearCrime(); if (c) o.mark(c.x, c.z, o.place(c)); } },
      { l: 'Send your officers', r: 'Understood. Units rolling.', run: o => o.police(true) }, { l: 'Not my problem', r: 'Noted. I will remember that when they ask me about you.', run: o => o.rep(-0.8, 0, 'told the police chief it was not his problem') }] },
  { id: 'chief_warn', who: 'chief', cd: 800, when: o => feared(o) && (o.app.escalation?.level || 0) === 0,
    text: ['People in this city are locking their doors when they hear you overhead. I need to know whose side you are on.', 'My officers are asking me whether they are supposed to salute you or shoot at you. Give me something.'],
    opts: [{ l: 'I went too far. I am sorry.', r: 'Then show them. Words are cheap from a man who can fly.', run: o => o.rep(1.2, -2.5, 'apologised to the police chief') },
      { l: 'I answer to nobody', r: 'That is what I was afraid of.', run: o => { o.rep(-1, 2, 'told the police chief he answers to nobody'); o.threat(5); } }, { l: 'Stay out of my way', r: '...Understood.', run: o => { o.rep(-1.5, 4, 'threatened the police chief'); o.threat(9); } }] },
  { id: 'chief_thanks', who: 'chief', cd: 900, when: o => hero(o) && o.app.progress.stats.arrests > 0 && o.app.rep.love >= 65,
    text: ['Cells are full, streets are quiet, and my paperwork has never been worse. Thank you. Come by for the coffee. It is terrible.'],
    opts: [{ l: 'Any time, Chief', r: 'I will hold you to that.', run: o => o.rep(0.4, 0, 'kept on good terms with the police') }, { l: 'Just doing the job', r: 'That is the part I like.' }] },
  { id: 'fan_art', who: 'fans', cd: 420, when: o => o.app.rep.love >= 35,
    text: ['dee_draws: i painted you on my garage door!! my landlord is furious!! do you like it??', 'marcus_t: made a statue of you out of bottle caps. 4,112 caps. my wife has left. worth it?', 'the_real_ines: we voted and your cape is the best cape. it was 46 to 2. the 2 have been removed.'],
    opts: [{ l: 'I love it. Thank you.', r: 'HE ANSWERED. HE ANSWERED. EVERYBODY STAY CALM.', run: o => { o.rep(0.5, 0, 'answered the fan club'); o.fans(1800); } }, { l: 'Share it on HARK', r: 'i am going to frame this notification', run: o => { o.fanPost(); o.fans(4200); } }, { l: 'Leave it on read', r: null }] },
  { id: 'fan_scared', who: 'fans', cd: 500, when: feared,
    text: ['quietkim: some of us are scared to wear the shirts outside now. are you still our guy?', 'the_real_ines: people keep asking us to explain you. we do not have an explanation. do you?'],
    opts: [{ l: 'I am still your guy', r: 'ok. ok. we believe you. please let it be true.', run: o => o.rep(0.8, -0.8, 'reassured the fan club') }, { l: 'Fear is useful', r: '...3 members have left the chat.', run: o => { o.rep(-1.2, 1.5, 'told the fan club that fear is useful'); o.fans(-25000); } }] },
  { id: 'fan_ask', who: 'fans', cd: 380, when: o => o.app.rep.love >= 55,
    text: ['bo_from_the_quay: settle a bet. can you feel cold? asking because my brother owes me a pizza', 'dee_draws: what do you eat. please be specific. the wiki is a war zone.', 'marcus_t: is the cape heavy? be honest. we can take it.'],
    opts: [{ l: 'Answer honestly', r: 'THE WIKI HAS BEEN UPDATED. thank you for your service', run: o => { o.rep(0.4, 0, 'chatted with fans'); o.fans(900); } }, { l: 'Say something mysterious', r: 'what does that MEAN. we will be decoding this for weeks', run: o => o.fans(2600) }] },
  { id: 'press_q', who: 'press', cd: 460, when: o => quiet(o),
    text: o => { const c = o.app.phone.feed.context(); return c.ctx === 'bad' ? (c.footage ? 'I have the footage from today. I am running it at six. Do you want your side in the piece, or do I write "declined to comment"?' : 'I am hearing things about today. No footage yet. Talk to me before somebody finds some.') : c.ctx === 'good' ? 'Nice work today. Give me one line for the front page that is not "just doing my job".' : 'Slow news day. Tell me something true about yourself and I will make it a headline.'; },
    opts: [{ l: 'Give an honest answer', r: 'That I can print. Thank you.', run: o => o.interview('honest') }, { l: 'No comment', r: '"Vanguard declined to comment." It never reads well, you know.', run: o => o.interview('none') }, { l: 'Print it and regret it', r: 'Is that on the record? It is now.', run: o => o.interview('threat') }] },
  { id: 'press_tip', who: 'press', cd: 900, when: o => hero(o) && o.app.family?.s.on && !o.app.family.over,
    text: ['Off the record: the Marchettis are moving money through shop fronts. I cannot prove it. You can walk through walls. Hint.'],
    opts: [{ l: 'Send me what you have', r: 'Sent. It is in your notes. You did not get it from me.', run: o => o.note('Mina Okoro: the Marchetti money moves through shop fronts. Look for the ones that never have customers.') }, { l: 'I work alone', r: 'So do I. That is why I am asking.' }] },
  { id: 'rival_taunt', who: 'rival', cd: 600, when: o => { const s = o.app.saga?.s; return quiet(o) && s && s.warned && !s.ally && !s.outcome && !o.app.rival.on; },
    text: ['I watched you today. You hesitate before you hit. I do not.', 'They love you because they have not seen you lose. I intend to show them.', 'You left a door open in the sky. I am coming through it.'],
    opts: [{ l: 'We do not have to do this', r: '...Nobody has said that to me in a long time.', run: o => o.sagaGood(1) }, { l: 'Come and try', r: 'Soon.', run: o => o.sagaGood(-1) }, { l: 'Block number', r: 'You cannot block the sky.' }] },
  { id: 'rival_ally', who: 'rival', cd: 700, when: o => !!o.app.saga?.s.ally && !o.app.rival.on,
    text: ['Quiet night. I hate it. If you find something that needs two of us, ring me.', 'I caught a falling crane today. Nobody filmed it. How do you stand this job?'],
    opts: [{ l: 'You did good', r: 'Do not tell anyone I smiled.', run: o => o.rep(0.3, 0, 'kept Halcyon on his side') }, { l: 'Stay sharp', r: 'Always.' }] },
  { id: 'fam_bribe', who: 'fam', cd: 800, when: o => o.app.family?.s.on && !o.app.family.over && quiet(o),
    text: ['A friend of the family would like you to enjoy tonight somewhere far from the waterfront. $20,000 says you were never there.', 'Everyone has a number. Yours is $20,000. Take a night off. The city will still be here.'],
    opts: [{ l: 'Take the money', r: 'Smart. It is in your account. We never spoke.', run: o => { o.pay(20000, 'A friend of the family'); o.app.rep.word?.(6, 'took Marchetti money'); o.dirty = 1; o.s.dirty = (o.s.dirty || 0) + 1; } },
      { l: 'Not for sale', r: 'Everybody says that the first time.', run: o => o.rep(0.4, 0, 'turned down Marchetti money') }, { l: 'I am coming for all of you', r: 'Then we will make room.', run: o => { o.app.rep.word?.(8, 'threatened the Marchettis'); } }] },
  { id: 'fam_warn', who: 'fam', cd: 900, when: o => o.app.family?.s.on && o.app.family.level > 0 && !o.app.family.over,
    text: ['You closed one of our doors. That was a door with a family behind it. Think about yours.', 'The Donna says you are costing her money. She says it very quietly. That is the bad kind.'],
    opts: [{ l: 'Tell her I said hello', r: 'I will not be doing that.', run: o => o.app.rep.word?.(4, 'taunted the Marchettis') }, { l: 'Say nothing', r: null }] },
];

// Somebody rings. He can answer, or let it ring out, or hang up on them.
export const CALLS = [
  { id: 'mayor_press', who: 'mayor', cd: 900, when: o => quiet(o) && o.app.rep.love >= 45 && o.app.appearances?.state === 'none',
    say: 'Vanguard! Ruth Abernathy. I have a ribbon, a pair of oversized scissors and four hundred voters. Tell me you will come and stand next to me.',
    opts: [{ l: 'I will be there', r: 'Wonderful. Stand on my left. It is my good side.', run: o => o.appear('fans') }, { l: 'Send me the details', r: 'My office will text you. They text everybody. It is exhausting.' }, { l: 'I do not do ribbons', r: 'Everybody does ribbons eventually.' }],
    hang: { post: 'Mayor Abernathy told reporters she "must have been cut off" during a call with Vanguard. Sources say she was not cut off.', love: -0.6 } },
  { id: 'mayor_angry', who: 'mayor', cd: 900, when: o => (o.app.progress.stats.buildings || 0) > 0 && o.app.rep.fear > 25,
    say: 'Do you know what a building costs? I do. I have the invoice in front of me. It has your name on it, in my handwriting.',
    opts: [{ l: 'I will help pay for it', r: 'The rebuilding fund is in your bank app. I will be checking.', run: o => o.note('The Mayor expects a donation to the rebuilding fund. It is in the Calder app, under Give.') }, { l: 'It was necessary', r: 'It is always necessary. That is what worries me.', run: o => o.rep(-0.5, 0.5, 'told the mayor the damage was necessary') }],
    hang: { post: 'City Hall confirms the Mayor rang Vanguard about the damage downtown. City Hall confirms he hung up.', love: -1.2, fear: 0.6 } },
  { id: 'mgr_call', who: 'mgr', cd: 800, when: o => quiet(o),
    say: 'It is Lorna. Do not hang up. A cereal company wants your face on a box. The cereal is not good. The money is very good. Thoughts?',
    opts: [{ l: 'Take the money', r: 'That is my boy. It is in your account by tonight.', run: o => o.pay(1500 + Math.round(o.app.rep.love * 20), 'Cereal box (one-off)') }, { l: 'I have standards', r: 'You have rent. But all right.', run: o => o.rep(0.2, 0, 'turned down a tacky deal') }],
    hang: { text: 'You hung up on me. I am billing you for that.', love: 0 } },
  { id: 'warranty', who: 'warranty', cd: 1200, when: () => true,
    say: 'Hello! We have been trying to reach you about your cape\'s extended warranty. This is your final notice.',
    opts: [{ l: 'How did you get this number', r: 'Sir, everybody has this number.' }, { l: 'Does it cover fire?', r: 'It does not cover fire, falling, flying, rain, or use.', run: o => o.award('warranty') }],
    hang: { love: 0 } },
  { id: 'chief_call', who: 'chief', cd: 700, when: o => quiet(o) && hero(o) && o.app.crimes.active.length > 0,
    say: o => `Brandt. We have armed men on ${o.place(o.nearCrime())} and I have two cars free. I would rather have you.`,
    opts: [{ l: 'I am on it', r: 'It is on your map. Thank you.', run: o => { const c = o.nearCrime(); if (c) o.mark(c.x, c.z, o.place(c)); } }, { l: 'Send the cars', r: 'Rolling.', run: o => o.police(true) }],
    hang: { text: 'You hung up on the Chief of Police. He has made a note of it. He makes a lot of notes.', love: -0.5 } },
  { id: 'press_call', who: 'press', cd: 800, when: o => quiet(o),
    say: 'Mina Okoro, the Ledger. One question, live, we are recording. Do the people of Harrow Bay have anything to fear from you?',
    opts: [{ l: 'Never', r: 'I will quote you on that. I hope I never have to quote it back to you.', run: o => { o.rep(0.8, -0.6, 'told the Ledger nobody has anything to fear'); o.news('VANGUARD: "NOBODY IN THIS CITY HAS ANYTHING TO FEAR FROM ME"', 'good'); } },
      { l: 'Only the guilty', r: 'And who decides who is guilty?', run: o => { o.rep(-0.4, 1.4, 'told the Ledger only the guilty should be afraid'); o.news('"ONLY THE GUILTY": VANGUARD DRAWS A LINE', 'neutral'); } },
      { l: 'They should', r: '...Thank you. That is all I need.', run: o => { o.rep(-2, 4, 'told the Ledger the city should be afraid'); o.news('"THEY SHOULD BE AFRAID," VANGUARD TELLS THE LEDGER', 'bad'); o.threat(4); } }],
    hang: { post: 'The Ledger rang Vanguard for comment. He hung up before the question was finished. We printed the question anyway.', love: -0.4 } },
  { id: 'fam_call', who: 'fam', cd: 1000, when: o => o.app.family?.s.on && !o.app.family.over,
    say: 'Do not speak. Listen. There is a way this ends with everybody rich and nobody on the news. You know how to reach us.',
    opts: [{ l: 'I am listening', r: 'Good. We will be in touch.', run: o => o.app.rep.word?.(3, 'heard the Marchettis out') }, { l: 'I am tracing this call', r: 'No you are not.' }],
    hang: { love: 0 } },
];

// The dating app. Everybody on it is a grown adult, and nobody on it wants to talk about anything else.
export const DATES = [
  { n: 'Renata', age: 34, job: 'Dental hygienist', bio: 'Loves hiking, hates small talk. Has a question.', col: '#ff8fa3' },
  { n: 'Tobias', age: 41, job: 'Insurance adjuster', bio: 'Professionally curious. Very curious.', col: '#7ec8e3' },
  { n: 'Odile', age: 29, job: 'Pastry chef', bio: 'Will bake for you. Will also stare at you.', col: '#f6c177' },
  { n: 'Greer', age: 52, job: 'Retired pilot', bio: 'Flew for thirty years. Has opinions about your form.', col: '#a3be8c' },
  { n: 'Lucian', age: 37, job: 'Podcast host', bio: 'Not recording this. Probably.', col: '#b48ead' },
  { n: 'Yusra', age: 31, job: 'Structural engineer', bio: 'Has seen your work. Has notes.', col: '#88c0d0' },
  { n: 'Dmitri', age: 45, job: 'Night-shift baker', bio: 'Awake when you are. Saw something once.', col: '#d08770' },
  { n: 'Prudence', age: 63, job: 'Crossword setter', bio: 'Seven letters, flies, "that man from the news".', col: '#ebcb8b' },
];
export const DATE_OPEN = ['Hi! Sorry, weird question. Are you that guy from the news?', 'Okay I have to ask. You are the one from the news. Right?', 'My sister says you look like that guy from the news. Are you that guy from the news?', 'Hello. Before anything else: the news. Was that you?', 'I matched as a joke but now I need to know. News guy? Yes or no.'];
export const DATE_REPLY = {
  yes: ['I KNEW it. So what is it like being on the news?', 'Wow. Okay. Wow. Do you know the weather woman?', 'So when they say "that guy from the news", they mean you. The guy. From the news.', 'Can you say something only the guy from the news would know?'],
  no: ['You look exactly like him though. Are you sure you are not from the news?', 'That is what the guy from the news would say.', 'Hm. My cousin was on the news once. Do you know him? He is not the guy.', 'Okay. But if you WERE the guy from the news, would you tell me?'],
  dodge: ['So that is a yes. From the news. I am telling my sister.', 'Interesting. The guy from the news is also very mysterious.', 'Fine, keep your secrets. Just one thing. The news. You?', 'You type like someone from the news.'],
  end: ['Anyway I have to go, the news is on.', 'Sorry, I only really came here to ask about the news.', 'This was fun. I am going to go and watch the news now.'],
};

// What the stream's chat says, by what he is doing or has just done.
export const CHAT = {
  join: ['HE IS LIVE', 'first', 'omg hi', 'hello from the Quay!!', 'notifications ON', 'mum come look', 'is this real'],
  idle: ['do something', 'he is just standing there', 'nice roof', 'say hi to my nan', 'fly fly fly', 'this is strangely calming', 'what are we looking at'],
  walk: ['he walks like us', 'where are we going', 'street level content', 'wave at someone'],
  fly: ['WE ARE FLYING', 'my stomach', 'the VIEW', 'higher', 'i can see my flat', 'this is better than tv'],
  fast: ['TOO FAST', 'my screen is a smear', 'the sound!!', 'he broke my speakers', 'FASTER'],
  high: ['we are so high up', 'i can see the whole bay', 'do not drop the phone', 'clouds!!'],
  rescue: ['HE SAVED THEM', 'i am crying', 'that is our guy', 'hero hero hero', 'clip that', 'LEGEND'],
  crime: ['get them', 'JUSTICE', 'did you see that guy run', 'arrest speedrun', 'the hands up!! lol'],
  hurt: ['what', 'did he just', 'no no no', 'that was a person', 'i am logging off', 'somebody clip that for the police', 'turn it off'],
  property: ['that looked expensive', 'the building!!', 'who pays for that', 'insurance companies watching this like'],
  cops: ['why is he fighting the POLICE', 'this is bad', 'i should not be watching this', 'are we witnesses now'],
  stare: ['the EYES', 'do not look at the camera like that', 'i felt that through the screen', 'scary but go off'],
  rival: ['IS THAT HALCYON', 'two of them!!', 'FIGHT FIGHT', 'the city cannot afford this', 'pick a side chat'],
  plane: ['THE PLANE', 'he is holding a PLANE', 'i cannot breathe', 'this is the greatest stream of all time'],
  post: ['he is on his phone while on his phone', 'post the selfie'],
  feared: ['please do not hurt anyone', 'we are watching you', 'is it safe to comment', 'blink twice if you are ok, city'],
  loved: ['we love you', 'marry me', 'best in the world', 'my kid wants to be you', 'protect him at all costs'],
  tip: ['{n} sent $5: buy yourself a sandwich', '{n} sent $10: for the cape cleaning', '{n} sent $20: you saved my street once', '{n} sent $2: do a flip'],
};
export const NAMES = ['dee_draws', 'marcus_t', 'the_real_ines', 'quietkim', 'bo_from_the_quay', 'harrowhal', 'nightbus44', 'sal_p', 'ferrywatch', 'ok_omar', 'tess.b', 'gullboy', 'lindqvist77', 'pier9', 'mx_juno', 'vee_k'];

// Achievements: [id, name, what it takes, test]
export const ACH = [
  ['first', 'First call answered', 'Stop a crime', o => o.st.crimes >= 1], ['ten', 'Regular', 'Stop 10 crimes', o => o.st.crimes >= 10], ['saved', 'Lifeguard', 'Save 25 people', o => o.st.saved >= 25],
  ['plane', 'Wide load', 'Bring an airliner down safely', o => o.st.planes >= 1], ['cuffs', 'By the book', 'Make 10 arrests', o => o.st.arrests >= 10], ['fast', 'Blur', 'Fly faster than 900 km/h', o => o.st.top >= 900],
  ['far', 'Frequent flyer', 'Fly 100 km', o => o.st.km >= 100], ['selfie', 'Good side', 'Post 5 selfies', o => o.st.selfies >= 5], ['press', 'On message', 'Do 3 press conferences or fan meets', o => o.st.press >= 3],
  ['live', 'On air', 'Reach 100,000 viewers on a stream', o => o.s.best >= 1e5], ['rich', 'Comfortable', 'Hold $50,000', o => o.s.money >= 5e4], ['give', 'Soft touch', 'Donate $10,000 to the city', o => (o.s.given || 0) >= 1e4],
  ['mayor', 'Bad line', 'Hang up on the mayor', o => !!o.s.flags.mayor], ['warranty', 'Final notice', 'Ask about the cape warranty', o => !!o.s.flags.warranty], ['date', 'That guy', 'Be asked if you are that guy from the news, 5 times', o => (o.s.asked || 0) >= 5],
  ['stack', 'Planning permission', 'Stack 15 floors in High Rise', o => o.s.hi.stack >= 15], ['dodge', 'Feathers', 'Last 45 seconds in Pigeon Storm', o => o.s.hi.dodge >= 45], ['roof', 'Break room', 'Play an arcade game on a rooftop', o => !!o.s.flags.roof],
  ['deal', 'Sell-out', 'Sign a sponsor', o => !!o.s.flags.deal], ['dropped', 'Creative differences', 'Get dropped by a sponsor', o => !!o.s.flags.dropped], ['clip', 'Director', 'Record a video clip', o => !!o.s.flags.clip],
];
export { pick };
