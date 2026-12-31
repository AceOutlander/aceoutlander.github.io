// Thirty people with a small story, told over several meetings.
// "## id | first and last name | when it can start". Each meeting: "- when | minutes to wait after the one before", "call: " what they shout to him, the line, his answers ("> button | reply | change"), "text: " a message on his phone afterwards.
export default `
## bridge | Marta Quill | did:rescue
- | 0
call: You! Wait! It was you!
I was in the one behind. On {place}. You pulled out the car in front, then you pulled out mine. I never got to say it.
> You are welcome | No, let me finish. I had a letter. I'll do it properly next time. | 12
> Are you all right? | I'm standing. I've been counting that as a win. | 14
> I do not remember you | No. I suppose there's a lot of us. | -4
text: This is Marta. From the car. Your office gave me this number, or I stole it, it's not clear. I'm writing you that letter.
- | 7
call: I've got it! I wrote the letter!
I can't read it out loud. I tried it on my dog, and we both had to go outside. So here. Just take it.
> I will read it tonight | Read it when it's quiet. It's got a joke at the end. | 12
> Read it to me now | "Dear you. I was thirty-four, and I thought that was all I got." ...No. No, you read the rest. | 15
text: Marta again. Did you get to the joke?
- | 9
call: Hey! I drove today!
First time since. Over the same bridge. My knuckles were white and I was singing. I wanted you to be the first to know.
> I am proud of you | Me too! Isn't that funny? Me too! | 15
> Good joke, by the way | You READ it! You got to the END! | 16

## rival | Dennis Pruitt | loved/neutral
- | 0
call: Excuse me. EXCUSE me. Mister Vanguard.
Dennis Pruitt. President of the {foe} Fan Club. We're not enemies. We're rivals. It's different. There's a form.
> How many of you are there? | Six. Five. My brother left. Six with the banner. | 6
> {foe}? Really? | {foe} doesn't break kiosks. I'm just putting that out there. | 1
> Good luck, Dennis | ...He knows my name. Don't be nice to me. It's confusing. | 9
- | 8
call: I've got a question from the committee.
Hypothetically. If somebody in our club had, hypothetically, enjoyed that last thing you did. What would the procedure be?
> Hypothetically, you can like us both | Is that ALLOWED? | 12
> There is no procedure | There's ALWAYS a procedure. I'll draft one. | 7
> Come to our side | I can't. I've got the jacket. It was forty dollars. | 5
text: Dennis Pruitt here. The motion "it is all right to like both" passed four to two. I abstained. Then I cried a bit.
- | 10
call: I've made a new banner!
It's got both of you on it. I had to fold it because the club's still split. But I'm on the fold. I wanted you to see it.
> It is the best banner I have seen | I sewed your cape on twice. It kept looking sad. | 16
> Where will you hang it? | My mother's balcony. She likes whoever's winning. | 13

## florist | Odile Brandt | did:property/did:building
- | 0
call: You. Don't fly off. I want a word.
See that shop? The one with half a front? That was mine. Flowers. Twenty-two years. You were chasing somebody. You didn't even look round.
> I am so sorry | Sorry. Well. That's more than the insurance said. | 9
> I will pay for all of it | It's not only the money. But yes. You will. | 13
> I caught him, though | And I swept up lilies for nine hours. | -10
text: Odile Brandt. The florist. They tell me it'll be six weeks. I've put the lilies in the bath.
- | 9
call: Come here. I want to show you something.
The new front's in. The glass is thicker. The man asked me what it should be strong enough for, and I said, "Him."
> It looks beautiful | It does, doesn't it? I hate that it does. | 9
> I will fly round it | You'll fly OVER it. High. I've drawn you a line. | 11
- | 10
call: You've got a minute. I know you do.
We open tomorrow. I made one bunch before anybody else gets one. White, with a bit of gold. I'm still cross. But take it.
> Thank you, Odile | Don't put it in cold water. And don't get used to it. | 18
> I will bring it to the hospital | ...Oh, you awful man. Now I can't be cross at all. | 22

## parent | Tomas Ferreira | loved/neutral
- | 0
call: Hey! Can I bother you? It's for my girl!
She's six. She stopped talking when we moved here. Not to anyone. But last week she pointed at the sky and said, "Him." One word. It was you.
> What is her name? | Inês. She'd die if she knew you asked. | 12
> Tell her I waved | She'll want to know which hand. She's like that. | 12
text: Tomas here. I told Inês you waved. She said "WHICH HAND." Two words! That's TWO!
- | 7
call: You won't believe it. Four words!
She said, "He should wear gloves." That's four. She thinks your hands are cold. She's asked me to ask you.
> They are a little cold | I KNEW you'd say that. She'll be so pleased with herself. | 13
> Tell her she is right | She's always right. It's exhausting. | 12
- | 9
call: She made you these!
One glove. She got bored before the second one. It's got seven fingers. She talked the whole time, by the way. The WHOLE time. I can't shut her up.
> I will wear it on Sundays | She'll check. She checks everything. | 18
> Give her this from me: thank you | She'll say "you're welcome." I'll cry. That's how this goes. | 17
text: She wants to know about the seventh finger. I said it was for flying. Please back me up.

## retired | Walt Ambrose | any
- | 0
call: Nice landing. You're heavy on the left.
Name's Walt. You won't have heard of me. Before your time there was a fella called the Night Porter. Gray mask. Big coat. Bad ankles. ...Well. Now I've got bad everything.
> You were the Night Porter? | Keep it down. I still owe a man for a window. | 12
> I never heard of him | No. Good. That was the whole idea. | 6
- | 8
call: Come on, sit. I want to tell you something.
Thirty years I did it. Couldn't fly. Couldn't lift. I had a torch and a loud voice. You know what most of them wanted? Somebody to notice.
> What made you stop? | A staircase. Not a villain. A staircase. | 12
> Were you ever afraid? | Every night. That's how I knew it was a school night. | 13
- | 9
call: There he is. I've got something for you.
It's the torch. It doesn't work. Never did, the last ten years. I just pointed it at people and they stopped. You keep it. You're the one on nights now.
> I will look after it | Look after THEM. The torch is only a torch. | 20
> You keep it. You still might need it. | ...You cheeky so-and-so. All right. All right. One more winter. | 20

## robber | Nico Sabel | did:arrest
- | 0
call: Hey, uh. Hi. You don't remember me.
You caught me last year. Outside the bank on Marrow. You put me down so softly I fell asleep in the police car. I'm out now. I'm trying.
> What are you doing now? | Bread. I make bread. I get up at three. Same hours as before, funny enough. | 11
> I am watching you | Good. That actually helps. | 5
> Good for you | People don't say that. They hold their bags. | 14
- | 8
call: Psst. It's me. Bread guy.
My old crew came by. They want a driver. It's a lot of money. I haven't said yes. I haven't said no. That's why I'm telling you.
> Say no. I will be near. | Okay. Okay. I'm going to say it. I'm going to say it with my chest. | 13
> It has to be your choice | I know. That's what's so annoying about it. | 12
text: said no. they laughed. then they left. i'm shaking. i made nine loaves. - nico
- | 9
call: Try this! Go on! It's still hot!
It's got my name on it. The loaf. "The Nico." It's a cop who buys it most. He knows. He tips.
> It is very good | It's the salt. And the not being in jail. | 18
> I am proud of you, Nico | Don't. I'm in an apron. I've got a reputation. | 19

## widow | Ruth Oyelaran | any
- | 0
call: Young man? Up there a lot, are you?
My husband's hat blew off the ferry in '98. He talked about it for the rest of his life. If you ever see a brown one. I know. I know. But if.
> What sort of hat? | Brown. Felt. He said it made him look like a detective. It didn't. | 9
> I will look for it | You're a kind liar. Thank you. | 11
- | 8
call: I'm not asking about the hat.
I only wanted to say, I found the photo. That's him. That's the hat. Look at him, he's so pleased with it. That's all. I just wanted somebody to see it.
> He looks like a detective | Oh, he'd have LOVED you. | 17
> You must miss him | At six o'clock, mostly. The rest of the day I manage. | 15
text: Hello this is Ruth my grandson is typing. She says there is soup on Thursdays. She says you do not have to knock.
- | 10
call: Oh, it's you! Look at my head!
I bought one. The hat. It's brown. It doesn't suit me either. I wore it on the ferry and I held on to it the whole way.
> It suits you perfectly | Liar. Kind liar. | 18
> He would be proud | He'd want it back. | 18

## student | Priya Nair | loved/neutral
- | 0
call: Sorry! Hi! It's for my degree!
I'm writing my thesis on you. "The Physics of a Man Who Shouldn't Work." I've got one question. How do you turn left?
> I lean | You LEAN? That's it? That's chapter four! | 8
> I decide to | I can't put that in an equation. I'll try. | 9
> I have no idea | Oh, that's worse. That's so much better. | 11
- | 8
call: I did the maths! It's bad!
According to my numbers, you should've burned up in March. Twice. Either I'm wrong, or physics is. My professor says it's me. I don't think it's me.
> Trust your numbers | I'm going to frame that. My professor's going to hate it. | 13
> March was very warm | It WAS? You felt it? I'm writing that down. | 12
text: Priya here. New theory. You're not breaking the rules, you just haven't been told about them. Do NOT look up gravity until I hand this in.
- | 10
call: I PASSED! I passed!
They asked for my conclusion. I said, "He leans." There was a very long silence, and then one of them laughed, and then they ALL passed me.
> Doctor Nair | Say it again. Say it once more. | 20
> I leaned all the way here | I'm going to need that in writing. | 18

## cabbie | Gus Pantelis | any
- | 0
call: You! Cape! You ever take a taxi?
Didn't think so. Thirty years I'm driving. You know what you've done to me? People look UP. Nobody looks for a cab any more.
> I could take one now | You'd break the seat. ...Get in. No. You'd break the seat. | 9
> I send you customers | HOW? By dropping them? | 3
- | 8
call: Hey! I put you in the window!
"As recommended by Vanguard." You never recommended me. But you never said I was bad. So.
> I recommend you | On the record? Oh, that's going on the ROOF. | 14
> Take the sign down | Half of it. I'll take down the "by." | -1
- | 9
call: You're not going to believe my night!
A woman in labor. Rush hour. I looked up for you, and you weren't there. So I did it. Me! In the bus lane! It's a girl! They called her Gus!
> You did my job tonight | Yeah. Yeah, I did. Terrible hours, you've got. | 20
> Gus? | It's short for something. We'll think of something. | 18

## choir | Bernadette Low | any
- | 0
call: Excuse me! Do you sing?
We're short of a bass. St. Alder's choir. It's four old ladies and a man who hums. You've got the chest for it.
> I do not sing | Everybody sings. Some people just haven't been asked nicely. | 8
> What do you sing? | Mostly we argue. But then, for three minutes, we don't. | 11
- | 8
call: We've got a concert! You don't have to come!
But I've told everybody you might. I'm so sorry. We've sold every ticket. We've NEVER sold a ticket.
> I will listen from above | From the roof? Then we'll sing upwards. | 16
> You should not have said that | I know. I was carried away. It's what we do. | 4
text: Bernadette from the choir. The man who hums has learned a WORD.
- night/evening | 9
call: You heard us! I know you heard us!
Did you? On the last note, something went by the window, and everybody saw it, and nobody stopped. We held that note for eleven seconds. Harold fainted.
> It was beautiful | I KNOW. I was there. But thank you. | 18
> Is Harold all right? | He's never been better. He wants to do it again. | 17

## twins | Ellis Marr | loved/neutral
- | 0
call: Hey, it's me again! From this morning!
You told my brother "nice jacket." He won't take it off. We're twins. I'm the one WITHOUT the nice jacket.
> Nice shoes | Oh, he's going to be FURIOUS. | 11
> I thought you were him | Everybody does. Even our mother. Even ME, once. | 7
- | 8
call: It's Ellis! With the shoes!
He's bought the same shoes. Now it's the jacket AND the shoes. You've got to say one more thing. A thing he can't buy.
> You are the funny one | ...HA! Oh, that's it. That's the one. He'll never get over it. | 16
> Be kind to your brother | I am! I'm winning kindly! | 12
- | 8
call: Okay. This one's serious. It'll be quick.
He's moving. Port Calder. For a job. We've never lived more than one wall apart. I keep knocking on it. ...Say something funny.
> He took the ugly jacket with him | HAHAHA. ...Yeah. Yeah, he did. Thanks. | 17
> I will wave to him from you | Wave with the shoes. He'll know. | 18

## chef | Lucio Vento | any
- | 0
call: You! You flew over my restaurant!
At eight o'clock. On a Saturday. The soufflés. ALL the soufflés. Forty-one of them went down at once. I heard them sigh.
> I am sorry about the soufflés | Say it to THEM. ...No. It's fine. They were a little sad already. | 9
> It is only eggs | "Only eggs." Get out of my street. | -8
- | 8
call: I've made a new dish. Because of you.
It's flat. It's supposed to be flat. "The Flyover." Eighteen dollars. The critics are weeping.
> Can I try it? | You can. You'll be charged. | 13
> So I get half | You get a spoon. | 9
text: Lucio. Saturday, eight o'clock. Fly over. LOW. I've got a room full of critics and I want them to see it happen.
- | 10
call: They gave me a star! A STAR!
For a mistake! For YOUR mistake! Thirty years I do everything right, and nothing. One man goes by too fast, and they give me a star!
> You made it a dish | ...I did, didn't I. I did do that part. | 18
> You are welcome | I'll never forgive you. Come on Tuesday, it's lamb. | 17

## insomniac | Hal Denby | night
- night | 0
call: Can't sleep either?
I walk. Every night. Doctor says it's nerves. I just like it better when there's nobody to be tired in front of. You go by at about two. I set my watch by you.
> I hear you walking | You do? Huh. Then I'm not walking on my own. | 13
> You should rest | You should too. Look at us. | 9
- night | 7
call: Two o'clock. Right on time.
I made two coffees. I know you won't drink it. It's just, one looked silly.
> Thank you | You're holding it! Careful, it's— no. No, I suppose it isn't hot to you. | 16
> What keeps you up? | A phone that didn't ring. It was a long time ago. It's a loud thing, a phone that doesn't ring. | 15
- | 10
call: Hey. HEY. It's daytime!
I slept. Seven hours. I woke up and I thought I was ill. I wanted to come and see what you look like with the lights on.
> And? | Tired. You look tired, my friend. Your turn. | 20
> I missed you at two | Did you? ...That's going to keep me up. In a good way. | 21

## chess | Abram Kessel | any
- | 0
call: Sit. Play. You've got two minutes.
I've sat at this table nineteen years. I've beaten a mayor, a bishop and a man who said he WAS a bishop. Your move. No looking through the board.
> King's pawn | Boring. Good. Honest men open boring. | 9
> I do not play | That's what the bishop said. | 4
- | 7
call: I've thought about your move.
I've got an answer. It took me a week. Knight. There. Now you think about THAT while you're lifting buses.
> Bishop takes | ...Hm. HM. Go away. Go away, I'm thinking. | 13
> I resign | Coward! Nobody resigns on move two! | 5
text: Kessel. QUEEN. I have moved my QUEEN. Do not cheat with the eyes.
- | 9
call: It's a draw! I checked! It's a DRAW!
Nineteen years and I've never had a draw. You know what a draw is? It's two people who both turned up. Come back. We'll start again.
> White or black? | HA! He wants WHITE. | 19
> It was an honor | It was a GAME. That's better than an honor. | 18

## nursejo | Joanne Teller | did:hurt/did:rescue
- | 0
call: You. Yes, you. I need a grown-up.
There's a man on my ward from {place}. No visitors. He tells everybody you know him. You don't, do you? But he's telling everybody.
> Tell him I said hello | I'll tell him. He'll want to know the exact words. | 13
> I will come and see him | If you do, bring grapes. If you say it and don't, don't tell me you said it. | 14
> I do not know him | No. I know. That's why I'm asking. | -8
- | 8
call: He's going home! My man from {place}!
He walked out. He told the whole corridor you two go back years. He even told ME. And I made it up!
> We do go back years | Oh, stop it. I've got mascara on. | 17
> How is he? | Thinner. Louder. He's joined a choir. | 15
text: Jo from the ward. He's sent a card. It's addressed to both of us. It just says "from your friend."

## painter | Sable Okoro | any
- | 0
call: Don't move! Stay in the light!
I'm painting you. On the side of the bakery. I've done the boots eleven times. How do you stand? Do you just... stand?
> Like this | THAT. Oh, that's it. It's all in the one hip. | 10
> Did you ask the baker? | I asked the WALL. | 7
- | 8
call: Come and see! No! It's not finished!
Everyone's got an opinion. They want you smiling. They want you angry. One man wants a horse. I don't know what to do with your face.
> Leave it blank | ...So they can put their own on. Oh. OH. | 17
> Paint what you see | That's what I'm afraid of. | 13
- | 10
call: It's done. Tell me the truth.
I left the face blank. People stand in front of it for ages. A little boy asked who it was, and his gran said, "It depends on the day."
> It is the truest one of me | I'm going to go and be sick with happiness. | 20
> I wish it had a face | So give it one. That's what it's for. | 17

## inventor | Fergus Bly | loved/neutral
- | 0
call: Hold on! Don't fly! I can do that too!
Well. Nearly. It's a jetpack. It's a leaf blower. It's two leaf blowers. I've been up four feet.
> Please do not do that | That's what the hospital said. | 7
> Four feet is good | It was sideways. But I'm counting it. | 11
- | 8
call: Six feet! SIX!
And I landed! On a man! He's fine! He's my investor now! I just need you to tell me one thing. What do I do with my legs?
> Together, and point the toes | TOGETHER. I've been doing a sort of frog. | 14
> Keep them on the ground | You sound like my wife. | 4
text: Fergus. Nine feet. NINE. I was over the fence. I saw the neighbor's pool. It's green.
- | 9
call: I'm stopping. I wanted to tell you myself.
I got up there. Fourteen feet. It was quiet, wasn't it? I looked down and saw my wife with her hands over her face. So I came down. I've sold the leaf blowers. One of them.
> You flew, Fergus | I did. I flew. They can't take that off me. | 20
> You made the right choice | It was a very small, very loud sky. | 17

## bully | Kit Haverly | loved/neutral
- | 0
call: Are you real? Prove it.
I'm eighteen. I've just started at the college. There's these three guys. They're waiting at the gate. It's not a thing. It's just every day.
> I will walk you there | You WOULD? ...No. No, then it's only worse on Monday. But you would? | 12
> What do you want to do? | Nobody asks me that. They just tell me to tell somebody. | 14
- | 7
call: I said something! To those guys!
I said, "Is this really what you do all day?" One of them didn't have an answer. I don't think anybody ever asked HIM either.
> That was braver than flying | It didn't feel brave. It felt like throwing up. | 16
> Good | "Good." That's it? ...Okay. It WAS good. | 11
text: kit here. one of the 3 guys sits with me now. his name's Owen. he's bad at maths. i'm bad at everything else
- | 9
call: This is Owen! Owen, this is him! I TOLD you!
He's not here. He's at the bus stop. He's shy. He asked me to ask if you're mad at him.
> Tell him no | I already told him no. But it's better coming from you. | 18
> Tell him to keep it up | He'll cry. He cries at adverts. | 17

## lost | Edgar Whitlow | any
- | 0
call: Pardon me. Is this the way to the ferry?
I've got to meet my wife. She doesn't like it when I'm late. She's got a yellow coat. You'd know her.
> The ferry is that way | That way. Yes. It's always been that way. Thank you. | 9
> Shall I take you home? | Home? No, no. The ferry. She's waiting. | 9
> Is there somebody I can call? | My daughter. The number's in my pocket. She puts it there. She thinks I don't know. | 14
text: This is Edgar Whitlow's daughter. He got home. He said a tall man in a costume was very polite to him. Thank you. It's hard some days.
- | 8
call: Pardon me. Is this the way to the ferry?
I don't believe we've met. I'm Edgar. I'm meeting my wife.
> Hello, Edgar | Hello! What a nice coat. Is it warm? | 13
> A yellow coat, yes? | You KNOW her! Oh, good. Then I'm in the right place. | 18
- | 9
call: Ah! There you are!
I know you. I do. You're the fellow who knows about the yellow coat. ...I don't always. But I do today. I wanted to tell you while I do.
> I will remember it for you | Would you? That's very kind. It was yellow. Like a lemon. | 24
> It is good to see you, Edgar | It's good to be seen. | 22

## landlord | Vernon Stack | neutral/feared
- | 0
call: You're bad for rent, you know that?
Vernon Stack. I own eleven buildings. You flew past one, and now everybody wants a discount for "sky noise." You're costing me.
> Fix their heating first | Who TOLD you about the heating? | 3
> I can fly past all eleven | Is that... are you threatening me with NOISE? | -2
- | 8
call: I fixed the heating. Are you happy?
They sent me a card. The tenants. All of them signed it. Nobody has ever sent me a card. It's got a badger on it.
> How did that feel? | Warm. It felt warm. It's probably the heating. | 14
> Now the elevators | You're a MONSTER. ...I'll make a call. | 11
- | 10
call: They invited me to dinner! My TENANTS!
Six floors of people. There was a cake. A child sat on me. I've lowered the rent. I don't know what's happening to me. Is it you? Are you doing this?
> It is only you, Vernon | That's the worst news I've had all year. | 20
> Bring the badger card | I've FRAMED the badger card. | 19

## bus | Imelda Cross | any
- | 0
call: Ding ding! Bus coming through!
Imelda. Number eleven. You lifted my bus once. With me in it. I'd just mopped. Everybody clapped, and there was coffee EVERYWHERE.
> I am sorry about the coffee | It was my good coffee. But I'm alive. So, swings and roundabouts. | 10
> You were very calm | I was SCREAMING. You were outside. | 11
- | 8
call: They've put a plaque on my bus!
"This bus was lifted." That's all it says. People sit in it on purpose. There's a man who comes on Sundays and just touches the ceiling.
> They should put your name on it | ...They should, shouldn't they? I was DRIVING it. | 14
> Drive safe, Imelda | I always do. It's you I worry about. | 12
text: Imelda, number 11. They've changed the plaque. "Driven by I. Cross. Also lifted." ALSO!
- | 9
call: Last day today! I'm retiring!
Thirty-one years. Four million people, I worked it out. I never dropped one. How many have YOU carried?
> Not four million | HA! No. You haven't. You remember that. | 19
> One more trip? | Oh, go on. But YOU'RE on the bus this time. You're paying. | 21

## liar | Bo Castellan | loved
- | 0
call: Hey, buddy! It's me! Your old pal Bo!
Just go along with it. Please. Those people behind me think we're friends. I said it once, at a barbecue, and it got away from me.
> Good to see you, Bo | You're the best! Everyone! He's the BEST! | 14
> I have never seen this man | Ha ha! He always does that! ...Thanks a lot. | -7
> We should talk about the lying | I KNOW. I know. | 6
- | 8
call: Psst! It's Bo! It got worse!
They want you to come to my birthday. I said you were busy. They said, "Every year?" I've got to tell them the truth, don't I?
> Yes | I thought you'd say that. A real friend would say that. ...Oh. | 13
> When is it? | Saturday. Don't. Don't do that. Don't make it TRUE. | 15
- | 9
call: I told them. I told everybody.
I said, "I don't know him. I only met him because I lied about it." It was dead quiet. And my wife's uncle said, "So you HAVE met him?" And now I'm more popular than before.
> Happy birthday, Bo | You KNEW it was... okay. Okay. I've got something in my eye. | 20
> Well done | Best friend I never had. | 18

## guard | Mila Straub | any
- | 0
call: Sir? Is it all right if I ask you something?
I'm a night guard. At the museum. Nothing ever happens. Nine years. I'm good at it, and nobody will ever know, because nothing ever happens.
> Then you are very good at it | ...I've waited nine years for somebody to put it like that. | 15
> Are you bored? | I know every painting. There's one that looks away when I walk past. | 9
- night | 7
call: Something HAPPENED!
A raccoon! In Renaissance! I chased it for an hour! I've never been so alive! I cornered it by the Duke of Whatever! We looked at each other!
> Who won? | We came to an understanding. | 15
> Are you hurt? | Only in the pride. And here, on the ankle. | 12
text: Mila from the museum. He comes every Tuesday now. The raccoon. I've put him in the log as "visitor."
- | 9
call: I got a medal! It's a small one!
"For nine years of nothing." That's what it says. My boss has got a sense of humor. I'm wearing it under my jacket. I just wanted another guard to see it.
> From one guard to another: well done | I'm not going to cry in uniform. I'm NOT. | 21
> How is the raccoon? | He's got a medal too. I made it. It's a bottle cap. | 20

## poet | Cass Winterbourne | any
- | 0
call: Do you know what rhymes with "Vanguard"?
Nothing. NOTHING does. I've been paid for a poem about you, and I've got four pages of "man hard." It's a disaster.
> Lanyard | ...LANYARD. You genius. That's going to be terrible. | 11
> Do not rhyme it | Free verse? For CITY HALL? | 8
- | 8
call: I read it out! At City Hall!
"He stands, a lanyard—" and somebody laughed. And then everybody laughed. And the thing is, it was the best bit. So now I write funny ones. I've never been so happy.
> Read me one | "The man flew by. My hat did too. One came back. It wasn't you." | 16
> I inspired a lanyard | You ARE the lanyard. | 13
text: Cass. My book's called "Lanyard." It's coming out in spring. You're on page one, eleven and all the rest.

## gardener | Ivo Marchand | any
- | 0
call: Careful! You're standing on Gerald!
Gerald's a cabbage. This whole strip was a parking lot. Now it's carrots. And Gerald. You land here, you land SOFTLY.
> Sorry, Gerald | He says it's all right. He's a very forgiving cabbage. | 13
> It is only a cabbage | You're only a man in a cape. We don't say it to your face. | -5
- | 7
call: No rain for a week! You couldn't, could you?
You could fetch a cloud. A small one. I'd never ask. I'm asking.
> I will see what I can do | Not a STORM. Remember, Gerald's delicate. | 12
> Clouds do not work like that | Do they not? I thought you'd know somebody. | 8
- rain | 6
call: You DID it! It's RAINING!
Look at them! Look at the carrots! Look at GERALD! He's enormous! I don't care if it was you. I'm telling everybody it was you.
> It was the weather | That's EXACTLY what you'd say. | 18
> Gerald earned it | He DID. He's going in the show. He won't win. But he's going. | 20

## exwife | Paloma Reyes | loved/neutral
- | 0
call: You saved my ex-husband. I want to complain.
I'm joking. Half. He was stuck on a ledge, being dramatic, and up you came. Now he's had a "new start." He's taken up POTTERY.
> Should I put him back? | HA! Oh, I like you. No. ...No. Leave him. | 13
> People change | Do they? He's made me a bowl. It leaks. | 9
- | 8
call: Update on the pottery!
He made another bowl. It holds soup. It holds SOUP. I had soup from it last night. I don't know what to do with that information.
> Was he there? | ...He made the soup. | 16
> It is only soup | It's never only soup. | 12
text: Paloma. We're not getting back together. We're having lunch. On Sundays. It's completely different. Don't smile.
- | 9
call: Don't say a word. Don't you say one WORD.
He asked me. With a BOWL. He put the ring in a bowl, and it leaked. It's your fault. You could've just left him on that ledge.
> Congratulations | You're invited. You're paying for the bowls. | 21
> ... | That's right. Not a word. ...Thank you. | 21

## vet | Gordon Pike | feared/neutral
- | 0
call: You and me ought to talk.
I was in the army. The day they sent us after you. I was in the third truck. I could've fired. I had a clear shot, and you looked at me. And you went round.
> I remember the truck | I've thought about it every day since. I had a sandwich in my hand. | 13
> You were only following orders | Yeah. That's what I was afraid of. | 9
- | 8
call: Got a minute? I handed in my papers.
I kept thinking, who else would've gone round? I couldn't come up with anyone I work with. So I quit. I coach kids' football now. We're terrible.
> Is it better? | There's more mud and less paperwork. It's better. | 16
> You were a good soldier | I was an okay soldier. I'm a TERRIBLE coach. I love it. | 16
text: Pike. We lost 9-0. A kid did a cartwheel in goal. Best day of my life.
- | 9
call: We scored! ONE GOAL!
We lost eight to one. But ONE! They carried me! I weigh two hundred and twenty pounds! They dropped me! I don't care!
> I heard the cheer | From UP there? They're going to lose their minds. | 20
> Next time, two | Let's not go crazy. | 18

## singer | Delphine Mercer | any
- | 0
call: You ruined my open mic, you know.
Second song. Dead quiet. Then BOOM, you went over, and every glass in the place shook in B flat. My song's in A.
> I will fly in A | Can you DO that? Don't say that if you can't do that. | 12
> How was the song? | Sad. It got sadder. People loved it. | 11
- evening/night | 8
call: I changed the song! It's in B flat now!
I leave a gap. In the middle. Right where you came through. Everybody holds their breath and looks at the ceiling. It's the best part.
> When do you play? | Fridays, ten o'clock. You don't have to. But the gap's there. | 17
> You left a gap for me | I left a gap for NOISE. ...And you. A bit. | 17
text: Delphine. Ten past ten. Right in the gap. Was that YOU? The whole room screamed. I forgot the words. I'm still shaking.
- | 9
call: They want to record it! The gap song!
The man asked, "What do we put in the gap?" And I said, "Nothing. You wait." He didn't get it. I walked out. Then he rang and said, "Okay. We'll wait."
> I will buy one | You'll get one FREE. You're in the band. | 21
> You were right to walk out | I've never walked out of anything. My legs were like string. | 20

## baker2 | Agnes Holloway | loved/neutral
- | 0
call: Yoo-hoo! Big fella! You look thin!
I'm Agnes. I bake when I'm nervous, and I live in this city, so you can imagine. Take a scone. Take four.
> Thank you, Agnes | Look at him eat. LOOK at him. Isn't that lovely. | 14
> I do not need to eat | Nobody NEEDS a scone, dear. | 9
- | 7
call: I've had an idea! It's about the scones!
Every time you save someone, I'll bake them one batch. I've got the names from the paper. I've done nineteen so far. My oven's got a limp.
> They will never forget it | It's only flour. It's just so they know somebody noticed. | 17
> Let me buy you an oven | Oh, no. No, no. ...What color? | 16
text: Agnes here!! The people from {place} wrote back!! They want the recipe!! I said NO!! It's MINE!!
- | 9
call: There you are! Shut your eyes! Open your hands!
It's a cake. It's got all their names on. All the ones who wrote back. It got quite big. I had to borrow a door.
> I do not know what to say | Then don't, dear. Have the corner. The corner's best. | 23
> We should share it with them | They're all at my house. ALL of them. Come on. There's coffee. | 24

## keeper | Iris Vane | any
- | 0
call: You there! You're the light that moves!
I keep the harbor light at Port Calder. I write down everything that goes by. "Ferry. Ferry. Fog. HIM." You're in the book two hundred and six times.
> What do you write about me? | Speed, height and mood. Your mood's harder in fog. | 11
> Does the light still matter? | Ask a boat. | 7
- | 8
call: They want to switch it off. My light.
Everybody's got satellites. They say it's "charming, but costly." Eighty years it's been lit. I told them there's one fella who still steers by it. I meant you. I hope that's all right.
> I do steer by it | You DO? Will you say so? To a man with a folder? | 17
> I am sorry, Iris | Don't be sorry. Be loud. | 9
text: Iris Vane, Harbor Light. The man with the folder has gone home. He asked if you really use it. I showed him page 206.
- | 9
call: It stays! The light STAYS!
Ten more years, they've signed it. So tonight I'm going to swing her round once, right across the bay. When it goes over you, that's me saying thank you.
> I will be there | Then I'll write it down. "Clear. No wind. HIM." | 22
> Keep the book open | I've bought a new one. It's a fat one. | 21
`;
