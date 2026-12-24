export const MUTATORS = {
	blackout: {name: 'Blackout', tip: 'Somebody unplugged the building. Follow your nose, and your flashlight.'},
	disco: {name: 'Disco Roast', tip: 'Shoot on the beat for double damage. The chairs can hear it too.'},
	moon: {name: 'Moon Blend', tip: 'Gravity is on a break and so is the ceiling. Jump over the walls.'},
	mimics: {name: 'Mimic Madness', tip: 'Most of these machines are liars. A fake is orange-ish up close.'},
	flood: {name: 'The Floor Is Decaf', tip: 'When the siren sounds, get on a desk. Decaf puts you to sleep.'},
};

export const BLENDS = {
	ristretto: {name: 'Triple Ristretto', tip: 'Three shots at a time', color: 0xffb347, time: 12},
	irish: {name: 'Irish Coffee', tip: 'Triple damage. Walk straight if you can', color: 0x6fdc8c, time: 14},
	nitro: {name: 'Nitro Cold Brew', tip: 'Faster feet and higher jumps', color: 0x7fd4ff, time: 14},
	short: {name: 'Short Macchiato', tip: 'You are now short. Chairs cannot see you', color: 0xff8fd0, time: 14},
};

/** Upgrades: the machine drops three on every floor, and you can take one. They last the whole hunt. */
export const RECIPES = {
	bounce: {name: 'Long pour', tip: 'Shots bounce off walls twice', color: 0x7fd4ff},
	dark: {name: 'Dark roast', tip: 'Shots do 50% more damage', color: 0xff7a4d},
	mug: {name: 'Thick mug', tip: 'Hits cost you 40% less', color: 0xf6e7cf},
	drip: {name: 'Slow drip', tip: 'Caffeine lasts almost twice as long', color: 0x6fdc8c},
	soles: {name: 'Crema soles', tip: 'Jump again in the air', color: 0xff8fd0},
	slam: {name: 'Hard landing', tip: 'Dives are free, and hurt what you land by', color: 0xffd34d},
	hound: {name: 'Bloodhound', tip: 'See the machine for 30 seconds on every floor', color: 0xff5a5a},
	magnet: {name: 'Milk magnet', tip: 'Cups and beans fly to you', color: 0xc79bff},
};

/** Goals that carry over from hunt to hunt, shown on the title screen. */
export const MEDALS = {
	closed: ['Case closed', 'Finish a hunt'],
	fast: ['Quick brew', 'Finish in under 4 minutes'],
	awake: ['Wide awake', 'Finish without falling asleep'],
	black: ['Black, no sugar', 'Finish without taking a recipe'],
	clues: ['Every last drop', 'Find all 12 clues in one hunt'],
	orders: ['Room service', 'Deliver all 4 coffees in one hunt'],
	chairs: ['Standing room only', 'Retire 30 chairs in one hunt'],
	printers: ['Out of paper', 'Scrap 6 printers in one hunt'],
	streak: ['Triple shot', 'Get three kills in a row'],
	climber: ['Good for the heart', 'Take the stairs on every floor'],
	roof: ['Fresh air', 'Step out onto the roof'],
	ghost: ['Second cup', 'Beat your own ghost'],
};

/** What the machine says out loud. It has seen this film before, and it thinks it is the lead. */
export const TAUNTS = {
	spot: ['You again, detective. You look like yesterday\'s grounds.', 'You found me. That was your first mistake tonight.', 'Nice mug. Shame if somebody chipped it.', 'I knew you would come. Your kind always needs a refill.', 'Walk away, gumshoe. Drink tea. Live longer.'],
	hit: ['You shoot like you slept. Badly.', 'That was my good side. I only had the one.', 'Careful. I bleed espresso, and it stains.', 'Better cops than you have tried to descale me.', 'Is that a portafilter, or are you just tired to see me?'],
	idle: ['I can hear your cup rattling, detective.', 'Everybody in this building owes me a coin.', 'The milk went sour years ago. So did you.', 'You smell of instant and regret.'],
	down: ['You got the cup, detective. You never got the coffee.', 'Not here. Not on this carpet. Upstairs.', 'Every lift goes up, gumshoe. Not everyone comes down.', 'I leak, therefore I am. See you upstairs.'],
	mimic: ['Wrong machine, detective. I am a printer. I have a family.', 'Vermilion, not red. The night plays tricks on tired eyes.', 'They paid me to stand here. Exact change.', 'I only do soup. I never wanted this life.'],
	boss: ['The end of the line, detective. No milk. No mercy.', 'You wanted the truth? It is black, and it is ninety-six degrees.', 'I was in every meeting. I heard everything.'],
	bossHurt: ['My pressure is dropping. So is the curtain.', 'You think this ends with a warm cup? It never does.', 'I have been empty before, detective. You get used to it.'],
	chairs: 'Boys. Show the detective a seat.',
	fall: 'Long way down, detective. Mind the rim.',
	beaten: 'All right, detective. You win. How do you take it?',
};

/** The detective's own thoughts. Dry, tired, and not sure the case was ever about coffee. */
export const CASE = {
	lift: [
		['Chapter one: the last cup', 'It was past midnight when the coffee ran out. Then the red machine grew legs and walked, and it took the morning with it.'],
		['Chapter two: rising steam', 'The lift smelled of burnt milk and old promises. Floors three and four went by. Nobody there wanted to talk.'],
		['Chapter three: bitter grounds', 'Every floor had the same carpet and the same lies. I followed the stains. Stains are the only honest witnesses.'],
		['Chapter four: no refunds', 'One more floor. I had been saying that all night. My cup was half empty, and I had stopped pretending it was half full.'],
		['Last chapter: the long pour', 'The building had seven floors. The lift did not stop at seven. Some cases go higher than the paperwork.'],
	],
	scene: {
		blackout: 'Somebody had killed the lights. All I had was a torch, a portafilter, and a nose for trouble.',
		disco: 'The lights danced like nobody had died. The chairs kept the beat. I hate it when furniture has rhythm.',
		moon: 'Gravity had handed in its notice. The ceiling left with it. I had nothing holding me down but the job.',
		mimics: 'A room full of red machines, and only one of them guilty. I had been to line-ups like this. They all end in shouting.',
		flood: 'Decaf was rising from the drains, brown and pointless. A man could drown in it and never feel a thing.',
		boss: 'There it stood, nine metres of chrome and grudges, on a saucer at the end of the world. I had one cup left in me.',
	},
	down: ['It dropped its beans and ran for the lift. They always run up. Guilt rises, like steam.', 'I had it. Then I had an empty corridor and a lift with its doors open. Story of my life.', 'It limped away into the green light. I went after it. I had nowhere else to be until nine.'],
	low: ['My eyelids came down like shop shutters. I needed a cup, and I needed it five minutes ago.', 'The room went grey at the edges. Sleep was closing in, and it knew my name.'],
	wired: 'My heart was typing its own report. The world slowed down to read it.',
	nap: 'Sleep hit me from behind. When I came round, twenty seconds were missing, and nobody had seen a thing.',
	chair: 'The chair moved. Chairs do not move. I made a note of that, and then I made a hole in it.',
	mimic: 'It was the wrong shade of red. In this town, that is the difference between a coffee and a confession.',
	printer: 'The printer hummed. Then it opened fire. I have had paper cuts before, but never from across a room.',
	recipe: 'It had dropped its recipes when it ran. I kept one. A man should learn something from every fight.',
	half: 'It was leaking now. So was its story.',
	stairs: 'The stairs were quicker, if you did not mind company. It was up there somewhere, rolling beans at my shoes.',
	stairsE: 'Stairwell E. The one nobody swept, and nobody talked about. It was quieter there. Quiet is just trouble holding its breath.',
	lift4: 'Lift 4. The one with no light in the window. It smelled of beans and bad decisions, and somebody had left the sacks.',
	roof: 'I stepped out onto the roof. The rain fell on the city like it had a grudge. For once, it was not about me.',
	snow: 'I stepped out onto the roof. Snow fell on the city, slow and quiet, like it was covering something up.',
	dive: 'I went through the air sideways. Time slowed down to watch. It had seen worse landings, but not many.',
	solved: 'Twelve clues, one picture. I had signed the order myself: decaf, for the whole building. The machine was not running from the law. It was running from me.',
	breakRoom: 'The doors opened on four. Five chairs, one cup, no names. They looked at me the way chairs do. I let the doors close.',
	wc: 'Coffee goes in, the truth comes out. I washed my hands of it.',
	wreck: 'It was beans all the way through. Somebody would send me a bill. Somebody always did.',
	scene2: 'A chalk outline. A mug, face down. Wet footprints led away from it, and none led back.',
	delivered: 'One coffee, delivered. The only honest work I did all night.',
	won: 'The last drop fell. The machine went quiet. Somewhere far below, the morning shift was finding its keys.',
	verdict: 'I drank it black. It tasted like the truth: hot, bitter, and gone too soon.',
	record: 'My fastest case yet. Nobody clapped. The chairs were in no state to.',
};

/** Evidence, three pieces a floor, in the order you find them on that floor. Together they tell who did it. */
export const CLUES = [
	[
		['A cold cup', 'A cup, still full. Nobody leaves a full cup in this building. Not unless they tasted it.'],
		['A torn receipt', 'A receipt, torn in half. Forty kilos of beans, returned to the supplier. Somebody was closing a tab.'],
		['A service log', 'The service log. The machine had been cleaned, every night, for nine years. Somebody loved that thing.'],
	],
	[
		['A memo', 'A memo: "Coffee is a cost." No name under it. There never is.'],
		['A goodbye card', 'A goodbye card for a colleague. Signed by everyone. The colleague was red, and took two euro coins.'],
		['A deleted photo', 'A photo somebody forgot to delete. A sack by the lift at midnight, and a hand I almost knew.'],
	],
	[
		['A sack label', 'A label from the sack. One word survived the rain. "Decaf". My mouth went dry.'],
		['A pen', 'A cheap pen, chewed at one end. I chew my pens too. Plenty of people do.'],
		['A wet coat button', 'A coat button. I looked down at my coat. I decided to look at that later.'],
	],
	[
		['A purchase order', 'The purchase order. Decaf, for all floors, for good. The signature was a coffee stain and a hurry.'],
		['A doctor\'s note', 'A doctor\'s note: "Patient must cut down on coffee." The patient\'s name was under my thumb. I left it there.'],
		['A mirror', 'A mirror. The tired man in it had one button missing.'],
	],
];

/** Special rooms, named after the real rooms on the floor plans. Tips say what happens. */
export const ROOMS = {
	power: {name: 'Fuse box', tip: 'Power cut: machines and chairs freeze for 6 seconds', line: 'I pulled the lever. In this building, the light only ever came on for those who asked it nicely, or not at all.'},
	servers: {name: 'Server room', tip: 'Chairs and printers are offline for 15 seconds', line: 'I turned it off and on again. The chairs forgot their orders. I envied them.'},
	cameras: {name: 'Security desk', tip: 'You can see the machine for 25 seconds', line: 'The cameras never sleep. They showed me a red shape in a grey corridor, and a tired man looking at it.'},
	vr: {name: 'VR lab', tip: 'See through the walls for 12 seconds', line: 'I put the headset on. The walls turned to wire. Turns out the whole place was hollow. I always suspected it.'},
	iot: {name: 'Smart mug', tip: 'It shoots chairs for you for 25 seconds', line: 'The mug had a chip in it. Two, if you counted the rim. It wanted in on the case.'},
	pantry: {name: 'Free refill', tip: '45 mg of caffeine', line: 'The break room. One tap still worked. I drank like a man with something to forget.'},
	rest: {name: 'Rest room', tip: 'A power nap: 125 mg, for 5 seconds of your time', line: 'I closed my eyes for five seconds. It was the best relationship I ever had.'},
	vent: {name: 'Fan control', tip: 'The draught blows every chair on this floor to pieces', line: 'I threw the switch. The building took one long breath, and every chair on the floor went with it.'},
	mop: {name: 'Mop bucket', tip: 'All the fakes on this floor are cleaned up', line: 'I mopped the floor with the impostors. Somebody had to do the dirty work, and I had the bucket.'},
};

/** Office posters: headline, small print, picture, background. */
export const POSTERS = [
	['Wanted', 'One machine. Red. Armed with steam.', 'machine', 'cream'],
	['Missing', 'My mug. No questions asked.', 'cup', 'cream'],
	['Decaf kills', 'your will to live', 'cup', 'red'],
	['It sees you', 'taking two biscuits', 'eye', 'dark'],
	['Sit down', 'before they make you', 'chair', 'cream'],
	['The big drip', 'Tonight, all floors', 'city', 'dark'],
	['Farewell, my latte', 'In cinemas after midnight', 'city', 'red'],
	['Trust no one', 'who drinks instant', 'eye', 'cream'],
	['Employee of the month', 'For the ninth year running', 'machine', 'red'],
	['Double espresso', 'He took it black. It took everything.', 'cup', 'dark'],
	['Chairs have rights', 'Join the union. Bring wheels.', 'chair', 'red'],
];

export const BOARDS = [
	['Lesson 1: motive', 'Who gains if the coffee runs out?', 'Tea. It is always tea.', 'Homework: suspect a friend'],
	['Budget meeting', 'Coffee: 0 euros', 'Meetings about coffee: 40 000 euros', 'Any questions? No? Good.'],
	['Timeline', '23:58 The last cup', '23:59 The light goes out', '00:05 It stands up'],
	['Exam: noir studies', 'Describe rain in 200 words', 'Do not use the word "rain"', 'Smoking jackets are allowed'],
	['Things we know', 'It is red', 'It is tall', 'It is not a printer (see floor 7)'],
	['Group work', 'Good cop: Anna', 'Bad cop: also Anna', 'Coffee cop: nobody came back'],
];

export const NEON = [['Open all night', '#ff5a3c'], ['Coffee', '#ffb347'], ['Last drop', '#7fd4ff'], ['Hot and black', '#ff8fd0'], ['No decaf', '#6fdc8c'], ['Bar closed', '#c79bff']];
