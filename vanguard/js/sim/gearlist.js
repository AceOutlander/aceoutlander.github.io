// What he can carry, in words and numbers. The game part is sim/gear.js, the shapes are gfx/gearmodels.js.
export const GEAR = {
  bulwark: {
    label: 'Bulwark', icon: '⛨', price: [250000, 750000, 2000000], about: 'A tall shield of dark bronze, folded like a ship\'s bow, with the sunrise on its face.',
    tip: ['throw', 'cover'], use: [['punch', 'Click: bash. Hold and let go: throw it, and it comes back'], ['block', 'Hold: stand behind it. Bullets stop, and blows cost half']],
    hero: 'It looks for criminals only and knocks them out. Nobody near it can be hurt while he blocks.', evil: 'It hits whoever is in front, throws them far, and leaves broken windows behind.',
    levels: ['Finds 2 people in one throw, covers 4 m', 'Finds 4, covers 6 m with wings of light', 'Finds 6, covers 9 m, back twice as fast'],
  },
  dawnspear: {
    label: 'Dawnspear', icon: '⟊', price: [500000, 1500000, 4000000], about: 'A golden spear that always comes back to his hand.',
    tip: ['throw, then charge it', 'ride'], use: [['punch', 'Click: thrust. Hold and let go: throw it'], ['heat', 'While he holds it ready: charge it with his eyes'], ['block', 'In the air, hold: stand on it and ride']],
    hero: 'It pins a car where it is, with nobody hurt. Charged, it bursts into daylight and criminals give up.', evil: 'It goes through a car. Charged, it bursts like a bomb.',
    levels: ['Holds a car for 5 seconds, burst of 7 m', 'Holds it for 9 seconds, burst of 10 m, charges faster', 'Holds it for 15 seconds, burst of 14 m, full speed at once when ridden'],
  },
  gauntlets: {
    label: 'Thunder gauntlets', icon: 'ϟ', price: [1000000, 3000000, 8000000], about: 'Two heavy gloves of blue steel. The storm in them jumps from one to the next.',
    tip: ['a bolt', 'block'], use: [['punch', 'Click: a punch that jumps on. Hold and let go: a bolt of lightning']],
    hero: 'It stuns criminals only, and engines go quiet without anybody being hurt.', evil: 'It takes whoever stands there. Cars burn out, and windows burst.',
    levels: ['Jumps to 2 more, bolt of 45 m', 'Jumps to 4 more, bolt of 60 m', 'Jumps to 6 more, bolt of 80 m, ready twice as fast'],
  },
  skychain: {
    label: 'Skychain', icon: '⛓\uFE0E', price: [750000, 2000000, 5000000], about: 'A light chain with a golden weight. It is longer than it looks.',
    tip: ['cast it', 'block'], use: [['punch', 'Click: whip somebody off his feet. Hold and let go: cast it']],
    hero: 'It catches people who are falling and brings them to him, and it ties criminals up for the police. A car is held where it is.', evil: 'It drags people into his hand, and pulls cars off the road.',
    levels: ['35 m long', '55 m long, ties up 2 at once', '80 m long, ties up 4 at once'],
  },
  warhammer: {
    label: 'Warhammer', icon: '⚒\uFE0E', price: [1500000, 4000000, 10000000], about: 'A long maul with one flat face and one edge. The street feels it before anybody sees it.',
    tip: ['throw', 'block'], use: [['punch', 'Click: slam. Hold and let go: throw it, and it comes back']],
    hero: 'The ground throws criminals over and leaves everybody else standing. Thrown, it stops a car dead.', evil: 'It breaks the street, the wall and whoever is near.',
    levels: ['Slam of 5 m', 'Slam of 7 m', 'Slam of 9 m, also where it lands when thrown'],
  },
  sunblade: {
    label: 'Sunblade', icon: '⚔\uFE0E', price: [2000000, 5000000, 12000000], about: 'A long straight blade, open down the middle, with daylight in the gap.',
    tip: ['a wave of light', 'block'], use: [['punch', 'Click: sweep everybody in front of him. Hold and let go: a wave of light']],
    hero: 'The light goes through innocent people as if they were air. Guns fall apart in it.', evil: 'It cuts through everything in its way: people, cars and windows.',
    levels: ['Wave 3 m wide, 30 m far', 'Wave 5 m wide, 45 m far', 'Wave 7 m wide, 60 m far'],
  },
};
export const ORDER = Object.keys(GEAR);
