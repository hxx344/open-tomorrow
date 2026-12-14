import {$,btn,ib,esc,icon,layout,pref,head,time,key,color} from './ui.js'
export const done=s=>s.phase==='won'||s.phase==='lost'
export function lobby(sound){
  const records=pref.get('saves',[])
  $('#version').textContent='1–4 人合作城防　 /　 v'+__VERSION__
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
  const options=[[240,'从容','4 分钟'],[150,'标准','2 分 30 秒'],[75,'急袭','75 秒']]
  layout(head(join?'加入联防':'建立聚落','旧客运站')+
    `<form id="choose">
    <label>指挥官代号<input name="name" maxlength="10" value="${esc(pref.get('name',''))}" autocomplete="nickname" placeholder="可留空"></label>
    ${join?`<label>房间号<input name="room" value="${esc(code)}" pattern="[A-Za-z2-9]{6}" maxlength="6" required autocomplete="off" placeholder="6 位联防代码"></label>
      <p>先在同一网络打开房主的邀请链接，再输入房间号。使用原来的浏览器可回到已保留的席位。</p>`:
     `<fieldset><legend>昼夜周期 · 第一天 8 时开局，20 时迎敌</legend><div>${options.map(([s,name,desc])=>`<label><input type="radio" name="length" value="${s}" ${difficulty===s?'checked':''}><span>${name}<small>${desc}</small></span></label>`).join('')}</div></fieldset>
      <label>地图种子<input name="seed" type="number" min="1" max="4294967295" placeholder="随机生成"></label>
      <p>独自守城，或在战局中邀请同伴。所有指挥官共享资源、建筑和战局进度。</p>`}
      <button type="submit" class="gold wide">${icon(join?'Users':'Flag')}${join?'进入战局':'进入旧客运站'}</button></form>`,'compact')
}
export function saves(){
  layout(head('继续战局','本机记录')+pref.get('saves',[]).map(s=>btn('resume:'+s.room,`
    <b>${s.room}</b><div>${esc(s.name)}　·　${s.phase==='won'?'已撤离':s.phase==='lost'?'已陷落':'第 '+s.wave+' 波'}<small>${s.day} 日　${time(s.hour)}　 /　 ${esc(s.date)}</small></div>${icon('ChevronRight')}`,'record metal')).join('')+'<p>战局保存在房主的电脑，启动主机后即可继续。</p>','compact')
}
export function handbook(){
  const rows=[['左键','选中 / 放置'],['右键','取消 / 按住拖地图'],['1–0 / Q','建造快捷键'],['Shift','连续建造'],['按住左键','连续铺设隔离墙'],['W A S D','平移视角'],['滚轮','缩放视角，小地图朝北'],['空格','回到客运站'],['G','标记位置，可点小地图'],['Enter','联防聊天'],['H','指挥手册'],['Esc','取消 / 暂停菜单']]
  layout(head('指挥手册','旧客运站')+`<div class="manual"><div class="tips">
    <h3>${icon('Shield')} 把尸潮拦在城外</h3>
    <p>首波从东街来。按 7 选择隔离墙，拖过两格缺口封住东墙。把警戒塔建在墙内，配合泡沫塔减速、震荡塔清除密集尸群。点建筑可升级、维修或拆除。</p>
    <h3>${icon('Factory')} 维持营地运转</h3>
    <p>点顶部资源栏查看明细，每 5 秒结算物资、木材和废料。临时宿舍增加工人和物资，社区菜地供粮，发电站供电。木料场紧邻树林，回收站紧邻废料堆。用配电箱向外扩建 7 格。</p>
    <h3>${icon('Biohazard')} 提防城内感染</h3>
    <p>余粮不足、设施失守和应急供电都会加剧感染。每座医疗站每 5 秒降低 4 点感染。客运站被毁或感染达到 100% 时，营地沦陷。</p>
    <h3>${icon('BusFront')} 等到第五夜的车队</h3>
    <p>所有指挥官投票可跳过剩余的备战时间，期间的资源也将跳过。危急时启动应急供电，全城防御塔加速 10 秒，代价是 5 点感染。熬过五波即可撤离。</p>
    </div><div class="keys">${rows.map(([a,b])=>'<div>'+key(a)+b+'</div>').join('')}</div></div>`,'guide')
}
export function shareScreen(room,hosts,s){
  const external=!['localhost','127.0.0.1','[::1]'].includes(location.hostname)
  const urls=external?[location.origin]:hosts.length?hosts.map(h=>'http://'+h+(location.port?':'+location.port:'')):[]
  layout(head('联防指挥部','局域网')+`
    <div class="roster">${s.players.map(p=>`<div><i style="background:${color[p.role]}"></i>${esc(p.name)}<small>${p.online?'在线':'已离线'}</small></div>`).join('')}</div>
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
  layout(head(won?'车队已抵达':'旧客运站陷落',won?'撤离成功':'战局结束')+`
    <div class="result ${won?'':'lost'}">${icon(won?'BusFront':'Skull',64)}</div>
    <p>${won?'第五夜，车灯照亮了东街。最后一批幸存者已经安全登车。':s.infection>=100?'疫病吞没了最后的街区。下一次，请给医疗站和粮食供应多留一些人手。':'客运站失守了。下一次，请在尸潮靠近前修补缺口，留出备用电力。'}</p>
    <div class="score"><div>第 <b>${s.wave}</b> 波</div><div>消灭 <b>${s.kills}</b></div><div>感染 <b>${Math.round(s.infection)}%</b></div></div>
    ${btn('again',icon('RotateCcw')+'相同地图重新开局','wide gold')}
    ${btn('close','查看战场','wide metal')}${btn('leave','返回主菜单','wide metal')}`,'compact')
}
