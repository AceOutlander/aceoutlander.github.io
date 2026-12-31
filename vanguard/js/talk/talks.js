// Pressing V beside somebody. "# voices | when | key", what they say, then his answers: "> button | their reply | what they think of him, plus or minus | what they say the next time".
export default `
# any | loved | hello
Oh! You're talking to me. To ME. Okay. Hi.
> How are you today? | Nobody's asked me that since March. I'm good. I'm actually good! | 8 | You asked how I was last time. I went home and called my sister. We talked for two hours.
> Need any help? | With what? My taxes? Kidding. Unless you do taxes. | 5 | You offered to help me once. I still haven't done those taxes.
> Stay out of trouble. | Me? I return library books early! | 1 | I've stayed out of trouble, like you said. It's been a bit dull.

# any | loved | wish
If you could fix one thing in this city, what would it be?
> The crime | Then you're doing it. Slowly. But you're doing it. | 4 | You said you'd fix the crime. I left my bike unlocked. It's still there!
> The traffic | You're a saint. I'll put that on a shirt. | 5 | You told me you'd fix the traffic. I was in it for an hour this morning. No pressure.
> Nothing. It's mine as it is. | ...Yours. Right. Sure. | -4 | You said the city was yours. I've been thinking about that. A lot.

# any | loved | flying
Can I ask? What's it like, up there?
> Quiet | I'd love a bit of quiet. I've got twins. | 5 | You told me it's quiet up there. I think about it when the twins start.
> Cold | See, I always said you should have sleeves. Thicker ones. | 4 | You said it's cold up there. I knitted something. It's at home. It's... wide.
> Lonely, sometimes | Oh. Oh, love. Well. You can always come down here. | 9 | You said it gets lonely. So I'm saying hello. Hello.

# any | neutral | trust
Be honest with me. Should I be scared of you?
> No. Never. | I'd like to believe that. I'm going to try. | 6 | You told me I never had to be scared of you. I'm holding you to it.
> Only if you break the law | I crossed on red this morning. You're joking. ARE you joking? | -1 | I've crossed on green every day since we talked. EVERY day.
> Maybe a little | That's the first honest thing anybody's said to me this week. | 1 | "Maybe a little," you said. I've told that story at three dinners.

# any | neutral | broken
Every time you help, something breaks. Do you notice that?
> I am sorry about that | Huh. I had a whole argument ready. Now I don't know what to do with my hands. | 9 | You said sorry last time. Nobody says sorry. I told everyone.
> Would you rather I did not come? | No. ...No. Just, you know. Use the road. | 1 | I've thought about it. I'd rather you came. Just mind the kiosk.
> Buildings can be rebuilt | Tell that to my cousin's florist. | -6 | My cousin's florist is still shut. "Buildings can be rebuilt." Can they.

# any | neutral | change
You used to be different. What happened?
> I am trying to be better | Then keep going. We're watching. In a nice way. | 7 | You said you were trying. I've been looking out for it. I think I've seen some.
> Nothing happened | Okay. If you say so. | -2 | "Nothing happened," you told me. You still look like something happened.
> You all did | Wow. All of us? Even my mom? | -8 | I told my mom you blame her. She's written you a letter. It isn't nice.

# any | feared | please
Please. I haven't done anything. I've got soup at home.
> I am not here to hurt you | Okay. Okay. Can I put my hands down? They're up by themselves. | 12 | You didn't hurt me last time. I tell people that. They don't believe me.
> Go home | Thank you. Thank you. I'm going. I'm already gone. | 3 | You let me go home. The soup was good. I cried in it.
> Then why are you shaking? | Because you're YOU! | -8 | I shook for two days after we talked. My tea went everywhere.

# any | feared | why
Can I ask you something? You won't be angry? Why do you do it?
> I will stop | Do you mean that? You'd really...? I want to believe it so badly. | 10 | You said you'd stop. I told my kids. Don't make me a liar.
> To keep you safe | From who? From WHO? | -4 | Safe, you said. I've got a chair against my door.
> Because I can | ...That's what I was afraid of. | -14 | "Because I can." I hear that when I turn the lights off.

# fan | loved | photo
Would you... could I... is a picture okay? My hands are shaking. It'll be blurry. I don't care.
> Of course | THANK you! I'm going to hang it over the bed! The cat's bed! | 10 | I framed our picture! You can only see your elbow, but it's a GREAT elbow!
> Make it quick | Quick! Yes! Done! I got the lamppost! | 3 | Our photo's mostly a lamppost. I love that lamppost.
> Not today | No, no, that's okay. You're busy. I still met you. I MET you. | -2 | You said "not today" last time. So... is it today?

# fan | loved | fanclub
We're having a vote at the fan club. What's your favorite color? It got heated.
> Green | I KNEW it! Dennis owes me twenty dollars! | 6 | Dennis paid up. He says you changed your mind. You didn't, did you?
> Gold | Gold! Classy! Dennis said beige! BEIGE! | 6 | We've painted the clubroom gold. It's a garage. It glows.
> I do not have one | He's above color. Oh, that's so good. I'm writing that down. | 5 | "Above color." It's on our banner now. In four colors.

# fan | neutral | doubt
I defend you, you know. Every day. Tell me I'm not being stupid.
> You are not stupid | Okay. Good. That'll keep me going a month. | 10 | I've still got your back. You said I'm not stupid. I've got that in writing. Mine.
> You should not have to | I know. But who else is going to do it? | 5 | You said I shouldn't have to defend you. I do it a bit quieter now.
> I never asked you to | No. You didn't. ...No. | -10 | I took the badge off my bag. You never asked for it, after all.

# fan | feared | poster
I had every poster. I took them down one at a time. Do you know how long that takes?
> Keep one | ...The one with the sunrise. Okay. I'll keep that one. | 9 | The sunrise one's still up. In the hall. Facing the wall some days. But up.
> I am sorry | Me too. I really, really liked liking you. | 10 | You said sorry. I've been trying to work out what I do with that. I kept it.
> They were only paper | So was I, I suppose. | -12 | Only paper. I burned the last one. It took a while to catch.

# grump | loved | knee
You. Laser eyes. What do they say about my knee?
> It will rain tomorrow | HA! That's what I said! That's what I TOLD them! | 9 | It rained. You and my knee. I'd vote for the pair of you.
> Have it seen to | I had it seen to. In 1987. | 5 | I went about the knee, like you said. The doctor's younger than the knee.
> It is only old | We've got that in common, me and it. Cheek. | 2 | "Only old," you said. It's still carrying me, isn't it?

# grump | neutral | manners
Well? Aren't you going to say good afternoon? Nobody says good afternoon.
> Good afternoon | There. Was that so hard? That's the best thing you've done all week. | 10 | Good afternoon. See, now it's your turn. That's how it works.
> I am busy | You're standing on a sidewalk doing nothing. I'm busy. I've got a stamp to buy. | -4 | Still busy, are you? I bought the stamp.
> What do you want? | Manners. That's what I want. I've wanted it since 1974. | -2 | I still want manners. I thought I'd check if you'd got any in.

# grump | feared | brave
I'm too old to run. So I'll ask you to your face. Aren't you ashamed?
> Yes. Sometimes. | Hm. Good. That means there's somebody in there. | 14 | You said you're ashamed sometimes. I've known better-liked men who couldn't say that.
> You have nerve | I've got a pacemaker and nerve. That's about it. | 4 | Still got the nerve. The pacemaker's new.
> Careful | I've been careful for seventy years. Look where it got me. Talking to you. | -7 | "Careful," you said. I've written my will. You're not in it.

# nurse | loved | tired
Two minutes. I'm sitting on this wall for two minutes. You can stand guard.
> Take ten. I will watch the street. | If you make me cry in my break I'll never forgive you. | 12 | Those ten minutes were the best shift I've had this year.
> Long night? | There were two of them, and they were both Tuesday. | 6 | You asked if it was a long night. It still is. Same one, I think.
> The city needs you | The city needs more nurses. Tell THEM that. | 3 | "The city needs me." I put that on my locker. Someone's added "to work Sunday."

# nurse | neutral | gentle
A bit of advice. When you pick them up, think of eggs. Not sandbags. Eggs.
> Eggs. I will remember that. | You'd be the first. Thank you. | 9 | The last one you brought us was fine. Not a bruise. Eggs, eh?
> I saved their lives | And I fixed their ribs. We're a team. I just don't get a cape. | 2 | We're still a team. I've still got no cape.
> They are lucky I came | They are. And they're in traction. Both can be true. | -5 | The man in traction says hi. He says it slowly.

# nurse | feared | beds
I've got nineteen people upstairs because of you. I'm not going to scream. I'm too tired. I just want you to know the number.
> I will come and see them | Then come. Not with cameras. Just come. | 10 | You said you'd come. Some of them asked if it's true. Is it true?
> I will pay for their care | Money helps. It does. It doesn't help them sleep. | 7 | The money's good. The little machine on three's good. They still don't sleep.
> It could not be helped | It can ALWAYS be helped. That's my whole job. | -10 | Twenty-two now. I thought you'd want the new number.

# teen | loved | advice
Okay, real question. You ever fail at something? Like, properly?
> Often | Huh. Nobody ever says that. They say "just believe." | 9 | You said you fail often. I retook the exam. I failed it. But, like, calmly.
> Once. It still hurts. | ...Yeah. I've got one of those. | 10 | I think about what you said. That it still hurts. It makes mine feel more normal.
> No | Cool. Great. Super helpful. | -4 | "No." I've told everybody that story. You come out of it terribly.

# teen | neutral | cringe
Be honest. Who picks the outfits?
> I do | Okay. Brave. Honestly? Brave. | 3 | Still doing your own outfits, I see. Respect.
> What would you change? | Pockets. Everyone needs pockets, man. | 8 | No pockets yet? We talked about this.
> Watch it | Ooh, he bites. That's going in the chat. | -2 | You told me to "watch it." It's a sound now. People dance to it.

# teen | feared | live
I'm nineteen and I'm scared of the sky. Do you get how messed up that is?
> You should not have to be | Then DO something about it. It's you. You're the sky. | 9 | I looked up yesterday. For like a second. It was okay.
> I do | ...Oh. I didn't think you'd say that. | 11 | You said you get it. I don't know if that's better or worse. I think it's better.
> Look down, then | Yeah. That's what we do. We all do that. | -9 | I'm really good at looking down now. I found four dollars.

# tourist | loved | tips
What should we see while we're here? You must know ALL the best places!
> The Common, at sunset | Doug, write that down! Write "sunset!" He's written "sunscreen." | 7 | We went to the park at sunset! You were right! Doug cried! He says it was pollen!
> The view from the bridge | Is that safe? With the wind? I mean, you'd catch us. | 6 | We did the bridge! My hat's in the bay! Worth it!
> You are looking at it | OH, he's FUNNY! Doug, he's FUNNY! | 5 | "You are looking at it!" We say that to each other now. In the elevator. Everywhere.

# tourist | neutral | safe
Is this neighborhood okay? The map just says "vibrant."
> It is while I am here | Could you stay till about six? | 6 | Nothing happened! We were almost disappointed!
> Keep your bag closed | I KNEW it. Doug, zip me. | 4 | Bag's zipped! It's been zipped since we met! I can't get it open!
> No idea. I fly over it. | That's not in the guidebook at all. | -2 | We still don't know if this neighborhood's okay. Do you?

# tourist | feared | leave
We're just visiting. We don't have opinions. We're from OUT of town.
> Welcome to the city | Thank you! It's lovely! It's very... upright! | 7 | You welcomed us! We've told the whole coach! They changed seats!
> Enjoy your stay | Is that a threat? Doug says it's not a threat. | 3 | We ARE enjoying our stay. Please tell whoever you report to.
> Go home | Already packed! We never UNpacked! | -6 | The flight's delayed! It's not our fault! We're TRYING!

# plot | loved | truth
Fine. You want to talk. Then tell me one true thing. ONE.
> The moon is real | That's exactly what the moon would say. | 4 | I went back to my moon file after we talked. I've got doubts about my doubts.
> I like your hat | ...I'm not wearing a hat. ...AM I? | 6 | I bought a hat. So now it's true. How did you KNOW?
> There are eleven manholes | I KNEW IT! I KNEW IT! Eleven! | 12 | ELEVEN! I told my sister! She's stopped answering the door, but I told her!

# plot | neutral | watch
Who sent you? Blink once for the government, twice for the dairy people.
> Nobody sends me | Then nobody's in charge of you. I'm not sure that's BETTER. | 1 | I asked who's in charge of you. Nobody, you said. I've had trouble sleeping.
> The dairy people | ...I've got to go. I've got to go right now. I've got cheese in the house. | 9 | I threw out the cheese. All of it. Thank you for the warning.
> You need rest | They ALWAYS say that. | -3 | I got some rest. That's when they changed the lampposts.

# jogger | loved | pace
Walk with me! I can't stop, my watch'll get upset!
> You are doing well | Don't be kind! If you're kind I'll slow down! | 7 | You said I was doing well! I've signed up for the marathon! This is YOUR fault!
> Left foot is landing hard | Is it? It IS! You can hear that? That's amazing! And creepy! | 9 | New shoes! You were right about the left foot! You should do this for a living!
> Do you ever just sit? | I tried it once. My thoughts caught up with me. | 5 | I sat down for a whole minute, like you said. I had a thought. I ran home.

# jogger | neutral | cape
Honest tip, runner to... whatever you are. That cape's costing you time.
> It is for show | At least you admit it. I've got a headband that does nothing. | 5 | Still wearing the cape, I see. I'm still wearing the headband.
> I broke the sound barrier in it | Yeah, but imagine if you'd tucked it in. | 4 | I looked up the sound barrier. Okay. Fine. Keep the cape.

# shop | loved | trade
Since you're here. What would make people come into a shop like mine?
> A better sign | Yes! Bigger? ...Bigger. | 6 | New sign's up! Bigger, like you said! It's blocking the door!
> Free coffee | Free. FREE, he says. The man doesn't pay rent. ...It might work. | 7 | I did the free coffee. It's packed. Nobody's buying anything. But it's PACKED.
> Say I shop here | You'd let me? Oh, my mother's going to faint. | 11 | "Vanguard shops here." I sold out by Friday! I sold the SHELF!

# shop | neutral | window
That's four windows this year. FOUR. I'm not blaming you. I'm looking at you and I'm saying "four."
> I will pay for them | You will? You'd better. ...Thank you. Sit down. Do you want an olive? | 14 | The new window's in. Every morning I clean it and I think, all right, he's all right.
> I had no choice | You had a whole SKY. | -4 | Five windows now. I thought you'd like to keep count.
> Were they my windows? | Two were. One was a pigeon. One was me. Fine. FINE. | 2 | I checked. It was only two that were yours. I've apologized to the pigeon.

# date | loved | rescue
Listen. Behind me. Gray jacket. He's told me about his boat for an hour. He doesn't have a boat.
> There is an emergency. Come with me. | YES. An emergency. A terrible one. Bye, Rodney! | 12 | You saved me from Rodney! He's bought a boat! I'm so annoyed!
> Give him a chance | You haven't heard about the boat. | 3 | I gave him a chance, like you said. We've been out four times. It's a CANOE.
> Be honest with him | With words? To his face? ...You ARE brave. | 7 | I was honest with him. He was honest too. He hates boats! We're great friends now.

# date | neutral | third
Third date. I'm nervous. Say something that'll make me less nervous.
> They are more nervous than you | How do you know? Can you hear it? You CAN hear it! | 9 | You were right! He was so nervous he put his elbow in the soup! We're getting a dog!
> Just listen to them | Listen. I can do listen. What if they ask me something? | 8 | I listened, like you told me. I now know everything about cheese. And I'm in love.
> Bring flowers | From where? It's ten at— you're pointing at a flower bed. That's a crime. | 3 | I brought flowers. She's allergic. We laughed about it all night in the clinic.

# suit | loved | deal
Thirty seconds. I'm good at thirty seconds. Have you ever thought about scaling?
> Buildings? Daily. | HA! That's... write that down. Somebody write that down. | 7 | I used your scaling joke in a meeting. I got promoted. I feel a bit sick about it.
> There is only one of me | Scarcity. God, that's elegant. | 5 | "There is only one of me." It's on our wall now. Under the clock. The clock's broken.
> Go home early today | ...Can I do that? Is that... can people DO that? | 11 | I went home early, like you said. I've got a daughter! She's seven! She's hilarious!

# suit | neutral | liab
Off the record. Do you carry any kind of insurance?
> No | Oh my God. No, no, don't tell me that. I can't know that. | 2 | I still haven't told anyone what you said about the insurance. I've developed a rash.
> Send me the bill | Which one? There's a folder. The folder has a SHELF. | 6 | We sent the bill. Somebody paid it. My boss had to lie down.
> I am the insurance | That's a very good line and a very bad policy. | 0 | "I am the insurance." Legal's had it framed. As a warning.

# suit | feared | offer
What do you want? Money? A board seat? I can get you a board seat.
> I want nothing from you | That's worse. That's so much worse. | 2 | You said you wanted nothing. I've been waiting for the catch ever since.
> Be good to your people | ...That's it? That's all? I could've been doing that for free. | 13 | I gave them all Fridays off. They cried. I cried. The numbers went UP. I don't understand anything any more.
> The board seat | It's a joke. It was a j— it's yours. It's yours. | -6 | Your seat's still empty. We all look at it. We vote faster now.

# parent | loved | bed
Quick. My son's on the phone, he won't go to bed. Say something. Anything.
> Good night. Be brave. | He's hung up. He's IN BED. Do you do Saturdays? | 13 | He says "good night, be brave" to his bear now. Every night. I thought you'd want to know.
> Listen to your parents | He says you sound like the bus driver. But he's going. | 8 | "Listen to your parents." I play it off my phone. It's worn out.
> Sleep is how I got strong | THAT did it. He's asleep. He's pretending, but he's pretending HARD. | 11 | He slept eleven hours to get strong like you. Then he tried to lift the fridge.

# parent | neutral | school
They want the kids to write about a hero. She picked you. What do I tell her?
> Tell her to pick you | Oh. ...Oh, you're good. That's not fair. | 13 | She wrote it about me. The hero thing. I've got it in my wallet. That was you.
> Tell her I make mistakes | She'll like that. She made one with the dishwasher. | 9 | She wrote, "He makes mistakes, but he says sorry." She got an A.
> Tell her I am the best | Modest, too. | -1 | She got a B. The teacher wrote "says who?"

# parent | feared | promise
I'll say anything you want. Just promise me one thing. Not near the school.
> I promise | Thank you. I don't know if it's worth anything. But thank you. | 14 | You kept your promise about the school. I noticed. I count the days.
> Nobody there will be hurt | You said that like it's a rule. Make it a rule. | 8 | You said nobody at the school gets hurt. I repeat it at the gate every morning.
> I do not make deals | It's not a deal. It's children. | -14 | We've moved her to another school. I'm not telling you where.

# worker | loved | lift
You. Muscles. How do you lift with your back like that and not pay for it?
> With the knees | THAT'S WHAT I KEEP TELLING THEM! | 8 | I told the lads. "Vanguard says knees." They got it tattooed. One of them did. Darren.
> I do not get tired | My wife says that about me. She means it as a complaint. | 5 | Still not tired? I'm tired for both of us.
> You do the hard part | ...Well. Now I'm going to have something in my eye. | 11 | "You do the hard part." I told my dad that. He built half these docks. He had to sit down.

# worker | neutral | mess
You drop it, we pick it up. That's how it goes. You ever think of picking it up?
> Show me where | You serious? You're serious. LADS! He's SERIOUS! | 14 | You offered to help clear up. I've been telling people. Offer still on? There's always a heap.
> Send the bill to City Hall | That's my sister you'd be sending it to. She works there. She'll cry. | 1 | My sister got the bill. She did cry.
> That is your job | It IS. And I'd love it to be a shorter one. | -5 | Still doing my job. It's a big week for my job.

# cop | loved | badge
Between us? I joined because of you. Don't tell the sergeant.
> I am proud of you | Don't. I'm on duty. I've got to look tough. | 12 | You said you were proud of me. I made detective! Well. I made the list. I'm ON the list!
> It is harder without powers | You know what? It really is. Thanks for saying it. | 11 | "It's harder without powers." I say that to myself on the stairs.
> Stay safe out there | You too. Whatever that means for you. | 6 | I'm staying safe. You told me to. I wear the vest, even in the bath. Not in the bath.

# cop | neutral | line
Where's the line for you? Because I've got one. It's in a handbook.
> I never kill | Then we'll get on fine. I'll hold you to that. | 8 | "I never kill." I wrote that in my notebook, with the date.
> I do what it takes | That's what worries me. That's exactly what it says on page one of what worries me. | -5 | I've still got your name in my notebook. In pencil. I'd like to rub it out.
> The same as yours | Then read the handbook. It's boring. That's what makes it good. | 5 | Did you read the handbook? Nobody reads the handbook. I'll test you.

# cop | feared | order
I'm supposed to arrest you. We both know how that goes. So let's just stand here.
> I will not fight you | My wife's going to want to thank you for that sentence. | 12 | You said you wouldn't fight me. I'm still here. So you're one for one.
> Tell them I was gone | I never saw you. I'm good at that now. We all are. | 1 | I never saw you last time. I'm not seeing you now either.
> Try it | No, sir. I've got a daughter. | -12 | I asked for a desk job after we met. There's a waiting list. It's all because of you.

# medic | any | hands
Got clean hands? Then hold this. No, like that. There. You've just saved a man's afternoon.
> What else can I do? | Come by more often. That's what else. | 10 | You asked what else you can do. I've got a list now. It starts with "hold this."
> You are good at this | I've been doing it since before you could fly. ...Could you always fly? | 7 | You said I was good at this. I wrote it on my glove. Then I had to change my glove.

# reporter | loved | quote
Give me one line. One line, and I'll make it the front page.
> "I only did what anyone would do." | Humble. They'll love it. I hate it. They'll love it. | 7 | Your quote sold eleven thousand extra. Got another?
> "Call your mother." | ...That's the best quote I've had in ten years. | 13 | The phone lines went DOWN. Everybody called their mother. Mine called ME.
> No comment | "Hero stays silent." Fine. I'll make it mysterious. | 1 | I made "no comment" into nine hundred words. I'm an artist.

# reporter | neutral/feared | hard
I'm going to ask the hard one. Do you regret any of it?
> Yes | One word. That's going to be the whole page, you know. Just that. | 13 | I printed it. "Yes." Nothing else on the page. People cut it out and kept it.
> Every day | Then say it somewhere they can hear it. Not just me. | 12 | "Every day," you told me. I sat on it for a week. Then I printed it.
> No | Thank you. That's... that's very clear. | -13 | I didn't print your "no." I couldn't work out how to make it sound human.

# any | loved | name
Can I ask you a silly one? Do you ever get used to people shouting your name?
> It is not a silly question | Oh. Good. I was up all night choosing it. | 7 | You told me my question wasn't silly. I've got another. It's worse. I'll save it.
> I like it | Ha! At least you're honest. I'd like it too. | 4 | You said you like it when people shout. So: VANGUARD! There. That's from me.
> I miss being nobody | Come round to mine. We'll ignore you completely. | 9 | We talked about being nobody. I waved at you yesterday, and then I felt bad about it.

# any | loved | food
Settle something for us. Is a hot dog a sandwich?
> Yes | See? SEE? Vanguard says YES! | 5 | You said a hot dog's a sandwich. It's split the office. HR are involved.
> No | I've got to make a very smug phone call. | 5 | "Not a sandwich." I had it printed on a mug. My brother won't drink from it.
> It is a hot dog | ...Wow. He really is wise. | 8 | "It is a hot dog." We've stopped fighting. There's nothing left to say.

# any | loved | scared
What are YOU scared of? You must be scared of something.
> Being late | Yeah. ...Yeah. I didn't think of that. That's a big one, for you. | 11 | You said you're scared of being late. I set my alarm ten minutes earlier. It's not much. It's for you.
> Nothing | That's what my dad used to say. Right before the ladder. | 2 | Still scared of nothing? Stay off ladders.
> Karaoke | HA! Oh, I'm telling EVERYBODY. | 8 | We had karaoke last week. We left a microphone out for you. Just in case.

# any | loved | gran
My gran wants to know if you're eating properly. She'll ask me. I need an answer.
> Tell her yes | She won't believe you. But she'll like it that you lied politely. | 6 | I told Gran you eat properly. She said, "He would say that." There's a pie coming.
> I do not need to eat | I can't tell her that. It'd kill her. I'm saying soup. | 4 | I told Gran you live on soup. She's so happy. Please don't ever correct it.
> What is she cooking? | Oh no. Oh, now you've done it. She'll cook for a WEEK. | 10 | She cooked for a week. We've got nine pies. You asked. You asked what she was cooking.

# any | loved | job
I'm thinking of quitting my job. Tell me it's stupid.
> It is not stupid | Don't say that! I was relying on you! | 9 | I quit! I did it! I'm terrified! I make candles now! Do you want a candle?
> Sleep on it | That's what my mattress says. | 6 | I slept on it, like you said. Eleven nights. I'm staying. But I asked for a chair with wheels.
> What would you do instead? | ...Nobody ever asks the second question. I'll have to think. | 10 | You asked what I'd do instead. Boats. It's boats. I've known since I was six.

# any | neutral | help
You always turn up when it's big. What about when it's small?
> Tell me something small | My bin's been missing since Tuesday. ...I didn't think you'd really ask. | 11 | My bin came back! I don't know if that was you. I've been telling people that was you.
> I cannot be everywhere | No. Nobody can. It's just, you're the only one who looks like he could. | 3 | "I can't be everywhere," you said. I look in on my neighbor now. So that's one place covered.
> Small things are not my job | Then whose are they? | -6 | Small things aren't your job, you said. They're mostly mine, it turns out.

# any | neutral | mirror
What do you see when you look at us from up there? Be honest. Ants?
> People | Good. That was the right answer. There was only one. | 9 | You said you see people. I looked up today and thought, well, so do I.
> Lights, mostly | Huh. That's sort of lovely. | 6 | You said we look like lights. I leave the kitchen one on now.
> Ants | Well. The ants pay for the streets you land on. | -10 | Ants, you said. I've been carrying things ten times my weight all week. Out of spite.

# any | neutral | sides
My sister loves you, and I can't stand you. We're having dinner. What do I say to her?
> Say you were wrong | Never. I'd rather say YOU were wrong. | 3 | I told my sister what you said. She laughed so hard she forgave me for Christmas.
> Talk about something else | We tried. We got to the weather. And then YOU changed the weather. | 6 | We talked about something else, like you said. It was the best dinner in years. It was about cheese.
> Tell her I said hello | ...She's going to scream. All right. That's actually quite nice. | 10 | I passed on your hello. She's stopped speaking to me, because it was me you met.

# any | neutral | noise
Can I put in a request? The boom. When you go fast. Could it be a smaller boom?
> I will go higher | Would you? My dog'll write you a letter. | 9 | The booms are further up now. I noticed. The dog noticed. The dog's got his spark back.
> It cannot be helped | Can't, or won't? My kettle asks. It's cracked. | -3 | New kettle. I thought you should know what the boom costs. Twenty-six dollars.
> You get used to it | You get used to a lot of things. It doesn't make them good. | -5 | You said I'd get used to it. I have. That's what worries me.

# any | feared | count
They say if you speak to someone, something happens to them. Is that true?
> Nothing will happen to you | Then I'll tell people. I'll say, "He talked to me, and I'm fine." | 12 | I'm fine! I've been telling people! "He talked to me, and look, I'm fine!" It helps. It helps them.
> Who says that? | Nobody. Nobody says it. I don't know anybody. | -5 | Nobody said anything. I've been saying nobody said anything. For days.
> Sometimes | ...I'm going to go and sit down. On the ground. Here. | -10 | I've been waiting for it to happen. The something. I've not been sleeping.

# any | feared | before
I had your picture on my fridge. Can I ask you what you did with him? The man in the picture?
> I am still him | Then act like him. Please. I've still got the magnet. | 13 | You said you're still him. I've put the picture back. Low down. Behind the calendar. But it's back.
> He was tired | We're all tired. We don't all do THIS. | 3 | You said the man in the picture was tired. I looked at it again. You're right. I never noticed.
> There was no such man | ...No. I suppose I made him up. We all did. | -12 | There's a square on my fridge where it's cleaner. That's all that's left of him.

# any | feared | list
My daughter's got a list of streets you don't fly over. She walks to work that way. It takes her two hours. I just wanted to say that to you.
> Tell her to walk where she likes | I'll tell her. I don't think she'll do it. But I'll tell her. | 10 | She took the short way yesterday. She ran it. But she took it.
> Which streets? | No. No, I shouldn't have said. I shouldn't have said that. | -9 | She's stopped using the list. You asked which streets, so now there's no list.
> I am sorry | It's a strange thing, hearing that. I waited so long for it, and now it's just a word. | 7 | I told her you said sorry. She went quiet. Then she said, "Did he mean it?" Did you?

# cop | loved/neutral | coffee
There's a spare coffee in the car. It's terrible. You want it?
> Yes please | He said please. You hear that, Rodriguez? HE said please. | 9 | I got you another terrible coffee. It's from this morning. So it's got worse.
> Give it to your partner | He's had six. He can hear colors. | 6 | You said to give my partner the coffee. He's fixed the siren. It sings now. Thanks for that.
> What is it like out here? | Boring, boring, boring, terrifying, boring. You'd hate it. | 9 | You asked what it's like out here. I told my wife you asked. She said, "Somebody should."
`;
