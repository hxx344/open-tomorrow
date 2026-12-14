// Windows DIB sizes for the bus emblem in public/mark.svg, in BGRA order.
import {writeFileSync} from 'node:fs'
const charcoal=[40,37,32],amber=[78,173,255]
function sample(px,y){
  const x=Math.abs(px-48)
  const corner=Math.hypot(Math.max(0,x-31),Math.max(0,Math.abs(y-48)-31))
  if(corner>16.5)return 0
  if(corner>13.5)return 2
  if(y>=31&&y<47&&x>=32&&x<37 || y>=70&&y<82&&x>=14&&x<24)return 2
  if(x>29||y<14||y>=73)return 1
  if(y<27&&Math.hypot(Math.max(0,x-16),y-27)>13)return 1
  if(y>=67&&Math.hypot(Math.max(0,x-23),y-67)>6)return 1
  if(x>=1.5&&Math.hypot(Math.max(0,x-19),Math.max(0,Math.abs(y-40)-9))<=3)return 1
  if(y>=20&&y<24&&x<14 || y>=64&&y<67&&x<9 || Math.hypot(x-17,y-62)<4)return 1
  return 2
}
function draw(n){
  const maskStride=Math.ceil(n/32)*4
  const dib=Buffer.alloc(40+n*n*4+maskStride*n)
  dib.writeUInt32LE(40);dib.writeUInt32LE(n,4);dib.writeUInt32LE(2*n,8)
  dib.writeUInt16LE(1,12);dib.writeUInt16LE(32,14)
  dib.writeUInt32LE(4*n*n,20)
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    let alpha=0,gold=0
    for(let u=0;u<4;u++)for(let v=0;v<4;v++){
      const color=sample((4*i+u+.5)*24/n,(4*j+v+.5)*24/n)
      if(color)alpha++
      if(color===2)gold++
    }
    const row=n-j-1
    if(!alpha){
      dib[40+n*n*4+row*maskStride+(i>>3)]|=128>>(i%8)
      continue
    }
    const offset=40+4*(row*n+i)
    for(let k=0;k<3;k++)dib[offset+k]=Math.round(charcoal[k]+(amber[k]-charcoal[k])*gold/alpha)
    dib[offset+3]=Math.round(255*alpha/16)
  }
  return dib
}
export function appIcon(path){
  const sizes=[16,24,32,40,48,64,128,256]
  const header=Buffer.alloc(6+16*sizes.length)
  header.writeUInt16LE(1,2)
  header.writeUInt16LE(sizes.length,4)
  const chunks=[header]
  let at=header.length
  sizes.forEach((n,i)=>{
    const entry=6+16*i,pixels=draw(n)
    header[entry]=header[entry+1]=n===256?0:n
    header.writeUInt16LE(1,entry+4);header.writeUInt16LE(32,entry+6)
    header.writeUInt32LE(pixels.length,entry+8);header.writeUInt32LE(at,entry+12)
    at+=pixels.length
    chunks.push(pixels)
  })
  writeFileSync(path,Buffer.concat(chunks))
}
