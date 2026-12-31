// What is said in the long quarrel between Vanguard and HALCYON, and by those who come after. Neither of them is right.
export const FOES = [
  { id: 'halcyon', name: 'HALCYON', glow: [0.12, 0.5, 1], css: '#9bd2ff' },
  { id: 'heron', name: 'HERON', glow: [1, 0.42, 0.06], css: '#ffc07a' },
  { id: 'tern', name: 'TERN', glow: [0.85, 0.92, 1], css: '#eaf1ff' },
  { id: 'plover', name: 'PLOVER', glow: [0.15, 1, 0.4], css: '#a5f5bb' },
];

// The warning: they come before the fight, and only talk. [what the button says, what he says, what they answer]
export const WARN = [
  { q: 'I am not here to fight. Not tonight. I read every file they have on you. {count}', a: [
    ['Ask who they are', 'And who are you supposed to be?', 'Halcyon. What they made in case you stopped being worth it. I am eleven months old.'],
    ['Defend what you did', 'I keep this city alive. That has a price.', 'You keep saying "price". It is never you who pays it.'],
    ['Tell them to leave', 'You have ten seconds to get out of my sky.', 'It was never yours. They only let you use it, because you smiled.'] ] },
  { q: 'I do not like the people who built me. If they send me, I will break doors, laws and buildings to stop you. I would rather not.', a: [
    ['Say you will stop', 'Then I will do better. Watch me.', 'I will. Three good things, where people can see them, and nobody hurt. Then I believe you.'],
    ['Say nothing', '...', 'Three good things, where people can see them, and nobody hurt. It is not much to ask of a god.'],
    ['Promise to end them', 'Come back angry. I would hate to win against someone polite.', 'I will come back. You will wish that I had stayed polite.'] ] },
];
export const COUNT = [n => 'The page with the dead has ' + n + ' names on it.', () => 'Nobody has died yet. I can hear how close it is.'];

// Turned good after the warning: an uneasy ally
export const ALLY = [{ q: 'You did it. Three times, and nobody got hurt. I did not think you would. I still sleep with one eye on you.', a: [
  ['Offer to work together', 'Then fly with me. You take the left side of the city.', 'I will be there when I can. Hurt one of them and I am the first to know.', 1],
  ['Keep them at a distance', 'Just stay out of my way.', 'I will be near it. That is as much as you get.', 1],
  ['Send them away', 'I do not need a partner. Go and live somewhere.', 'Nobody ever told me that I could. If they send me again, I will not come. Unless you make me.', 2] ] }];
export const ALLYSAY = {
  join: ['I had nothing better to do. I have never had anything better to do.', 'Do not make this strange.', 'I am not your sidekick. I am your smoke alarm.'],
  help: ['This one is mine. Look, both his arms still work.', 'Handled. You may breathe out.', 'I took the gun first. You should try it in that order.'],
  leave: ['Somebody called. Behave.', 'I will be around. That is a promise and the other thing.'],
  hit: ['Careful. I count those.'],
  broke: ['There it is. I wanted so badly to be wrong about you.', 'You had them. They were clapping. And you did that.'],
};

export const SAY = {
  arrive: ['I asked you nicely. That part is over.', 'I was made for one evening. This is it.', 'Everybody down there, get inside. He will not care where you are standing.'],
  lied: ['You said you would stop. I believed you. That was my mistake, and they paid for it.', 'You gave me your word. I told them you meant it.', '"I will do better." I have it recorded. I played it on the way here.'],
  returns: { spared: ['You let me live. I spent the time watching every second of our fight.', 'I owe you my life. I do not owe you the city.'], humiliated: ['You held me up to a camera like something you had caught. Everybody saw. So did I.', 'They laughed for a week. Then they stopped, and trained me.'], '': ['Round two. I read my own file this time.', 'You did not stay down. Neither do I.'] },
  successor: ['You killed the last one while they were kneeling. I was in the next room.', 'They gave me Halcyon\'s number, and crossed it out.', 'There will always be another one of us. You taught them that.'],
  hit: ['Is that what they were all afraid of?', 'You have never been hit before. I can tell.', 'Get up. I was promised more.'],
  air: ['Too many people down there. Come and catch me.', 'You want it? Up here. Away from them.'],
  call: ['I am up here. You are the one standing between them and me.', 'Come up. I am not going to do this over their heads.', 'I can wait. I will not come down there to you.', 'Leave them out of it. Up here.'],
  slow: ['You are slowing down. I am not.', 'They patched me up in mid air. Did they do that for you?'],
  last: ['Then the city comes down with us. I will answer for it. Will you?', 'I would rather drop this street on you than leave you one of them.'],
  lastSea: ['No roofs out here. No excuses either. Just you and me.', 'Nobody left to hide behind. Not for you, not for me.'],
  drop: ['Look up.', 'Forgive me.', 'It is empty enough. I checked. I think I checked.'],
  parried: ['...You felt that one coming.', 'Who taught you that?', 'Good. Now do it again.'],
  broke: ['You cannot hide behind your arms.', 'Everything breaks. Even that.'],
  won: ['Stay down. They only asked for this once.', 'That is what they wanted to see. Remember it.'],
  counter: { fist: ['You always lead with the right.', 'I have seen that punch four thousand times.'], heat: ['Skin like a mirror. It cost them a fortune. It is for you.', 'Your eyes give you away a second early.'], ram: ['You fly in straight lines. You always have.', 'Too fast to turn. I noticed.'], car: ['I believe that you dropped this.', 'You throw things. I catch things.'], shock: ['Jump. That is all it takes. Jump.', 'You land like a door slamming. I hear it coming.'] },
  beaten: ['Finish it, then. That is what you do.', 'I have been alive for eleven months. Is it always like this?', 'They are all filming. Go on. Show them which one you are.'],
};
// the argument while they fight: [they say, he answers]
export const ARGUE = [
  [['How many of them know your real name?', 'None. It would only make them comfortable.'], ['You could have been what they thought you were.', 'I am better than what they thought I was.'], ['They cheered you because they were scared not to.', 'Cheering is cheering.']],
  [['Every camera in the city is on us. Say something nice.', 'Tell your makers I want a harder one.'], ['Look at it from up here. It is so small, and you still could not leave it alone.', 'It is my city. I like it small.'], ['I do not hate you. That is what makes this hard.', 'You should. It would help.']],
  [['I am breaking everything I was made to protect, to stop you. What does that make me?', 'Like me. Welcome.'], ['When they ask why I did it, I will say your name.', 'They will still be saying mine when yours is a footnote.'], ['Stop, and I stop. Right now. Both of us.', 'You first.']],
];

export const ARGUESEA = [['There is nobody out here to clap for you.', 'I never needed them to.'], ['If you win, they will still be afraid of you.', 'They sleep fine.'], ['Stop, and I stop. Right now. Both of us.', 'You first.']];
export const CHOICE = [['Finish them', 'One blow. The whole city fears you, and in time they send somebody else'], ['Spare them', 'Let them stand up. You decide what happens next'], ['Humiliate them', 'Live, on every screen. Fear goes up, and they come back angry']];
// what he tells them after he has let them live: [button, small print, what he says, what they answer, how it stands]
export const PACTS = [
  ['Leave the city', 'They are gone for good', 'Leave. Do not come back.', 'Then I will not. You have my word. It is the only thing I own.', 'left'],
  ['Leave me alone', 'They stay, and never come to you', 'Live where you like. Stay away from me.', 'You will not see me. I will see you. That is all.', 'alone'],
  ['Come back better', 'A rematch one day, only if you say yes', 'Get better. Then we do this again.', 'I will ask first. I was not taught that. I am learning.', 'rematch'],
  ['Work with me', 'The first step to being on the same side', 'Fly with me instead.', 'Ask me again when you have done something good. I will be watching.', 'ally'],
];
export const PACTSAY = {
  warn: 'I kept my word. Today I counted what you did. One more day like that and I come back. Help people. Make it right.',
  mended: 'I saw. All right. My word stands.', broken: 'I gave you my word, and a warning. You used up both.',
  rematch: ['I am better now. Do you want to find out?', 'I have been training. You said we would do this again. Yes or no?'], back: 'All right. I am on my way. I hope you mean it.',
};
export const END = {
  finished: { hero: ['You were a good idea.', 'Eleven months. You should have asked for twelve.'], after: 'Anyone else?' },
  spared: { hero: ['Get up. I am not what they told you.', 'Go home. Tell them what I could have done.'], foe: ['Why? ...No. Do not answer. I will have to think about it.', 'You had me. Everybody saw it. I do not understand you.'] },
  humiliated: { hero: ['Look into the camera. Tell them who is coming to save them.', 'Smile. You are on every wall in the city.'], foe: ['...Nobody. Nobody is coming.', '...He won. Is that what you wanted? He won.'], after: 'You heard them.' },
};

export const RADIO = {
  down: ['All units, stand down. Nobody goes near him. That is an order from the top.', 'Negative, we do not respond to Vanguard any more. We go round.', 'If he lands on your street, park the car and look at the ground.'],
  hold: ['Hold fire. HOLD FIRE. Do not be the one who starts it.', 'Lieutenant, my men are not going to shoot. I am not going to ask them again.', 'Safeties on. Just let him walk past.'],
};
export const TIDE = {
  leak: ['HE BLEEDS. HE GETS TIRED. HE IS NOT A GOD', 'THEY TOLD YOU IT WAS A GAS MAIN. LOOK AGAIN', 'ASK WHO WAS UNDER THAT BUILDING', 'THE TIDE GOES OUT. IT ALWAYS COMES BACK'],
  who: 'LOW TIDE', q: 'Go on, then. We knew that you would hear the transmitter. There are three of us here, and nine hundred who are not here.',
  a: [['Burn the transmitter', 'You have had your last broadcast.', 'We have another one. We always have another one.'], ['Let them speak', 'Go on. Say it to my face. All of it.', '...You are not going to... All right. All right. My sister was on Brandt Avenue.'], ['Hand them to the police', 'Hands where I can see them. You will tell it to a judge.', 'A judge! He still thinks that there is one.']],
};

// They say they protect people. What they say when they break something themselves, when they hold back, and when he says so out loud.
Object.assign(SAY, {
  oops: ['No. That was not meant to happen.', 'That one is mine. I will answer for it.', 'Careful. CAREFUL. There are people in there.'],
  oops_hurt: ['No, no, no. Somebody help them. Somebody get to them!', 'I did that. That was me. Get them out of here.', 'They were not supposed to be near this.'],
  oops_tower: ['...What did I just do.', 'That was supposed to be empty. They told me it would be empty.', 'Look at it. I did that. Not you. Me.'],
  pull: ['Not through a building. Not for you.', 'There are people behind that wall.', 'I am not flying through somebody\'s kitchen to reach you.'],
  away: ['Not here. Too many people. Over there.', 'We do this somewhere nobody lives.', 'Away from them. Now.'],
  hyp: ['...I know. I KNOW.', 'Do not. Do not say that to me. Not you.', 'I was made to stop you. Nobody told me what it would cost them.'],
  recalled: ['They are calling me back. They have seen the footage. So have I.', 'I am being pulled out. Look at this street. I did this.'],
});
export const HYP = ['You came here to protect them. Look around you.', 'Who is the dangerous one now?', 'That was not me. Everybody saw that it was not me.', 'They sent you to save this street. Count what is left of it.'];

// Hitting Halcyon while they are on his side: three strikes, each answered differently, the fourth ends it.
Object.assign(ALLYSAY, {
  strike1: ['Watch it.', 'Careful. I count those.', 'Easy. Same side, remember?', 'I will call that a twitch.'],
  strike2: ['That was not an accident. Stop.', 'Twice. Do not make it a habit.', 'I felt that one. Stop.', 'Look at me. Whatever this is, stop it.'],
  strike3: ['Do that again and I will not forgive you.', 'Last warning. I mean it.', 'Once more, and we are finished. Choose.', 'I am standing right here. Hit me again and see what I become.'],
  strike4: ['So that is who you are.', 'I warned you. Three times.', 'Then we are done being friends.', 'I should have known.'],
  forgiven: ['Fine. We are good.', 'All right. Clean slate.', 'I have stopped counting. For now.', 'Forgotten. Mostly.'],
  eased: ['That, I can respect. One less on your tab.', 'Good work. I will let one go.', 'That is the man I agreed to work with.', 'Keep doing that and I forget the rest.'],
  gossip: ['did Vanguard just HIT Halcyon?? trouble in paradise??', 'uh. Vanguard and Halcyon are not looking friendly right now', 'mom and dad are fighting (Vanguard just swung at Halcyon)', 'I thought they were a team?? he just lit Halcyon up'],
});
