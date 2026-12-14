// Public building data. Positive entries are supply, negative ones are demand.
const spec = (name,icon,size,hp,cost,desc,extra={}) => ({
  name,icon,size,hp,cost,desc,range:0,maxLevel:1,workers:0,power:0,food:0,pop:0,income:{},...extra
})

export const ITEMS = {
  core:spec('小营地','Tent',3,850,{gold:24,wood:16,stone:4},'靠近篝火可卸货和疗伤。营地失守或感染达到 100% 时结束。',
    {range:9,pop:4,workers:4,food:0,power:8,income:{gold:1,wood:0,stone:0}}),
  house:spec('临时宿舍','House',2,260,{gold:38,wood:18,stone:5},'接纳 5 名工人，增加物资收入。失守后住户会变成感染者。',
    {pop:5,workers:5,food:-5,power:-1,income:{gold:2}}),
  farm:spec('社区菜地','Wheat',2,240,{gold:35,wood:14,stone:5},'为 16 人提供口粮。余粮为负时，感染每 5 秒上升。',
    {food:16,workers:-1,power:-1}),
  mill:spec('木料场','Trees',2,280,{gold:44,wood:12,stone:8},'紧邻树林建造。周围树木越多，收集木材越快。',
    {workers:-2,power:-2,income:{wood:1}}),
  quarry:spec('回收站','Recycle',2,300,{gold:45,wood:18,stone:5},'紧邻废料堆建造。周围堆放的废料越多，回收越快。',
    {workers:-2,power:-3,income:{stone:1}}),
  plant:spec('发电站','Zap',2,360,{gold:66,wood:20,stone:16},'向营地供应 22 点电力。扩展电网范围还需配电箱。',
    {power:22,workers:-1}),
  relay:spec('配电箱','Cable',1,180,{gold:28,wood:12,stone:6},'把电网扩展到周围 7 格。断线会使下游设施停工。',
    {range:7,power:-1}),
  wall:spec('隔离墙','BrickWall',1,360,{gold:3,wood:3,stone:2},'堵住缺口，迫使尸群绕行或破墙。己方人员可通行。',{maxLevel:3}),
  coil:spec('警戒塔','RadioTower',1,310,{gold:34,wood:8,stone:6},'优先打击靠近营地的感染者，并波及附近目标。',
    {workers:-1,power:-3,range:6.5,maxLevel:3,damage:32,interval:0.72,splash:1.5,targets:4}),
  frost:spec('泡沫塔','Droplets',1,290,{gold:72,wood:16,stone:16},'喷洒黏性泡沫，减慢一片尸群的移动和攻击速度。',
    {workers:-1,power:-4,range:5.5,maxLevel:3,damage:6,interval:1.65,splash:2.5,targets:19}),
  flare:spec('震荡塔','Vibrate',1,310,{gold:86,wood:18,stone:20},'释放冲击波，对密集尸群造成范围伤害。可搭配泡沫塔。',
    {workers:-2,power:-5,range:5.5,maxLevel:3,damage:20,interval:1.38,splash:2,targets:8}),
  clinic:spec('医疗站','Hospital',2,270,{gold:76,wood:20,stone:18},'每 5 秒降低 4 点感染。断粮时可减缓感染蔓延。',
    {workers:-2,power:-3})
}

export const ROLES = {
  brass:{name:'琥珀',color:'#ffad4e'}, jade:{name:'青绿',color:'#96ce77'},
  blue:{name:'靛蓝',color:'#70abe4'}, red:{name:'朱红',color:'#ed7865'}
}
export const WAVE_SIZES = [52,104,248,510,1080]
