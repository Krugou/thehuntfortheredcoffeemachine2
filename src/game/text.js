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

export const TAUNTS = {
	spot: ['You again? We are closed.', 'I brew for nobody!', 'Run, legs, run!', 'Your cup is too small for me.', 'I was a vending machine once. Never again.'],
	hit: ['Ow! My water tank!', 'That was my good side!', 'Descale this!', 'Stop wasting good coffee!', 'I have a warranty, you know!'],
	idle: ['I can hear your mug rattling.', 'You smell of instant.', 'Tick tock. Milk is going sour.', 'Have you tried tea?'],
	down: ['Fine! Next floor. Bring sugar.', 'You will never clean my filter!', 'To the lift! Wait, I have the lift.', 'Up we go. The roof has better light.'],
	mimic: ['That was vermilion, not red.', 'Surprise! I am a printer.', 'Wrong machine. Exact change only.', 'I only do soup.'],
	boss: ['Welcome to floor infinity.', 'I am the crema of the crop!', 'You wanted coffee? DROWN IN IT.', 'I have seen the bottom of every cup!'],
	bossHurt: ['My pressure is dropping!', 'Nine bars? I will show you ninety!', 'No. Not the portafilter.'],
};

export const LIFT = [
	'Please hold the handrail. The handrail is decaf.',
	'Floors 3 and 4 are on a coffee break.',
	'This lift is certified for eight people or one determined one.',
	'Going up. The machine took the stairs.',
	'Next stop: a floor that is not on the floor plan.',
];
