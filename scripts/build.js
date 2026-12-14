import {build} from 'esbuild'
import {rmSync,readFileSync,writeFileSync,cpSync,copyFileSync} from 'node:fs'
import * as lucide from 'lucide'
import {ITEMS} from '../shared/catalog.js'

rmSync('dist',{recursive:true,force:true})
cpSync('public','dist',{recursive:true})
const font='node_modules/@fontsource/noto-serif-sc'
copyFileSync(font+'/files/noto-serif-sc-chinese-simplified-900-normal.woff2','dist/title.woff2')
const notices=['three','lucide','ws','@fontsource/noto-serif-sc'].map(p=>p+'\n'+readFileSync('node_modules/'+p+'/LICENSE','utf8'))
writeFileSync('dist/notices.txt',notices.join('\n\n'))
const buttons=`Volume2 VolumeX Maximize Minimize Play Users BookOpen Settings RotateCcw Plus
 ChevronRight ChevronLeft ChevronDown Check X ArrowRight CircleHelp DoorOpen Save Clock3
 Clipboard CheckCheck ArrowLeft ArrowUp Sun Snowflake CloudRain CloudFog Moon Thermometer
 CloudSun Heart Droplet Apple Brain Biohazard Zap Map MapPin Compass Backpack Hammer
 PackageOpen Footprints Wind Info UserRound MessageCircle Radio Bell AlertTriangle
 Send Home Package LayoutGrid Menu Crosshair Eye Flame Hand UsersRound Copy Trash2
 UserRoundPlus CirclePause CirclePlay NotebookText Boxes ClipboardList Crosshair
 Building2 Wrench Tent House Store Sprout CircleDot Volume1 Navigation ShieldPlus
 ChevronsRight LampDesk ListFilter RefreshCw MousePointer2 Book MapPinned ScrollText
 Shield ShieldCheck ShieldAlert Cog Minus Castle Circle Gauge Timer Coins Pickaxe Wheat Mountain Factory
 Anvil Logs Axe TreePine Wheat HardHat HandCoins Bolt Flag FlagTriangleRight RadioTower Crown
 ChevronsUp FastForward TrainFront TriangleAlert Focus CircleX CircleCheck Pause CirclePlus
 Mouse Ellipsis Landmark FilePlus CornerDownLeft Skull Vibrate PanelLeftClose`.split(/\s+/)
const icons={}
for(const key of new Set([...buttons,...Object.values(ITEMS).map(i=>i.icon)])){
  if(!lucide[key]) throw Error('Missing icon '+key)
  icons[key]=lucide[key].map(([tag,attrs])=>'<'+tag+' '+Object.entries(attrs).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')
}
const settings={entryPoints:['client/main.js'],format:'esm',target:'es2022',outfile:'dist/main.js',bundle:true,minify:true,define:{__ICONS__:JSON.stringify(icons),__VERSION__:JSON.stringify(JSON.parse(readFileSync('package.json')).version)},logLevel:'info'}
await build(settings)
