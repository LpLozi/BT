import test from 'node:test';
import assert from 'node:assert/strict';
import {addEntry,summary,split,updateDeal,amount,normalizeCari} from '../src/cari-domain.js';
import {normalizeData,defaultData,allTransactions,accountStats,next30DaysObligations} from '../src/domain.js';
import {parseBackup,encryptPayload,decryptPayload} from '../src/storage.js';
const date='2026-01-01';
const deal=()=>({id:'deal',title:'Test iş',seller:'Satıcı',customer:'Müşteri',history:[],entries:[],terms:{sale:100000000,commission:5000000,mode:'collection',partners:[{id:'self',name:'Ben',weight:6000},{id:'partner',name:'Ortak',weight:4000}]}});
const entry=(d,type,values={})=>addEntry(d,{type,date,...values});
test('20,000 commission splits 12,000 / 8,000; 5,000 payout leaves 3,000 owed',()=>{
 let d=entry(deal(),'customer',{amount:40000000});d=entry(d,'receipt',{amount:2000000});
 let s=summary(d);assert.equal(s.earned,2000000);assert.equal(s.due,0);assert.equal(s.people[0].allocated,1200000);assert.equal(s.people[1].allocated,800000);
 d=entry(d,'payout',{amount:500000,person:'partner'});s=summary(d);assert.equal(s.people[1].transfer,300000);assert.equal(s.people[0].expected,3000000);assert.equal(s.people[1].expected,2000000);assert.equal(s.remaining,3000000);
});
test('cheque delivery does not accrue commission; clearing does and cannot repeat',()=>{
 let d=entry(deal(),'cheque',{amount:20000000,due:'2026-02-01'});const target=d.entries[0].id;
 assert.equal(summary(d).earned,0);assert.equal(summary(d).cheques.length,1);
 d=entry(d,'clear',{target});assert.equal(summary(d).earned,1000000);assert.equal(summary(d).cheques.length,0);
 assert.throws(()=>entry(d,'clear',{target}));assert.throws(()=>entry(d,'reversal',{target,note:'Hata'}));
 d=entry(d,'reversal',{target:d.entries[1].id,note:'Tahsilat hatası'});assert.equal(summary(d).earned,0);assert.equal(summary(d).cheques.length,1);
});
test('manual entitlement supports future due dates',()=>{
 let d=deal();d.terms.mode='manual';d=entry(d,'customer',{amount:40000000});assert.equal(summary(d).earned,0);
 d=entry(d,'entitlement',{amount:1000000,date:'2099-01-01'});assert.equal(summary(d,'2026-01-02').earned,0);assert.equal(summary(d,'2099-01-01').earned,1000000);
});
test('irregular instalments accrue exact total; one-person deals work',()=>{
 let d=deal();d.terms={...d.terms,sale:3,commission:2,partners:[{id:'self',name:'Ben',weight:10000}]};
 for(let i=0;i<3;i++)d=entry(d,'customer',{amount:1});assert.equal(summary(d).earned,2);assert.throws(()=>entry(d,'customer',{amount:1}));
});
test('changing partners preserves prior receipt allocations and former payees',()=>{
 let d=entry(deal(),'receipt',{amount:2000000});
 d=updateDeal(d,{title:d.title,seller:d.seller,customer:d.customer,terms:{...d.terms,partners:[{id:'self',name:'Ben',weight:10000}]}});
 d=entry(d,'receipt',{amount:1000000});assert.equal(summary(d).people.find(p=>p.id==='partner').allocated,800000);assert.equal(summary(d).people[0].allocated,2200000);
 d=entry(d,'payout',{person:'partner',amount:800000});assert.equal(summary(d).people.find(p=>p.id==='partner').transfer,0);
});
test('adjustments and reversals preserve audit trail and expose overpayments',()=>{
 let d=entry(deal(),'receipt',{amount:2000000});d=entry(d,'payout',{person:'partner',amount:800000});
 d=entry(d,'reversal',{target:d.entries[0].id,note:'Yanlış tahsilat'});assert.equal(summary(d).received,0);assert.equal(summary(d).people[1].transfer,-800000);assert.equal(d.entries.length,3);
 d=entry(d,'adjustment',{saleDelta:-10000000,commissionDelta:-500000,earned:-100000,note:'Kısmi iade'});
 const s=summary(d);assert.equal(s.sale,90000000);assert.equal(s.commission,4500000);assert.equal(s.people[1].expected,1800000);
 assert.throws(()=>entry(d,'adjustment',{saleDelta:0,commissionDelta:0,earned:0,note:''}));
});
test('kurus allocations sum to receipt, including large values',()=>{
 for(const n of [1,2,3,7,12345678901234]){const rows=split(n,[{id:'self',weight:3333},{id:'a',weight:3333},{id:'b',weight:3334}]);assert.equal(rows.reduce((s,p)=>s+p.amount,0),n)}
 assert.equal(amount('20000,50'),2000050);assert.throws(()=>amount('20.000'));assert.throws(()=>amount('-1'));assert.throws(()=>amount('NaN'));
});
test('cari is isolated from budget transactions, account totals and obligations',()=>{
 const d=entry(deal(),'receipt',{amount:2000000});const bt=normalizeData({...defaultData,cari:{version:1,deals:[d]}});
 assert.deepEqual(allTransactions(bt),[]);assert.deepEqual(next30DaysObligations(bt),[]);assert.ok(accountStats(bt,[]).every(a=>a.net===0));
 assert.deepEqual(parseBackup(JSON.stringify(defaultData),undefined,bt.cari).cari,bt.cari);assert.deepEqual(normalizeData(bt).cari,bt.cari);
});
test('encrypted round trip includes cari; invalid imported allocations rejected',async()=>{
 const cari={version:1,deals:[entry(deal(),'receipt',{amount:2000000})]};const data={...defaultData,cari};
 assert.deepEqual((await decryptPayload(await encryptPayload(data,'12345678'),'12345678')).cari,cari);
 const bad=structuredClone(cari);bad.deals[0].entries[0].allocations[0].amount++;assert.throws(()=>normalizeCari(bad));
});
test('new deal has clean history; recorded financial terms cannot be overwritten',()=>{
 const d=deal();const created=updateDeal({id:'new',entries:[],history:[]},{title:d.title,seller:d.seller,customer:d.customer,terms:d.terms});assert.deepEqual(created.history,[]);
 const paid=entry(d,'receipt',{amount:10000});assert.throws(()=>updateDeal(paid,{title:d.title,seller:d.seller,customer:d.customer,terms:{...d.terms,sale:99}}));
});
