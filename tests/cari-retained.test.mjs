import test from 'node:test';import assert from 'node:assert/strict';import {summary,addEntry} from '../src/cari-domain.js';
test('cash retained follows actual partner payments regardless of agreed shares',()=>{
 let d={history:[],entries:[],terms:{sale:100000000,commission:20000000,partners:[{id:'self',weight:3000,name:'Ben'},{id:'y',weight:5000,name:'Y'},{id:'z',weight:2000,name:'Z'}]}};
 const add=(type,fields)=>{d=addEntry(d,{type,date:'2026-01-01',...fields})};
 add('receipt',{amount:10000000});assert.equal(summary(d).retained,10000000);
 add('payout',{person:'y',amount:5000000});assert.equal(summary(d).retained,5000000);assert.equal(summary(d).people.find(p=>p.id==='z').paid,0);
 add('payout',{person:'z',amount:700000});assert.equal(summary(d).retained,4300000);
 add('reversal',{target:d.entries.at(-1).id,note:'Düzeltme'});assert.equal(summary(d).retained,5000000);
});