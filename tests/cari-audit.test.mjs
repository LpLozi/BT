import test from 'node:test';
import assert from 'node:assert/strict';
import {summary,addEntry,updateDeal,partnerSheet,payoutSources,contacts} from '../src/cari-domain.js';
const base=()=>({id:'one',title:'iş',seller:'Chat',customer:'X',entries:[],history:[],terms:{sale:100000,commission:10000,mode:'manual',saleShares:true,partners:[{id:'self',name:'Ben',weight:8},{id:'y',contactId:'contact:1',name:'Y',weight:2}]}});
const add=(d,type,fields,date='2026-01-01')=>addEntry(d,{type,date,...fields});
const change=(d,partners,scope)=>updateDeal(d,{...d,terms:{...d.terms,partners}},scope);
test('former partner advance remains visible and same name entities are distinct',()=>{
 let a=base();a=add(a,'payout',{amount:1000,person:'y'});a=change(a,[a.terms.partners[0]]);
 const b=base();b.terms.partners[1].contactId='contact:2';
 assert.equal(contacts([a,b]).length,2);assert.equal(partnerSheet([a,b],'contact:1').paid,1000);assert.equal(partnerSheet([a,b],'contact:2').paid,0);
});
test('payment source must already be collected on the payout date',()=>{
 let d=add(base(),'receipt',{method:'cheque',due:'2026-02-01',amount:5000});const source=d.entries[0].id;
 const payout={source,person:'y',amount:500};assert.throws(()=>add(d,'payout',payout));assert.equal(payoutSources(d).length,0);
 d=add(d,'settled',{target:source},'2026-02-01');assert.throws(()=>add(d,'payout',payout));d=add(d,'payout',payout,'2026-02-02');assert.throws(()=>add(d,'reversal',{target:d.entries[1].id,note:'hata'}));
});
test('future agreement preserves booked shares; original agreement correction revises total entitlement',()=>{
 let d=add(base(),'receipt',{amount:5000});const partners=d.terms.partners.map((p,i)=>({...p,weight:i?1:9}));
 assert.equal(summary(change(d,partners,'future')).people[1].expected,1500);
 assert.equal(summary(change(d,partners,'correction')).people[1].expected,1000);
});
