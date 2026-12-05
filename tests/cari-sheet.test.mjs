import test from 'node:test';import assert from 'node:assert/strict';import {addEntry,summary,partnerSheet} from '../src/cari-domain.js';
test('commission cheques reduce seller balance on settlement; partner payments require an explicit entry',()=>{
 const make=id=>({id,history:[],entries:[],terms:{sale:4000000000,commission:440000000,mode:'manual',saleShares:true,partners:[{id:'self',name:'Ben',weight:8},{id:id+'y',name:'Y',weight:2},{id:id+'z',name:'Z',weight:1}]}});
 let d=make('x');for(let i=0;i<2;i++)d=addEntry(d,{type:'receipt',method:'cheque',amount:50000000,date:'2026-01-01',due:'2026-02-01'});
 assert.equal(summary(d).remaining,440000000);assert.equal(partnerSheet([d],'y').allocated,0);d=addEntry(d,{type:'settled',date:'2026-02-01',target:d.entries[0].id});assert.equal(summary(d).remaining,390000000);assert.equal(partnerSheet([d],'y').paid,0);
 d=addEntry(d,{type:'payout',person:'xy',source:d.entries[0].id,amount:5000000,date:'2026-02-02'});
 const sheet=partnerSheet([d,make('a')],' Y ');assert.equal(sheet.rows.length,2);assert.equal(sheet.expected,160000000);assert.equal(sheet.paid,5000000);assert.equal(sheet.transfer,sheet.allocated-5000000);assert.equal(partnerSheet([d],'Z').paid,0);
});