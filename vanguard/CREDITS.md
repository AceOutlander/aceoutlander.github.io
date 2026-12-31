# VANGUARD: credits and licenses

The city, the vehicles, aircraft and armour, the street, shop and room furniture, the trees, the hero's suit, all names, brands, news outlets,
adverts and texts were made for this game. Any likeness to a real person, company or platform is a coincidence.
The street decorations (food carts, news kiosks, flower and market stalls, cafe tables, scooters, drinks machines, fountains, sculptures,
scaffolding, road works, dumpsters) and every word painted on them were made in code for this game.
The murals, graffiti, posters, ivy, hanging signs, neon, flags, banners, washing, balconies, window boxes and everything on the rooftops
(gardens, pools, bars, helipads, solar panels, greenhouses, pigeon lofts, string lights) were drawn and modelled in code for this game;
the names and words on them are invented, and they show no real person, brand or artwork.
The barber, gym, arcade, bookshop, bakery, pharmacy, record store and hotel lobby: their furniture, signs, wallpapers and floors, and the two
games on the arcade machines, were modelled and drawn in code for this game; every shop name, title and word in them is invented.
The Vanguard Fortress (`assets/fort`: its stonework, cliffs, halls, rooms, statues, jet, furniture and banners, and the stone, metal, wood and
cloth on them) is original work, modelled in Blender for this game. The life rafts, slides, life vests and
rescue launches were modelled and drawn in code for this game.
What comes from elsewhere:

## People and animation: Microsoft Rocketbox Avatar Library (MIT)
https://github.com/microsoft/Microsoft-Rocketbox
Bodies, heads, clothes and movements of the people in the street, and the body and head shape of the hero
(`Sports_Male_01`, `Sports_Male_04`). Reduced, re-textured and repackaged. Only adult avatars are used.
The Marchetti family, the police and the Conductor (`medic_f_01`, with a coat made for this game) are people from the same
library. The murals and the bronze statue of the hero are drawn and cast by the game itself from its own model.
His gear and gadgets (`assets/gear`: the sun blade and its scabbard, the shield, the spear, the war hammer, the gauntlets, the chain, the drone,
the medical case, the smoke canister, the trap and the flare) are original work, modelled in Blender for this game; their sounds are made by the game itself.

The five helmets of the hero (`assets/hero/helmet_*.glb`) and the gold statue at his home are original work, modelled for this game.

> MIT License. Copyright (c) Microsoft Corporation.
> Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
> documentation files (the "Software"), to deal in the Software without restriction, including without limitation the
> rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit
> persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and
> this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED
> "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
> MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT
> HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE,
> ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## HALCYON (the rival) and VANGUARD's other suits

HALCYON's body shape, head, hair, face texture and facial expressions are built from avatars of the
**Microsoft Rocketbox Avatar Library** (https://github.com/microsoft/Microsoft-Rocketbox), used under the
**MIT License**, Copyright (c) Microsoft Corporation:

- `Assets/Avatars/Adults/Male_Adult_16` (texture prefix `m019`): head mesh with eyes, teeth and hair, its colour,
  normal and specular textures (recoloured: ash-white hair, paler skin, blue-grey eyes, a scar), and the facial blend
  shapes the five expressions are mixed from
- `Assets/Avatars/Professions/Sports_Male_01` (texture prefix `m021`): body mesh, skin weights and the body normal map
  under the suit
- `Assets/Avatars/Professions/Sports_Male_04` (texture prefix `m026`): only the outline of its neck, to cut the body mesh

All were taken from commit `0943055db6ec570bcef9f2c8b41c9e5467c808f9`. Nothing from the library's Children folder is used.

His flight suit, armour, collar, boots, light strips and texture atlas, and the suit textures Parade, Midnight, Ember and
Worn, were made for this game by the scripts in `tools/vanguard/hero/`. The skeleton is the 52-joint male skeleton the
hero and the crowd characters use. The suit textures contain the hero's face texture (see the VANGUARD credits).

The MIT License text is the `LICENSE` file at the root of that repository.

## Surfaces and sky: Poly Haven (CC0 1.0, https://polyhaven.com/license)
- Skies: `table_mountain_2_puresky` (golden hour), `kloofendal_48d_partly_cloudy_puresky` (day), `qwantani_dusk_2_puresky` (dusk), `qwantani_night_puresky` (night), `kloofendal_overcast_puresky` (rain)
- Textures: `asphalt_02`, `aerial_asphalt_01`, `concrete_pavement`, `large_grey_tiles`, `concrete_wall_008`,
  `concrete_tile_facade`, `rectangular_facade_tiles`, `red_brick_03`, `granite_tile`, `metal_plate`, `gravel_concrete_03`,
  `leafy_grass`, `aerial_grass_rock`, `rocky_terrain_02`, `coast_sand_01`, `wood_floor_deck`, `concrete_debris`,
  `rebar_reinforced_concrete`
- Tree bark: `bark_platanus` (Dimitrios Savva), `jolcham_oak_bark_01` and `sakura_bark` (Charlotte Baglioni)
- Concrete barrier: `concrete_road_barrier` (Amal Kumar)

## Tree branches: EZ-Tree (MIT)
Branch structure generated with EZ-Tree, Copyright (c) 2024 Daniel Greenheck, https://github.com/dgreenheck/ez-tree.
Only the generator was used, while building; none of its textures are included.

## Sound and music
The recordings under Creative Commons Attribution (all shortened, filtered or looped for the game):

- "Air Conditioner" by Daniel Simion, CC BY 3.0, https://soundbible.com/2187-Air-Conditioner.html (changed)
- "Arset Ben Chebi, Marrakesch, Marokko - morning ambience, birds" by udo noll, CC BY 3.0, https://archive.org/details/aporee_21778_25316 (changed)
- "Athens, square in front of Panathenaic Stadium - evening traffic" by maciej janasik, CC BY 3.0, https://archive.org/details/aporee_30461_35050 (changed)
- "Bergiusstr., Neukölln, Berlin - ambience, traffic hum and crickets" by udo noll, CC BY 3.0, https://archive.org/details/aporee_18942_21974 (changed)
- "Bullet Whizzing By" by Mike Koenig, CC BY 3.0, https://soundbible.com/1875-Bullet-Whizzing-By.html (changed)
- "Camera Flash" by Mike Koenig, CC BY 3.0, https://soundbible.com/1473-Camera-Flash.html (changed)
- "Crisp Ocean Waves" by Mike Koenig, CC BY 3.0, https://soundbible.com/1936-Crisp-Ocean-Waves.html (changed)
- "Crumbling" by Mike Koenig, CC BY 3.0, https://soundbible.com/1886-Crumbling.html (changed)
- "Electric Typewriter" by Daniel Simion, CC BY 3.0, https://soundbible.com/2168-Electric-Typewriter.html (changed)
- "Fire Truck Horn" by Daniel Simion, CC BY 3.0, https://soundbible.com/2192-Fire-Truck-Horn.html (changed)
- "Flyby" by Conor, CC BY 3.0, https://soundbible.com/1891-Flyby.html (changed)
- "Glass Breaking" by Mike Koenig, CC BY 3.0, https://soundbible.com/1761-Glass-Breaking.html (changed)
- "House Fire Alarm" by Mike Koenig, CC BY 3.0, https://soundbible.com/1656-House-Fire-Alarm.html (changed)
- "Kurhaus Dangast - cafe ambience" by udo noll, CC BY 3.0, https://archive.org/details/aporee_31243_35922 (changed)
- "Maserati GranTurismo S Exhaust.ogg" by lmartins, CC BY 4.0, https://commons.wikimedia.org/wiki/File:Maserati_GranTurismo_S_Exhaust.ogg (changed)
- "Mirror Breaking" by Mike Koenig, CC BY 3.0, https://soundbible.com/1658-Mirror-Breaking.html (changed)
- "Phone Vibrating" by Sound Explorer, CC BY 3.0, https://soundbible.com/1994-Phone-Vibrating.html (changed)
- "TV Static" by Mike Koenig, CC BY 3.0, https://soundbible.com/1611-TV-Static.html (changed)
- "Take Picture" by Ellie, CC BY 3.0, https://soundbible.com/1820-Take-Picture.html (changed)
- "Tempelhof, Berlin - drone, ambience" by udo noll, CC BY 3.0, https://archive.org/details/aporee_20967_24326 (changed)
- "Tempelhofer Feld, Berlin, Deutschland - spring sunday, wind in poplars" by udo noll, CC BY 3.0, https://archive.org/details/aporee_13863_26410 (changed)
- "Tempelhofer Feld, Berlin, Deutschland - wind in grassland" by udo noll, CC BY 3.0, https://archive.org/details/aporee_18978_24436 (changed)
- "Thunder Strike 2" by Mike Koenig, CC BY 3.0, https://soundbible.com/2016-Thunder-Strike-2.html (changed)
- "Trébeurden, France - Birds ,port boat ,seagulls [Trebeurden]" by (name withheld), CC BY 3.0, https://archive.org/details/aporee_28426_32763 (changed)
- "WWS CITROEN2CV6Charlestonhorn.ogg" by Work With Sounds / Technical Museum of Slovenia, CC BY 4.0, https://commons.wikimedia.org/wiki/File:WWS_CITROEN2CV6Charlestonhorn.ogg (changed)
- "WWS CarPrinzNSU1200C8211horn.ogg" by Work With Sounds / Technical Museum of Slovenia, CC BY 4.0, https://commons.wikimedia.org/wiki/File:WWS_CarPrinzNSU1200C8211horn.ogg (changed)
- "WWS Firetruck.ogg" by Work With Sounds / Werstas, CC BY 4.0, https://commons.wikimedia.org/wiki/File:WWS_Firetruck.ogg (changed)
- "Wind Blowing" by Mike Koenig, CC BY 3.0, https://soundbible.com/2125-Wind-Blowing.html (changed)
- 'Born Of The Sky' by Scott Buckley – released under CC-BY 4.0. www.scottbuckley.com.au (shortened)
- 'Clear Skies' by Scott Buckley – released under CC-BY 4.0. www.scottbuckley.com.au (shortened)
- 'Golden Hour' by Scott Buckley – released under CC-BY 4.0. www.scottbuckley.com.au (shortened)
- 'Intervention' by Scott Buckley – released under CC-BY 4.0. www.scottbuckley.com.au (shortened)
- 'Nightfall' by Scott Buckley – released under CC-BY 4.0. www.scottbuckley.com.au (shortened)
- 'Vanguard' by Scott Buckley – released under CC-BY 4.0. www.scottbuckley.com.au (shortened)

Licence texts: https://creativecommons.org/licenses/by/3.0/ and https://creativecommons.org/licenses/by/4.0/

The rest is CC0 or public domain, most of it from the USC Optical Sound Effects Library (archive.org). Every file with its
source page and licence: [CREDITS_SOUND.md](CREDITS_SOUND.md).

## Code
- three.js (MIT), `lib/three/LICENSE`
- Rapier physics (Apache 2.0), `lib/rapier/LICENSE`
- The light sharpening follows the RCAS method of AMD FidelityFX (MIT)

The furniture he can buy for his home (60 pieces, `assets/props/props_home*`, `js/gfx/furniture.js`) is original work, modelled in Blender for this game (the marble bust is cast from the hero model above); the pictures on the canvases are drawn by the game.

The pier and its rides, the front steps, doors, fire escapes, balconies, porches and fences, the elevated railway, and the landmarks (containers, quay cranes, filling stations, tanks, silos, chimneys, goods wagons, fountains, the clock tower, churches, lighthouses, the observatory and masts; `assets/made`) are original work, modelled in Blender for this game.
