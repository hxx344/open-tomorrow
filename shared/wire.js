// Each live infected occupies 15 bytes. A single frame contains both events
// and their positions. Slow clients can discard complete intermediate frames.
const encoder=new TextEncoder(),decoder=new TextDecoder()
const stride=15
const turns=256/(2*Math.PI)
// The 161-cell map needs ±80. A 1/256 cell is well below a screen pixel.
const scale=256
export function encodeTick(delta,zombies){
  const fields=encoder.encode(delta)
  const bytes=new Uint8Array(4+fields.length+zombies.length*stride)
  const view=new DataView(bytes.buffer)
  view.setUint32(0,fields.length,true)
  bytes.set(fields,4)
  let at=fields.length+4
  for(const z of zombies){
    view.setUint32(at,z.id,true)
    view.setInt16(at+4,Math.round(z.x*scale),true)
    view.setInt16(at+6,Math.round(z.y*scale),true)
    bytes[at+8]=z.kind|(z.attacking?128:0)|(z.roaming?64:0)
    bytes[at+9]=Math.round(z.dir*turns)
    bytes[at+10]=Math.min(255,Math.ceil(z.slow*10))
    view.setUint16(at+11,Math.ceil(z.hp),true)
    view.setUint16(at+13,Math.ceil(z.maxHp),true)
    at+=stride
  }
  return bytes
}
export function decodeTick(bytes){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const end=4+view.getUint32(0,true)
  const state=JSON.parse(decoder.decode(bytes.subarray(4,end)))
  state.zombies=[]
  for(let at=end;at<bytes.length;at+=stride){
    state.zombies.push({
      id:view.getUint32(at,true),x:view.getInt16(at+4,true)/scale,y:view.getInt16(at+6,true)/scale,
      kind:bytes[at+8]&63,attacking:!!(bytes[at+8]&128),roaming:!!(bytes[at+8]&64),
      dir:bytes[at+9]/turns,slow:bytes[at+10]/10,
      hp:view.getUint16(at+11,true),maxHp:view.getUint16(at+13,true)
    })
  }
  return {type:'tick',state}
}
