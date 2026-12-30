// What he can carry, in words and numbers. The game part is sim/gear.js, the shapes are gfx/gearmodels.js.
export const GEAR = {
  bulwark: {
    label: 'Bulwark', icon: '⛨', price: [250000, 750000, 2000000], about: 'A tall shield of dark bronze, folded like a ship\'s bow, with the sunrise on its face.',
    use: [['punch', 'Click: bash. Hold and let go: throw it, and it comes back'], ['block', 'Hold: stand behind it. Bullets stop, and blows cost half']],
    hero: 'It looks for criminals only and knocks them out. Nobody near it can be hurt while he blocks.', evil: 'It hits whoever is in front, throws them far, and leaves broken windows behind.',
    levels: ['Finds 2 people in one throw, covers 4 m', 'Finds 4, covers 6 m with wings of light', 'Finds 6, covers 9 m, back twice as fast'],
  },
  dawnspear: {
    label: 'Dawnspear', icon: '⟊', price: [500000, 1500000, 4000000], about: 'A golden spear that always comes back to his hand.',
    use: [['punch', 'Click: thrust. Hold and let go: throw it'], ['heat', 'While he holds it ready: charge it with his eyes'], ['block', 'In the air, hold: stand on it and ride']],
    hero: 'It pins a car where it is, with nobody hurt. Charged, it bursts into daylight and criminals give up.', evil: 'It goes through a car. Charged, it bursts like a bomb.',
    levels: ['Holds a car for 5 seconds, burst of 7 m', 'Holds it for 9 seconds, burst of 10 m, charges faster', 'Holds it for 15 seconds, burst of 14 m, full speed at once when ridden'],
  },
};
export const ORDER = Object.keys(GEAR);
