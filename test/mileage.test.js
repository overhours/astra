import test from 'node:test'
import assert from 'node:assert/strict'
import {Mileage,METERS_PER_COIN} from '../src/mileage.js'

test('one coin per stretch of road, each paid once',()=>{
 const m=new Mileage(),r={distance:0}
 assert.equal(m.update(r),0)
 r.distance=METERS_PER_COIN-.01
 assert.equal(m.update(r),0)
 r.distance=METERS_PER_COIN
 assert.equal(m.update(r),1)
 assert.equal(m.update(r),0)
 r.distance=METERS_PER_COIN*3.5
 assert.equal(m.update(r),2)
 assert.equal(m.earned,3)
 m.reset();r.distance=0
 assert.equal(m.update(r),0)
 assert.equal(m.earned,0)
})
