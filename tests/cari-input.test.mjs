import test from 'node:test';
import assert from 'node:assert/strict';
import {formatLira,ungroupLira} from '../src/cari-input.js';
import {amount,rate,split} from '../src/cari-domain.js';
test('Turkish lira typing and sale commission',()=>{
 for(const [raw,display] of [['20000000','20.000.000'],['20000,','20.000,'],['-12345,05','-12.345,05'],['','']]){assert.equal(formatLira(raw),display);assert.equal(ungroupLira(display),raw)}
 const commission=amount(ungroupLira('20.000.000'))*rate('10')/10000;
 assert.equal(commission,200000000);assert.deepEqual(split(commission,[{id:'self',weight:6000},{id:'p',weight:4000}]).map(p=>p.amount),[120000000,80000000]);
});
