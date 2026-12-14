# 旧客运站美术素材

战场由 Three.js 实时绘制。可查看[开局街景](day.png)、[扎营后的防线](close.png)、[外出搜集](expedition.png)和[尸潮实机截图](siege.png)。

旧客运站是可搜集、可清除的街景。玩家选址后，`client/scene/city/camp.js` 在营地位置搭起帐篷、工作台与篝火。`fieldObjects.js` 绘制补给箱、掉落的背包和街区陈设。`terrain.js` 根据视野和搜集点状态分块更新街景，搜空后移除补给箱，清障后移除整处障碍。

下列素材由内置 ImageGen 生成。各节标题为仓库内的输出路径，展开可查看留存的完整最终提示词。

## 封面与建造栏

### `public/cover.png`

用作主菜单背景和 Windows 启动器横幅。

<details>
<summary>查看完整提示词</summary>

```text
Use case: stylized-concept
Asset type: Full-bleed title scene for an original cooperative survival strategy game at landscape 16:9, preferably 2048×1152.
Primary request: A grounded, weatherworn modern Chinese city after a downpour, as seen from an upper floor looking down toward survivors holding a barricaded former bus depot at late autumn twilight. Powerful, quiet, cinematic composition, like an intricate location still from a prestige survival film. Destroyed concrete apartment blocks with unlit broken windows and moss rise in layers through gray rain haze, poplar trees with mustard yellow leaves. A small settlement around a two-storey brick depot with rooftop water tanks and solar panels, warm windows, patchwork corrugated tin huts, a tarp and salvaged supplies. A diagonal wall, weathered wooden guard tower with red beacon and a cool-white searchlight cutting through fine mist. An abandoned faded yellow transit bus, wet asphalt with a zebra crossing and scattered shambling figures approaching down the street. Photographic proportions, countless tiny lived-in details, poignant resilience. Moody slate greys, ochre, warm amber shelter lights. Reflections like oil on wet streets. Place the tower, bus, concentrated human activity and visual focus entirely on the right two thirds of frame. The left third should stay very dark, low contrast and simple, in shadow, so an interface can later go over it.
Constraints: original scene, all text added separately. Absolutely no typography, no signage, no lettering, no numbers, no interface, no overlays or frames, no HUD, no logos, no watermark. No steampunk, no fantasy, no neon. No closeup faces, no gore.
```

</details>

### `public/atlas.png`

建造栏与选中建筑面板的 4 × 3 图集。按行读取前 11 格，顺序见 `client/hud.js` 的 `order`。最后一格保留了原有客运站图标。当前小营地使用单独的帐篷图标。

<details>
<summary>查看完整提示词</summary>

```text
Use case: stylized-concept
Asset type: A precise 4-column x 3-row contact sheet of 12 realistic isometric building icons for a contemporary Chinese survival strategy game. Landscape ratio 4:3 canvas, exactly 4 square cells across and 3 square cells vertically, no margins and no gutters.
Primary request: Meticulously crafted realistic 3D videogame thumbnails on uniform dark dry asphalt textures. One single separate, complete building in the exact center of EACH of the 12 independent square tiles. Strong silhouette. Buildings fill 86% of their square cell, each at maximum readable size, with snug breathing room. Use a consistent oblique view 30 degrees above horizon, showing front, side and roof. A ruined present-day bus depot rebuilt as a camp. Authentic weathering, faded corrugated metal, tarps and reclaimed materials. Strong warm directional afternoon light, muted concrete grey, rust, sun-warmed ochres, amber window glows. Rich detail, realistic proportions. Equal spacing, absolutely aligned centers.
Row 1 LEFT TO RIGHT: (1) A tiny patched-together TWO-STOREY corrugated sheet metal dormitory with lit windows and stairs. (2) Six neat raised rows of bright leafy green cabbages in garden beds with a low wood fence. (3) A salvaged timber workshop with stacked cut lumber and a lean-to. (4) A scrap recycling yard with heaps of scrap metal and crumpled steel.
Row 2 LEFT TO RIGHT: (1) A large blue solar panel array with a small weathered yellow generator. (2) A silver electrical transformer box with a yellow lightning symbol and a few cables. (3) A single isolated tall precast grey concrete wall segment, topped with steel fencing, tiny diagonal black and yellow hazard stripes along the foot. (4) A tall timber lookout watchtower with a corrugated roof, red beacon and a bright searchlight.
Row 3 LEFT TO RIGHT: (1) A squat observation platform with a pair of bright blue foam pressure tanks and white pipes. (2) A squat tower with a large array of circular orange loudspeakers on a tripod. (3) An off-white field clinic tent with a green first aid cross and a dim warm light. (4) A two-storey red brick bus depot garage with rooftop water tanks and bright open bay doors.
Constraints: strict 4x3 regular sheet, identical scale per tile, visually distinct isolated icons. No object crosses its cell boundaries. NO numbers, NO text, NO letters, NO icons outside the 12 specified objects, no labels, no typography, no UI, no watermarks, no frames. Not steampunk, no fantasy.
```

</details>

## 营地建筑与院落

### `public/depot.png`

`client/scene/city/depot.js` 将九格表面贴到厂房窗户、车间、砖墙、铁皮屋顶、宿舍、积水屋面、光伏板、雨棚和混凝土隔离墙。

<details>
<summary>查看完整提示词</summary>

```text
Use case: photorealistic-natural. Create one large high resolution square 3 by 3 game MATERIAL ATLAS texture sheet, EXACT 3 COLUMNS 3 ROWS nine equal squares with NO PADDING and NO SEAMS between the nine photos. Each tile is a photorealistic orthographic flat scanned texture for a 3D post-apocalyptic survival game, dead straight-on elevation, no perspective, no sky or surroundings. Contemporary Chinese abandoned industrial bus depot during rainy late autumn in overcast diffuse grey daylight. Pin-sharp realistic surface microdetail, subtle black rain streaks, moss and scratches, muted rusty reds and grey-blue and warm tungsten lit interiors. Cover every pixel of each panel edge-to-edge with the surface.
Row 1 from left: A. upper storey of a red brick workshop wall, warm amber tungsten lit rectangular massive dark metal window with many small panes occupying central 80%, grime, creeping ivy above. B. lower storey garage with a fully open large roll-up door taking up 85% of this tile, inside a very detailed illuminated workshop with shelves, tools, worktable, stacked crates and cans, warm task light. C. solid repeating weathered red brick wall texture with occasional black rain streaks, only horizontal brickwork, no openings.
Row 2: D. patched ribbed zinc corrugated metal roofing sheet texture, vertical fine lines with rust and dents, strictly flat texture. E. a salvaged patched faded navy blue metal corrugated container cabin front with small wooden door and warm glowing window, rusty and stained. F. grey wet cracked and stained concrete slab with dark patches of standing water, no objects.
Row 3: G. navy blue photovoltaic panel, tiny white lines in a regular grid. H. stained khaki golden yellow tarp canvas fabric texture full of wrinkles and creases, dark weathering. I. salvaged grey precast concrete barricade face, stained vertical black streaks, panel seams and faded traces of yellow and black diagonal paint along bottom, cracked dirty concrete.
Every tile alone must be a distinct material. NO typography, no people, no margins, no labels, no border, no watermarks, no isometric views, no rendered objects, no stylization.
```

</details>

### `public/depot-facades.png`

补充客运站的明暗窗格与库门、宿舍门窗、混凝土和拼接金属墙面。窗内暖光随供电状态变化。

<details>
<summary>查看完整提示词</summary>

```text
Use case: photorealistic-natural. Create a SINGLE square 3x3 game architecture texture atlas. Exact 3 COLUMNS 3 ROWS, nine equal square panels each occupied edge to edge by a DIFFERENT photoreal commercial photo. Orthographic flat facade material scans viewed perfectly straight on at eye level, no perspective, overcast soft grey ambient daylight. A damaged contemporary Chinese bus station repurposed by industrious survivors. Extreme realistic surface microdetail and weathering, used and repaired. No visible sky, no people, no labels or writing. No borders, margins or gaps anywhere.
Row one from left. 1: Upper level aged red brick facade occupied by a large dirty steel frame workshop window, divided into many panes around 5 across and 4 down occupying 78% of square. Condensation, warm orange tungsten work lamps shining through, translucent dusty curtains partly drawn, rich bright golden glow. 2: Upper floor facade red brick with a similarly wide rectangular old metal factory window dark with muted warm grey reflections in some panes and a few grimy boards over bottom panes. Some vines hanging down from above. 3: Upper level aged red brick facade with wide rectangular workshop window occupying 80% of image, tall old black steel mullions grid panes, warm glowing amber orange interior, realistic grain and scratches.
Row two: 4: dirty grey metal roll-up garage door rolled all the way up on a red brick workshop, showing the warmly amber-lit cluttered workshop interior full of tool benches and shelves and boxes almost filling the tile; 5: a metal industrial garage door raised halfway revealing warmly lit storeroom full of racks of crates, worn yellow diagonal safety stripes on both doorposts; 6: a restored weathered silver-blue corrugated metal cabin facade with a brightly lit window on the LEFT, old blue door on RIGHT, yellow porch lamp and pipes.
Row three: 7: grungy grey precast concrete wall panel with seams and light black rain streaks. 8: patinated improvised barrier made of misaligned vertical patches of worn faded blue and rusted red corrugated metal sheets riveted together. 9: worn grey bare concrete slab with rain streaks, corner ivy trailing from upper right, weathered diagonal yellow safety paint along ground.
Strict grid 3 x 3, sharp and highly detailed. No text or people, no rooflines, sky, ground, shadows or surroundings.
```

</details>

### `public/depot-yard.png`

带透明通道的九格图集。沿轮廓裁出木箱、油桶、工作台、三种菜苗、藤蔓、灌木和水箱，放置在院落与菜地的网格上。

<details>
<summary>查看完整提示词</summary>

```text
Use case: photorealistic-natural. Create a SQUARE high-resolution TRANSPARENT PNG GAME SPRITE SHEET. Exactly 9 small, separate, fully opaque photoreal CUTOUT ASSETS on transparent background. 3x3 regular grid. All objects centered in their OWN cells and each silhouette completely isolated with generous fully transparent clear space on every side. Do not overlap cells. Original gritty abandoned urban settlement after rain, diffused cloudy late autumn daylight. Matches a high budget photorealistic modern survival PC strategy game. No people. All assets seen from the same isometric GAME CAMERA: an orthographic view, looking DOWN from an elevation of 30 degrees above the horizon, looking at FRONT and some RIGHT side. Fine realistic texture, physically believable, pin sharp.
First row, from left: (1) compact stack of worn wooden produce crates, boxes and green and yellow produce in top box; (2) cluster of a very few weathered dark blue and grey industrial metal drums and jerrycans; (3) improvised worn wooden outdoor workbench with shelves, a vice, hand tools, small cans and toolbox on it.
Second row, from left: (4) single healthy large cabbage, entire leafy plant on its own, muted green, no pot or soil; (5) single flourishing bushy green tomato plant growing up tied bamboo stakes with tiny red tomatoes, no pot; (6) small cluster of vibrant leafy yellow green lettuce plants, no pots.
Third row: (7) one cluster of hanging down dark green ivy vines dangling freely over an invisible wall, irregular trailing leaves, no background; (8) bushy wild clump of autumnal shrubs with small rusty yellow leaves; (9) one white plastic IBC water tote in a weathered metal cage on a pallet.
No floor, NO external shadows, no text, NO framing or grid lines. Perfect transparency between EVERY object and at edges, no ground, no backgrounds.
```

</details>

## 街道与公寓

### `public/street-pavement.png`

街面沥青底纹。`client/scene/city/streetGround.js` 将其与院落纹理混合，叠加车道线、斑马线和警示灯反光。

<details>
<summary>查看完整提示词</summary>

```text
Use case: photorealistic-natural. Square texture map for ground planes in a realistic urban strategy game. Make a perfectly overhead orthographic edge-to-edge photograph of a single broad patch of very worn rain-soaked city asphalt covering 12 x 12 meters of real life. Dark charcoal-grey with subtle warmer brown wheel grime and oil stains, meandering cracks, patchwork repairs, damp scuffs, many small ragged shallow puddles of different shapes catching pale soft silvery grey sky reflections. A few tiny dark autumn leaves embedded here and there. Overcast diffuse daylight after rain. Natural value variation, finely gritty, cool muted yet legible and realistic material. Completely seamless tiling texture, same consistent mid-dark brightness all the way to edges. No vignetting, road markings, white paint, lane lines, kerb, manholes, text, vehicles, people, buildings, trees or printing. NO perspective; straight down.
```

</details>

### `public/street-court.png`

院内混凝土地面。地面着色器还用这张纹理调节潮湿斑块和路面污渍。

<details>
<summary>查看完整提示词</summary>

```text
Use case: photorealistic-natural. Single square seamless edge-to-edge repeating game texture for a small old concrete factory courtyard. Exactly straight down orthographic photogrammetry of an 11m x 11m patch of rain-wet, worn warm grey shabby concrete, a few irregular unevenly spaced construction seams between large poured concrete slabs, scattered fine cracks, small chipped pebbles, subtle dark oil stains, subtle scuffed tire marks and faded tiny flakes of yellow paint, brown mud, very fine grain. Many small damp shiny spots and shallow small puddles reflecting soft diffuse overcast silver-grey skies. Some speckles of autumn leaf litter here and there. Moderately varied, realistic mid grey warm colour. No perspective, no dramatic lighting, no distinct shadows, no border or vignette, no structures, no words, no road markings, no manhole, no buildings, no people, no props.
```

</details>

### `public/street-bus.png`

`client/scene/city/streetProps.js` 按车身部位取样，分别贴在旧巴士的侧面、顶面、车头、车尾及废弃轿车的局部表面。

<details>
<summary>查看完整提示词</summary>

```text
Use case: photorealistic-natural. A landscape 1536x1024 orthographic UV texture atlas for a genuine 3D bus model in an urban survival game. THREE horizontal rows on neutral dark grey: top row extends from y 0% to 38%, middle row from 38 to 71%, bottom row 71 to 100%. The upper row fills the full width with a 100% side-on right side elevation photograph of a derelict modern Chinese city bus (12m long, 2.9m body height, not a US school bus) facing RIGHT. Desaturated peeling mustard yellow paint, muted off-white faded stripe, grimy black cracked windows, dark interior, silver trim, rust runs and streaks on the panels, faded narrow vent grilles, cracked headlights, very worn. Middle row shows a strictly top-down overhead image of the SAME bus roof filling the full width, front to the right, roof worn, grime and rust speckles on faded mustard yellow and dirty ivory paint, 2 rectangular vent hatches, old long rooftop AC unit. Bottom row has four square views from left to right: exact straight front elevation of the same mustard city bus with broad divided windscreen; rear elevation of same bus; front view of abandoned silver-grey rusty 1990s sedan; rear of the same sedan. No text or labels anywhere, no grids, no spacing or margins. Perfect orthographic flat views, NO perspective, no angle. Highly realistic photogrammetry asset, overcast diffuse light, no ground, no shadow, no background elements, no people or ads.
```

</details>

### `public/street-tenement.png`

街道两侧及地图外围公寓的外墙纹理，按楼层和立面尺寸重复取样。

<details>
<summary>查看完整提示词</summary>

```text
Use case: photorealistic-natural. Single large square seamless texture map for a realistic post-disaster city apartment facade in a game. Exact straight-on flat elevation, no visible roof, no ground floor, no sky or sidewalk or surroundings, no angles, frame filled to every edge with repeating facade. Show exactly FOUR residential floors and FOUR apartments across each, flat shabby East Asian concrete housing exterior, broken cream window frames, small enclosed balconies with metal grilles, chipped patchy grey-brown concrete and aged muted dusty red plaster panels, exposed broken air conditioner boxes, rusty downspouts, many murky dark windows and torn curtains behind glass, linear water stains, a few overgrown olive ivy vines trailing down from the top. Exquisitely detailed but restrained and believable urban decay on a rainy day, overcast soft grey light giving subtle ambient occlusion. Every outer edge ends in plaster, no margin. No people, advertisements, letters or text, no trees in foreground, no perspective. Seamless tiling left right and top bottom.
```

</details>

### `public/street-autumn.png`

带透明通道的秋树轮廓，用在行道树、路中绿化带与外围树丛。

<details>
<summary>查看完整提示词</summary>

```text
Use case: photorealistic-natural. One isolated entire mature street tree cutout for a realistic game, transparent background. Full tree from 25° above horizontal; irregularly branched common Chinese elm after autumn rain, slender forked dark grey-brown bark trunk, many fine twisting branches with a sparse to medium airy crown, irregular groups of delicate small leaves with large pockets of clear transparency between branches. Leaves mostly weathered warm ochre yellow and muted old gold and patches of dark olive-green, a few bare branches. Overcast cool afternoon, soft highlights and rich dark shadows. Lifelike photographic detail. Entire tallish tree in frame, no cropping. No ground, shadow, grass, soil, people, text, watermark or other objects. Transparent alpha cutout.
```

</details>

## 沿用的材质

### `public/industry.png`

早期版本用内置 ImageGen 生成的 2 × 2 材质图集，原始提示词未留存。`client/scene/city/finishes.js` 按材质索引取样钢材、砖、石质屋面和混凝土，混合到建筑与街景模型的表面颜色及凹凸细节中。
