// The people on the street: how they look, where they are through the day, and what they say.
// day: [from this hour, where, what they do, facing]. seat: exactly where to end up: [x, y, z, facing].
// 'in' means they are at home, out of sight.
const N = Math.PI;
const E = Math.PI / 2;
const W = -Math.PI / 2;

export const NEIGHBORS = [
  {
    id: 'nena', name: 'Aling Nena', job: 'Runs the sari-sari store', adult: true, shy: true, keeps: true,
    look: { skin: 3, hair: 0, style: 'curly', outfit: 'dress', top: 4, bottom: 1, extra: 'none', apron: true },
    day: [[7, 'till', 'idle', 0], [12, 'nenaDoor', 'sweep', 0.4], [12.8, 'till', 'idle', 0], [19.3, 'nenaDoor', 'in']],
    likes: 'flower',
    lines: ['My store has everything. Almost everything.', 'Muning slept on the rice sack again. That cat!', 'I have paint for your bicycle. Six colors! It dries by lunch.', 'Fresh pandesal every morning. Smell that!', 'When I was six I counted all the change here. Every peso.'],
    close: ['You are like my own grandchild, you know.', 'I kept the biggest ice candy for you.'],
  },
  {
    id: 'ben', name: 'Lolo Ben', job: 'Knows every story', adult: true,
    look: { skin: 2, tint: '#dcdce2', hair: 0, style: 'short', outfit: 'shorts', top: 6, bottom: 7, extra: 'none' },
    day: [[7, 'wB', 'stretch', 0], [8, 'bench', 'sit', 0, [-33.9, 0.42, 10.86, 0]], [18.6, 'benDoor', 'in']],
    likes: 'bread',
    lines: ['Sit, sit. The ducks are putting on a show.', 'The big carp in this pond is older than your Nanay.', 'My knees say it will rain this week.', 'Quiet feet catch more fish.', 'I have lived on this street for seventy years.'],
    close: ['My favorite visitor! I was hoping you would come.', 'You listen well. That is rare, even in grown-ups.'],
    stories: [
      'Long ago the turtle and the monkey found a banana tree. The monkey took the leafy top. The turtle took the ugly roots. Guess whose half grew bananas?',
      'A firefly carried a lamp every night. "Are you scared of the dark?" asked the ape. "No," said the firefly. "I just like to see my friends."',
      'Once, the pineapple was a girl named Pina who could never find anything. So she grew a hundred eyes!',
      'When I was small, this road was all rice fields. I raced a carabao home every day. The carabao always won.',
      'The moon once had seven sisters. A hungry sea dragon ate six! So the people banged pots and pans, and saved the last one.',
    ],
  },
  {
    id: 'bea', name: 'Bea', job: 'Six and a half. Very fast', kid: true,
    look: { skin: 1, hair: 1, style: 'pigtails', outfit: 'dress', top: 5, bottom: 1, extra: 'none' },
    day: [[7, 'beaDoor', 'in'], [8, 'pgHop', 'hop', E], [10.5, 'pgSlide', 'wave', 0], [12, 'beaDoor', 'in'], [13.2, 'pgMid', 'dance', 0], [15.5, 'pgHop', 'hop', E], [18.3, 'beaDoor', 'in']],
    likes: 'flower', play: 'tag',
    lines: ['I can hop on one foot for a HUNDRED years.', 'Tonton says he is faster. He is not.', 'My tooth is loose. Look! Loooook!', 'I named all the ducks. They are all named Kevin.', 'Do you want to see my scab?'],
    close: ['You are my best best best friend.', 'I saved you the good spot on the slide.'],
  },
  {
    id: 'tonton', name: 'Tonton', job: 'Seven. Hides like a ninja', kid: true,
    look: { skin: 3, hair: 0, style: 'spiky', outfit: 'shorts', top: 2, bottom: 0, extra: 'cap' },
    day: [[7, 'beaDoor', 'in'], [8.4, 'pgSlide', 'dance', 0.5], [11, 'pgE', 'floor', W], [12.2, 'beaDoor', 'in'], [13.5, 'pgE', 'floor', 0], [16, 'pgSlide', 'wave', 0], [18.4, 'beaDoor', 'in']],
    likes: 'egg', play: 'seek',
    lines: ['You will NEVER find me. Never ever.', 'I saw a fish THIS big. Bigger. No, bigger.', 'Somebody buried treasure around here. Pandesal can smell it.', 'I am allowed to stay up until eight. EIGHT.', 'Bea is my cousin. I did not choose that.'],
    close: ['You can be in my secret club. It is just us.', 'Okay, YOU are allowed to be faster than me.'],
  },
  {
    id: 'joy', name: 'Ate Joy', job: 'Star of the basketball team', adult: true,
    look: { skin: 4, hair: 0, style: 'pony', outfit: 'shorts', top: 0, bottom: 7, extra: 'none' },
    day: [[7, 'eB', 'stretch', 0], [8.5, 'joyDoor', 'in'], [10, 'court', 'ready', 2.6], [12.5, 'joyDoor', 'in'], [14.5, 'court', 'ready', 2.6], [18.5, 'joyDoor', 'in']],
    likes: 'bread',
    lines: ['Bend your knees, eyes on the ring. That is the whole secret.', 'I missed a thousand shots before I made the team.', 'Try letting go right when the marker is in the middle.', 'We have a big game on Sunday. Cheer for me?', 'Water first, then hoops. Always.'],
    close: ['One day you will be on my team.', 'I told my coach about you!'],
  },
  {
    id: 'dodong', name: 'Mang Dodong', job: 'Drives the red jeepney', adult: true,
    look: { skin: 3, hair: 0, style: 'short', outfit: 'overalls', top: 1, bottom: 3, extra: 'cap' },
    day: [[7, 'dodWork', 'reach', N, [38.2, 0, 15.3, N]], [11.8, 'dodDoor', 'in'], [13, 'dodWork', 'reach', N, [38.2, 0, 15.3, N]], [16.5, 'dodFront', 'idle', 0], [18.8, 'dodDoor', 'in']],
    likes: 'fish',
    lines: ['Her name is Reyna. She has two hundred thousand kilometers on her!', 'Beep beep! That means hello in jeepney.', 'Always look left, then right, then left again. Promise me.', 'A clean jeep goes faster. This is science.', 'I painted the stripes myself. My cousin says they are crooked.'],
    close: ['When you are big, I will teach you to drive Reyna.', 'You get free rides forever, boss.'],
  },
  {
    id: 'cora', name: 'Lola Cora', job: 'Grows flowers and spoils hens', adult: true,
    look: { skin: 1, tint: '#e8e6ea', hair: 0, style: 'bun', outfit: 'dress', top: 2, bottom: 6, extra: 'hat', apron: true },
    day: [[7, 'coraBed', 'pour', N, [50.7, 0, 13.75, N]], [11.6, 'coraDoor', 'in'], [13.4, 'coraPath', 'sweep', 0.4], [15.5, 'coraBed', 'pour', N, [50.7, 0, 13.75, N]], [18.4, 'coraDoor', 'in']],
    likes: 'fish',
    lines: ['Talk to the flowers. They are terrible gossips.', 'The hens only lay eggs when they are happy.', 'Take a flower, take one. They grow back.', 'Butterflies love this garden most of all.', 'Come back at night and look for fireflies.'],
    close: ['I planted a gumamela and named it after you.', 'You have gentle hands. The hens told me so.'],
  },
  {
    id: 'tonyo', name: 'Mang Tonyo', job: 'Taho by morning, ice cream by afternoon', adult: true, cart: true,
    look: { skin: 4, hair: 1, style: 'short', outfit: 'shorts', top: 3, bottom: 2, extra: 'hat' },
    day: [[7, 'wD', 'push'], [7.9, 'gateS', 'push'], [8.6, 'eA', 'push'], [9.5, 'eD', 'push'], [10.4, 'tonyoDoor', 'in'], [13.5, 'wB', 'push'], [14.2, 'gateS', 'push'], [14.9, 'eA', 'push'], [16.2, 'eD', 'push'], [17, 'gateS', 'push'], [17.8, 'tonyoDoor', 'in']],
    likes: 'egg',
    lines: ['Tahoooo! You have to sing it, or it does not taste right.', 'I walk ten kilometers a day. Look at these legs!', 'Purple is ube, yellow is mango, white is a surprise.', 'I ring the bell twice for good children.', 'Morning is taho, afternoon is ice cream. That is the law.'],
    close: ['Extra syrup for you. Do not tell anyone.', 'You are my number one customer.'],
  },
];
export const neighbor = (id) => NEIGHBORS.find((n) => n.id === id);

// At the fiesta everyone comes to dance outside the playground.
export const PARTY = { nena: [23.4, 0, 16.4, 1], ben: [22.4, 0, 14.9, 1.3], bea: [25, 0, 13.6, 0], tonton: [27, 0, 13.5, 0], joy: [28.6, 0, 14.4, -1], dodong: [29.4, 0, 16, -1.3], cora: [24.4, 0, 17.4, 2.6], tonyo: [28, 0, 17.4, -2.6] };

// What they may ask for. did: what has to happen, n: how many times. to: someone to bring it to.
export const FAVORS = [
  { id: 'nenaBread', who: 'nena', to: 'ben', did: 'deliver', item: 'the bag of pandesal', ask: 'Lolo Ben forgot his pandesal! Can you bring it to him? He is on the bench by the pond.', text: 'Bring the pandesal to Lolo Ben' },
  { id: 'nenaCat', who: 'nena', did: 'cat', lost: true, ask: 'Muning ran off again! Can you find that cat and give a good pet?', text: 'Find Muning the cat' },
  { id: 'nenaCora', who: 'nena', to: 'cora', did: 'deliver', item: 'the hen feed', ask: 'This is chicken feed for Lola Cora, at the far end of the street. Strong arms?', text: 'Bring the hen feed to Lola Cora' },
  { id: 'benDucks', who: 'ben', did: 'ducks', ask: 'My back hurts today. Will you feed the ducks for me?', text: 'Feed the ducks at the pond' },
  { id: 'benFish', who: 'ben', did: 'fish', ask: 'I bet you can catch a fish from that dock. Show me!', text: 'Catch a fish at the pond' },
  { id: 'benLetter', who: 'ben', to: 'cora', did: 'deliver', item: 'the letter', ask: 'Can you bring this letter to Lola Cora? Do not peek. It is a poem.', text: "Bring Lolo Ben's letter to Lola Cora" },
  { id: 'beaBug', who: 'bea', did: 'bug', ask: 'Can you catch a butterfly? I want to see one up close!', text: 'Catch a butterfly with your net', can: (g) => g.owned.net },
  { id: 'beaSlide', who: 'bea', did: 'slide', n: 3, ask: 'I dare you to go down the slide THREE times!', text: 'Go down the slide' },
  { id: 'tontonBars', who: 'tonton', did: 'monkey', ask: 'Bet you cannot cross the monkey bars.', text: 'Cross the monkey bars' },
  { id: 'tontonBall', who: 'tonton', did: 'basket', ask: 'Can you make a basket? For real? Prove it.', text: 'Make a basket' },
  { id: 'tontonDig', who: 'tonton', did: 'treasure', ask: 'There is TREASURE buried on this street. Look at the map in your book. Bring your dog!', text: 'Dig up the treasure', can: (g) => !g.treasure.found },
  { id: 'tontonRamp', who: 'tonton', did: 'ramp', ask: 'I bet you are too scared to jump the ramps behind the playground.', text: 'Jump a ramp on your bicycle' },
  { id: 'beaTree', who: 'bea', did: 'treehouse', ask: 'I left my marble in the treehouse, behind the store. Is it still there?', text: 'Look in the treehouse' },
  { id: 'coraCow', who: 'cora', did: 'carabao', ask: 'Kalabaw is bored in the meadow behind my house. Take him for a walk?', text: 'Ride Kalabaw in the meadow' },
  { id: 'joyHoops', who: 'joy', did: 'basket', n: 3, ask: 'Training time! Three baskets, any way you like.', text: 'Make baskets at the court' },
  { id: 'joyWater', who: 'joy', to: 'dodong', did: 'deliver', item: 'the wrench', ask: 'I fixed my bike with this. Can you give it back to Mang Dodong?', text: 'Bring the wrench to Mang Dodong' },
  { id: 'dodWash', who: 'dodong', did: 'wash', ask: 'Reyna is dusty. Help me wash her?', text: 'Wash the jeepney', can: (g) => !g.washed },
  { id: 'dodLunch', who: 'dodong', to: 'nena', did: 'deliver', item: 'the empty bottles', ask: 'These bottles go back to Aling Nena. Careful, they clink.', text: 'Return the bottles to Aling Nena' },
  { id: 'coraWater', who: 'cora', did: 'coraWater', ask: 'The flowers are thirsty and my watering can is heavy. Will you help?', text: "Water Lola Cora's flowers", can: (g) => !g.coraWatered },
  { id: 'coraEgg', who: 'cora', did: 'egg', ask: 'Will you look in the nest for eggs? Ask the hens nicely.', text: 'Look for eggs in the nest', can: (g) => g.eggs > 0 },
  { id: 'coraBen', who: 'cora', to: 'ben', did: 'deliver', item: 'the soup', ask: 'This soup is for Lolo Ben. No running!', text: 'Bring the soup to Lolo Ben' },
];
