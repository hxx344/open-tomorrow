import {$,btn,ib,esc,icon,layout,pref,head,time,key,color} from './ui.js'
import {BAG_CAPACITY,CAMP_REACH,bagLoad} from '../shared/expedition.js'
import {lootText} from './guide.js'
export const done=s=>s.phase==='won'||s.phase==='lost'
export function lobby(sound){
  const records=pref.get('saves',[])
  $('#version').textContent='1–4 人合作生存　 /　 v'+__VERSION__
  $('#utilities').innerHTML=ib('volume',sound?'关闭声音':'开启声音',sound?'Volume2':'VolumeX')+ib('fullscreen','切换全屏','Maximize')
  const row=(act,img,name,main)=>btn(act,icon(img,22)+'<span>'+name+'</span>'+icon('ChevronRight',17),'menurow '+(main?'gold':'metal'))
  $('#menu').innerHTML=(records.length?row('saved','RotateCcw','继续战局',true):'')+row('new','BusFront','建立聚落',!records.length)+row('join','Users','加入联防')+row('manual','BookOpen','指挥手册')
  if(!$('#rain').children.length){
    for(let i=0;i<72;i++){
      const e=document.createElement('i')
      e.style.cssText='left:'+Math.random()*100+'%;animation-delay:-'+Math.random()*4+'s;animation-duration:'+(1.25+Math.random()*1.5)+'s'
      $('#rain').append(e)
    }
  }
}
export function choose(join,code=''){
  const difficulty=pref.get('difficulty',150)
  const options=[[240,'从容','首日 240 秒'],[150,'标准','首日 165 秒'],[75,'急袭','首日 90 秒']]
  layout(head(join?'加入联防':'建立聚落','旧客运站')+
    `<form id="choose">
    <label>指挥官代号<input name="name" maxlength="10" value="${esc(pref.get('name',''))}" autocomplete="nickname" placeholder="可留空"></label>
    ${join?`<label>房间号<input name="room" value="${esc(code)}" pattern="[A-Za-z2-9]{6}" maxlength="6" required autocomplete="off" placeholder="6 位联防代码"></label>
      <p>先在同一网络打开房主的邀请链接，再输入房间号。使用原来的浏览器可回到已保留的席位。</p>`:
     `<fieldset><legend>首日准备时间，移动或搜集后开始计时</legend><div>${options.map(([s,name,desc])=>`<label><input type="radio" name="length" value="${s}" ${difficulty===s?'checked':''}><span>${name}<small>${desc}</small></span></label>`).join('')}</div></fieldset>
      <label>地图种子<input name="seed" type="number" min="1" max="4294967295" placeholder="随机生成"></label>
      <p>开局只有空背包。搜废车、找木料，天黑前和同伴搭起第一座营地。加固防线，守住五波尸潮，等到救援车队。</p>`}
      <button type="submit" class="gold wide">${icon(join?'Users':'Flag')}${join?'进入战局':'进入旧客运站'}</button></form>`,'compact')
}
export function saves(){
  layout(head('继续战局','本机记录')+pref.get('saves',[]).map(s=>btn('resume:'+s.room,`
    <b>${s.room}</b><div>${esc(s.name)}　·　${s.phase==='won'?'已撤离':s.phase==='lost'?'已陷落':'第 '+s.wave+' 波'}<small>${s.day} 日　${time(s.hour)}　 /　 ${esc(s.date)}</small></div>${icon('ChevronRight')}`,'record metal')).join('')+'<p>战局保存在房主的电脑，启动主机后即可继续。旧版记录单独保留。</p>','compact')
}
export function inventory(p,s){
  const load=bagLoad(p.bag)
  layout(head('随身背包',load+' / '+BAG_CAPACITY)+
    '<h3>'+icon('Backpack')+(lootText(p.bag)||'背包是空的')+'</h3>'+
    (p.found.length?'<p>带回营地可接通'+esc(p.found.join('、'))+'供应线。</p>':'')+
    '<p>'+(s.camp?'靠近营地，自动转入公共库存。':'扎营会用到附近队友的材料。')+'放下整包可腾出空间，任何人都能按 E 拾回。</p>'+
    (s.camp?btn('routeHome',icon('Tent')+'标记返营路线','wide gold'):'')+
    btn('drop',icon('PackageOpen')+'放下整包','wide metal',(!load||p.down||p.action||done(s))?'disabled':'')+
    btn('close','返回','wide metal'),'compact')
}
export function handbook(inGame=false){
  const rows=[['W A S D','按屏幕方向移动'],['Shift','奔跑 / 连续建造'],['E','搜集一次，移动会中断'],['B','选址扎营'],['I','查看背包 / 放下整包'],['F','清障，需再次确认'],['R','跟随自己'],['空格','查看营地，人物留在原地'],['M','街区地图 / 设置路标'],['方向键','平移镜头'],['右键','拖动镜头 / 单击取消'],['滚轮','缩放镜头'],['左键','选中 / 放置 / 指定搜集点'],['1–0 / Q','建造快捷键'],['按住左键','连续铺设隔离墙'],['G','为全队标记位置'],['Enter','联防聊天'],['H / Esc','手册 / 取消或暂停']]
  const resume=inGame?btn('guide',icon('Footprints',16)+'重新查看首日指引','resumeGuide'):''
  layout(head('指挥手册',resume||'旧客运站')+`<div class="manual"><div class="tips">
    <h3>${icon('Backpack')} 第一天，从空背包起步</h3>
    <p>按 S 走近废车，松手后按一次 E。搜完按 D 找木料，再按 E。每人能装 ${BAG_CAPACITY} 份，按 I 可放下整包，稍后再捡。</p>
    <h3>${icon('Tent')} 在天黑之前扎营</h3>
    <p>按 B，左键点身边 3 × 3 的空地。推荐框仅供参考，营地中心 ${CAMP_REACH} 格内的队员会合出材料。入夜前没扎营就会失败。扎营后，靠近营地自动入库并疗伤。</p>
    <h3>${icon('Shield')} 建起第一道防线</h3>
    <p>空格看营地，按 8 建警戒塔，按 7 拖动铺墙拦住来袭方向。点建筑可维修、升级。应急供电可加速全塔 10 秒，感染增加 5 点。守住五波即可撤离。</p>
    <h3>${icon('Map')} 出远门前看地图</h3>
    <p>M 打开北朝上的地图，点选目的地。搜集路口物资带回营地，接通补给线。按 R 跟随自己。避开游荡者，倒地会掉包。己方能穿过隔离墙。</p>
    <h3>${icon('Factory')} 腾地方，扩电网</h3>
    <p>靠近废车、楼房或树丛，搜完再按 F 清障。木料场需要树林，回收站需要废料堆，记得保留原料。配电箱向外供电 7 格，发电站增加电力。</p>
    <h3>${icon('Biohazard')} 留意营地供给</h3>
    <p>扎营后顶部显示库存，每 5 秒结算。宿舍补人手，菜地供口粮。断粮增加感染，医疗站降低感染。感染达到 100% 或营地被毁即失败。</p>
    </div><div class="keys">${rows.map(([a,b])=>'<div>'+key(a)+b+'</div>').join('')}</div></div>`,'guide')
}
export function shareScreen(room,hosts,s){
  const external=!['localhost','127.0.0.1','[::1]'].includes(location.hostname)
  const urls=external?[location.origin]:hosts.length?hosts.map(h=>'http://'+h+(location.port?':'+location.port:'')):[]
  layout(head('联防指挥部','局域网')+`
    <div class="roster">${s.players.map(p=>`<div><i style="background:${color[p.role]}"></i>${esc(p.name)}<small>${!p.online?'已离线':p.down?'倒地':'在线'}　入库 ${p.delivered}</small></div>`).join('')}</div>
    <p>同一网络的朋友可以通过下方链接加入。每个聚落保留四个指挥席位。</p>
    <div class="roomcode">${room}</div>
    ${urls.length?urls.map((url,i)=>`<div class="invite"><input aria-label="邀请链接" id="invite${i}" readonly value="${esc(url)}/?room=${room}">${ib('copy:'+i,'复制邀请链接','Copy')}</div>`).join(''):'<p>当前主机仅本机可见，请检查网络连接。</p>'}`,'compact')
}
export function pauseScreen(room,s,sound){
  layout(head('战局菜单',room)+
    btn('close',icon('Play')+'继续指挥','wide gold')+btn('save',icon('Save')+'保存进度','wide metal')+
    btn('share',icon('Users')+'联防指挥部','wide metal')+btn('manual',icon('BookOpen')+'指挥手册','wide metal')+
    btn('volume',icon(sound?'Volume2':'VolumeX')+(sound?'关闭声音':'开启声音'),'wide metal')+
    btn('fullscreen',icon('Maximize')+'切换全屏','wide metal')+btn('leave',icon('DoorOpen')+'保存并返回主菜单','wide metal')+
    '<p id="pausehint">'+(s.paused?'时间已暂停':'所有在线指挥官打开战局菜单后，时间暂停。')+'</p>','compact')
}
export function conclusion(s){
  const won=s.phase==='won'
  const noCamp=s.loss==='noCamp'
  layout(head(won?'车队已抵达':noCamp?'未能在入夜前扎营':'营地失守',won?'撤离成功':'战局结束')+`
    <div class="result ${won?'':'lost'}">${icon(won?'BusFront':'Skull',64)}</div>
    <p>${won?'第五夜，车灯照亮了东街。最后一批幸存者已经安全登车。':noCamp?'下一次，先搜废车和木料，按 B 在身边的空地搭起营地。':s.infection>=100?'疫病吞没了最后的街区。下一次，请给医疗站和粮食供应多留一些人手。':'营地失守了。下一次，请在尸潮靠近前修补缺口，留出备用电力。'}</p>
    <div class="score"><div>第 <b>${s.wave}</b> 波</div><div>消灭 <b>${s.kills}</b></div><div>入库 <b>${s.players.reduce((sum,p)=>sum+p.delivered,0)}</b></div><div>感染 <b>${Math.round(s.infection)}%</b></div></div>
    ${btn('again',icon('RotateCcw')+'相同地图重新开局','wide gold')}
    ${btn('close','查看战场','wide metal')}${btn('leave','返回主菜单','wide metal')}`,'compact')
}
