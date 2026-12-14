import * as THREE from 'three'

export const PI = Math.PI
const up = new THREE.Vector3(0, 1, 0)
const unit = new THREE.BoxGeometry()
const rings = new Map()
const stone = new THREE.IcosahedronGeometry(1, 0)
const forms = new Map()
const paints = new Map()

export function random(seed) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}

function drum(n, taper, open = false) {
  const key = n + '/' + taper + '/' + open
  if (!forms.has(key)) forms.set(key, new THREE.CylinderGeometry(taper, 1, 1, n, 1, open))
  return forms.get(key)
}

function colorOf(value) {
  if (!paints.has(value)) paints.set(value, new THREE.Color(value))
  return paints.get(value)
}

// Bake plate, casting and cylinder profiles in local coordinates. Each moving
// assembly has one mesh; macro shading and the window mask are vertex data.
export class Batch {
  constructor(kit, powered = true) {
    this.powered = powered
    this.light = []
    this.surfaces = []
    this.kit = kit
    this.p = []
    this.c = []
    this.uv = []
    this.i = []
    this.normals = []
    this.turn = new THREE.Quaternion()
    this.rotation = new THREE.Quaternion()
    this.origin = new THREE.Vector3()
    this.angles = new THREE.Euler()
    this.dir = new THREE.Vector3()
    this.transform = new THREE.Matrix4()
    this.scale = new THREE.Vector3()
    this.frame()
  }
  frame(x = 0, z = 0, a = 0, y = 0) {
    this.x = x
    this.y = y
    this.z = z
    this.cs = Math.cos(a)
    this.sn = Math.sin(a)
    this.turn.setFromAxisAngle(up, a)
    return this
  }
  add(g, x, y, z, w, h, d, paint, ry = 0, rx = 0, rz = 0) {
    const { position, normal } = g.attributes
    const start = this.p.length / 3
    const q = this.rotation
    if (ry === null) q.setFromUnitVectors(up, this.dir.normalize())
    else q.setFromEuler(this.angles.set(rx, ry, rz, 'YXZ'))
    q.premultiply(this.turn)
    this.origin.set(this.x + x * this.cs + z * this.sn, this.y + y, this.z - x * this.sn + z * this.cs)
    const mat = this.transform.compose(this.origin, q, this.scale.set(w, h, d)).elements
    const lamp = this.kit.lights.get(paint) || 0
    const finish = this.kit.finishes.get(paint) ?? -1
    const active = this.powered && lamp
    const col = colorOf(lamp && !active ? 0x373633 : paint)
    for (let j = 0; j < position.count; j++) {
      const a = position.getX(j), b = position.getY(j), c = position.getZ(j)
      this.p.push(mat[0]*a + mat[4]*b + mat[8]*c + mat[12],
        mat[1]*a + mat[5]*b + mat[9]*c + mat[13], mat[2]*a + mat[6]*b + mat[10]*c + mat[14])
      this.dir.set(normal.getX(j)/w, normal.getY(j)/h, normal.getZ(j)/d).applyQuaternion(q).normalize()
      this.normals.push(this.dir.x, this.dir.y, this.dir.z)
      const shade = active ? 1 : Math.min(1.13,.915+Math.min(.1,this.p[this.p.length-2]*.18)+this.dir.y*.081+b*.14)
      this.c.push(col.r*shade, col.g*shade, col.b*shade)
      this.light.push(active)
      this.surfaces.push(finish)
      const X=this.p.at(-3), Y=this.p.at(-2), Z=this.p.at(-1)
      const nx=Math.abs(this.dir.x), ny=Math.abs(this.dir.y), nz=Math.abs(this.dir.z)
      const freq=finish===1?1.13:finish===3?.72:1.34
      if(g.index && g!==unit) {
        this.uv.push(g.attributes.uv.getX(j)*Math.max(.45,w*6)*freq,g.attributes.uv.getY(j)*h*freq)
      } else if(ny>nx&&ny>nz) this.uv.push(X*freq,Z*freq)
      else this.uv.push((nx>nz?Z:X)*freq,Y*freq)
    }
    if (g.index) for (let j = 0; j < g.index.count; j++) this.i.push(start + g.index.getX(j))
    else for (let j = 0; j < position.count; j++) this.i.push(start + j)
  }
  box(x, y, z, w, h, d, color, ry, rx, rz) {
    this.add(unit, x, y, z, w, h, d, color, ry, rx, rz)
  }
  ring(x,y,z,r,t,color,rx=PI/2,ry=0,n=16) {
    const width = Math.round(t/r*100)/100, key = n+'/'+width
    if (!rings.has(key)) rings.set(key,new THREE.TorusGeometry(1,width,6,n))
    this.add(rings.get(key),x,y,z,r,r,r,color,ry,rx)
  }
  poly(x, y, z, w, h, d, color, ry, rx, rz) {
    this.add(stone, x, y, z, w, h, d, color, ry, rx, rz)
  }
  cylinder(x, y, z, r, h, color, n = 8, taper = 1, rx = 0) {
    this.add(drum(n, taper), x, y, z, r, h, r, color, 0, rx)
  }
  rod(x, y, z, x2, y2, z2, radius, color, n = 5, taper = 1) {
    this.dir.set(x2-x, y2-y, z2-z)
    const h = this.dir.length()
    if (h > 0.001) this.add(drum(n, taper, n<=5&&radius<.06), (x+x2)/2, (y+y2)/2, (z+z2)/2, radius, h, radius, color, null)
  }
  mesh(parent, name, shadows = true) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('hot', new THREE.Float32BufferAttribute(this.light,1))
    g.setAttribute('finish', new THREE.Float32BufferAttribute(this.surfaces,1))
    g.setIndex(this.i)
    g.computeBoundingSphere()
    const mesh = new THREE.Mesh(g, this.kit.material)
    mesh.name = name
    mesh.castShadow = shadows
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
}
