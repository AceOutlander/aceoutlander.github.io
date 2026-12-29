// Dr. Ilse Kestrel. What she says, what her screens say, and what the city makes of it. The night it began: tram 9, six
// years ago. He stopped it in four metres. The report said the brakes had failed. Eleven people sat in it; two were hers.
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const NAME = 'THE CONDUCTOR', CSS = '#e08a4a';

export const HINTS = [
  { id: 'lamps', who: 'Det. Amari', text: 'Odd one. Every screen downtown went dark for four seconds, and the traffic control room swears it heard music on the line. Five notes. Probably nothing.', post: ['did anybody else hear the crossing signals HUM just now. five notes. i am not crazy', 'every screen on the avenue went black and there were five orange lines on it, like sheet music. then a shoe commercial. ok', 'my elevator stopped, hummed at me, and carried on. I took the stairs for the rest of my life'] },
  { id: 'drone', who: 'Something is following you', text: 'A small machine, copper rings, keeping its distance. It is humming.', caught: 'It hums five notes, says "Too fast, Vanguard. You are always too fast," and burns out in your hand.' },
  { id: 'crate', who: 'Det. Amari', text: 'We took one of those Marchetti bombs apart. The solder work is beautiful. There is a tiny engraving inside, a tram, with the number 9. Whoever builds these is not a gangster.' },
];
// messages from no number at all, on the phone
export const MESSAGES = {
  first: 'Do you remember tram 9? No. I did not think so. They told you the brakes failed. I designed those brakes.',
  second: 'You were very quick with the bridge people. I timed you. You could have been nineteen seconds quicker, but you stopped to wave.',
  third: 'My daughter was called Wren. She was seven. She liked to stand at the front window, because there the city comes towards you.',
  last: 'I have been collecting what you leave behind. Every broken wall, for six years. Come to the Common tonight. I want to show you what it adds up to.',
};
export const SCREEN = {
  intro: ['GOOD EVENING, HARROW BAY', 'I am your Conductor. Tonight, a programme in three movements. The soloist never rehearses.'],
  two: ['A SMALL EXERCISE', 'Two emergencies. One hero. Watch which one he chooses, and ask him why.'],
  three: ['AN EXERCISE FOR THREE VOICES', 'He will tell you he did his best. Count for yourselves.'],
  train: ['FIRST MOVEMENT: ALLEGRO', 'Tram 9 again, only longer. This time everybody is watching how he stops it.'],
  tower: ['SECOND MOVEMENT: GRAVE', 'One tower, one street full of people. He is strong enough. He was always strong enough.'],
  machine: ['FINALE: TUTTI', 'Built from everything he ever broke. Listen to it stand up.'],
};
export const SAY = {
  verdict: { all: ['"All of them? ...Again. From the beginning."', '"No mistakes. How irritating. How does it feel, being careful?"'], some: ['"You see? You chose. You always choose, and they always call it a miracle."', '"{lost} of them did not get a hero tonight. Who tells their families? Not you."'], none: ['"Neither. Not one. And tomorrow the paper will say you were assisting."'] },
  train: ['"Front window, Vanguard. There are children at the front window."', '"Three resonators on the roof. As long as they sing, you will not hold on to anything."', '"Listen for the beat. You have never once listened."'],
  trainWon: ['"Slowly. You CAN do it slowly." For a moment she forgets to conduct. "Six years I told myself that you could not."'], trainLost: ['"And they will say the brakes failed." The screens go dark, one after the other.'],
  relay: ['"One voice less."', '"Careful with that. I built it from your bus stop."', '"Fine. A cappella, then."'],
  decoy: ['"Did you think I would stand there and let you touch me?" Where she stood there are only machines, scattering.'],
  tower: ['"Everybody inside it paid rent to stand where you threw somebody last spring."', '"Hold it. Go on. Holding things is what you are for."', '"On the beat, or it slips. Music is only patience."'],
  towerWon: ['"You waited for them. Every single one." The baton hangs still. "Why could you not wait for eleven?"'], towerLost: ['"Dust. It always ends in dust with you. I have so much of it by now."'],
  rise: ['"Four hundred tonnes of your apologies. Stand up, my dear."'], hit: ['"It has no feelings. I made sure. I took them all."', '"Again! Break it again! I have six years of spare parts!"'],
  joint: ['"The knee. That was a bakery on Alder Street."', '"That arm was three buses and a school roof."', '"You always find the weak place. It is the only thing you look for."', '"No. No, no. Hold the tempo!"'],
  heart: ['"Do not touch that. It is the motor of tram 9."'], song: ['The machine is about to sing. Block on the beat!'], down: ['"There. Now you know what it is like, when it does not matter how strong you are."'],
  halcyon: ['"I was told to watch you. I have watched enough. Which leg do you want?"', '"Do not make a speech. I take the left."'], halcyonDown: ['"That was for me? I am flattered. Keep going."'],
};
// face to face, in the rubble
export const END = {
  who: 'Dr. Ilse Kestrel', text: 'The baton is broken. She is sitting in the dust of her own machine, and she does not run. "Well? You have never had to look at one of us afterwards."',
  a: [['Arrest her', 'It ends here'], ['Kill her', 'It ends here'], ['"Tell me about tram 9."', 'Listen']],
  tell: '"You stopped it in four metres. From ninety kilometres an hour. Everybody clapped. Then they opened the doors." She holds out a small recorder. "The control room. Your voice is on it. You said: say it was the brakes."',
  b: [['Tell the city the truth', 'On every screen, now'], ['Bury it', 'Crush the recorder']],
  truth: ['"It was not the brakes. It was me. I stopped it too hard, eleven people died, and I let them lie about it. Their names are on the screen behind me."', 'She reads the names with you. At the ninth her voice goes, and you read the last two alone. Anton. Wren. Then she holds out her hands to the police.'],
  bury: ['The recorder makes a very small sound in your fist. She looks at your hand for a long time. "Yes," she says. "That is the sound."', 'They take her out through the back. The report says: gas main.'],
  arrest: ['She holds out her wrists. "You will not ask me why. That is all right. The next one will."', ''], kill: ['It is very quiet. Then every screen in the city turns on at once.', 'She had it set to her own pulse. TRAM 9. THE RECORDING. EVERYTHING.'],
};
export const NEWS = {
  hint: ['SCREENS GO DARK DOWNTOWN: "FIVE NOTES, THEN NOTHING"'], intro: ['WHO IS "THE CONDUCTOR"? HACKED SCREENS THREATEN THE CITY'], all: ['HE WAS IN BOTH PLACES: EVERYBODY LIVES'], some: ['THE CONDUCTOR MAKES HIM CHOOSE, {lost} DEAD'], none: ['TWO DISASTERS, NO HERO'],
  trainWon: ['RUNAWAY TRAIN STOPPED BY HAND. SLOWLY'], trainLost: ['CONDUCTOR\'S TRAIN GOES OFF THE LINE'], towerWon: ['HE HELD UP A SKYSCRAPER UNTIL THE STREET WAS EMPTY'], towerEmpty: ['TOWER FALLS INTO AN EMPTY STREET, NOBODY HURT'], towerLost: ['SKYSCRAPER COLLAPSES ON A FULL STREET'],
  rise: ['IT IS STANDING UP IN HARROW COMMON. STAY INSIDE'], truth: ['"IT WAS ME." VANGUARD TELLS THE CITY ABOUT TRAM 9'], bury: ['THE CONDUCTOR IN CUSTODY. TRAM 9 INQUIRY "CLOSED"'], arrest: ['THE CONDUCTOR ARRESTED IN HARROW COMMON'], kill: ['VANGUARD KILLS DR. ILSE KESTREL', 'TRAM 9: THE RECORDING SHE LEFT BEHIND'], leak: ['TRAM 9 RECORDING SURFACES: "SAY IT WAS THE BRAKES"'],
};
export const POSTS = {
  intro: ['she is on EVERY screen. the bus stop. the laundromat. my MICROWAVE has five orange lines on it', 'The Conductor?? The coat though. I am scared and I want the coat.', 'why does the evil music lady have a better theme than every hero show ever made'],
  train: ['WE ARE ON THE TRAIN. it is not stopping. there are things on the roof SINGING', 'he is flying next to our window. he just nodded at my kid. MY KID NODDED BACK'],
  trainWon: ['he stopped it so gently my coffee did not spill. I am sobbing into a full coffee', 'My daughter was at the front window. She says he looked more scared than she was.'],
  tower: ['the whole tower is LEANING and he is just. holding it. people are walking out like it is a fire drill', 'Do not film. WALK. He can not hold it forever. Well maybe he can. WALK.'],
  towerWon: ['Sixty floors and he waited for my grandmother and her walker. I timed it. Four minutes. He waited.'], rise: ['there is a leg in the park. a LEG. it is made of a bus', 'that is my old balcony. on its shoulder. I recognize the plants'],
  truth: ['My brother was number four on tram 9. Six years. Thank you for saying his name.', 'I do not know if I forgive him. I know I believe him now.', 'eleven candles at the old tram stop tonight. he came. he did not say anything. he stood at the back.'], bury: ['funny how the inquiry closed the same night. funny how they always do.', 'the music lady is gone and nobody will say where. I liked it better when she was loud'],
  arrest: ['Arrested. Alive. After all that. ok, that is the Vanguard I tell my kids about.'], kill: ['he killed her. and then we all heard why she did it.', 'listen to the recording before you clap'],
};
export const DEAD9 = ['ADA OYELARAN', 'SAMUEL BRIX', 'MARIT HOLM', 'JONAS VEGA', 'PETRA LINDQVIST', 'OMAR DELACROIX', 'RUTH ABERNATHY', 'LEO TANAKA', 'CLARA MOSS', 'ANTON KESTREL', 'WREN KESTREL'];
