import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {bodyDamage} from '../src/damage.js'

function panel(){
 const dents=bodyDamage(),mesh=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial())
 dents.attach(mesh)
 const uniforms=material=>{
  const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader}
  material.onBeforeCompile(shader)
  return shader.uniforms
 }
 return {dents,body:uniforms(mesh.material),shadow:uniforms(mesh.customDepthMaterial)}
}
const forward=new T.Vector3(0,0,1)

test('scraping one panel deepens a single dent shared with its shadow until repair',()=>{
 const {dents,body,shadow}=panel()
 dents.hit(new T.Vector3(0,0,-2),forward,.5)
 const first=body.dentPush.value[0].w
 for(let i=0;i<20;i++)dents.hit(new T.Vector3(.1,0,-2),forward,.12)
 assert.equal(body.dentCount.value,1)
 assert.ok(body.dentPush.value[0].w>first)
 assert.equal(shadow.dentPush.value[0].w,.62)
 dents.clear()
 assert.equal(shadow.dentCount.value,0)
 dents.hit(new T.Vector3(1,0,0),new T.Vector3(-1,0,0),.5)
 assert.equal(body.dentPush.value[0].w,first)
 assert.equal(body.dentCentre.value[0].x,1)
})

test('a full panel history only trades its weakest dent for a harder hit',()=>{
 const {dents,body}=panel()
 const hit=(x,force)=>dents.hit(new T.Vector3(x,0,0),forward,force)
 const positions=()=>body.dentCentre.value.map(c=>c.x)
 for(let i=0;i<6;i++)hit(i,i===3?.5:1)
 hit(6,.1)
 assert.deepEqual(positions(),[0,1,2,3,4,5])
 hit(7,2)
 assert.equal(body.dentCount.value,6)
 assert.deepEqual(positions(),[0,1,2,7,4,5])
})
