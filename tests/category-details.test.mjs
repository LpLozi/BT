import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeData,defaultData,allTransactions,categorySpend,detailSpend,makeInstallment} from '../src/domain.js';

test('legacy bills retain details, budget, history and trash across repeated loads',()=>{
  const base={id:'1',type:'gider',cat:'su',amount:100,date:'2026-12-01'};
  const old={...defaultData,cats:[...defaultData.cats,{id:'su',label:'Su',type:'gider'},{id:'egitim',label:'Eğitim',type:'gider'}],
    tx:[base,{...base,id:'2',cat:'egitim'}],recurring:[{...base,cat:'elektrik',start:base.date,count:1}],
    installments:[makeInstallment({...base,cat:'telefon',count:2})],trash:[{payload:base,deletedAt:new Date().toISOString()}],
    budgets:{su:200,elektrik:300},prefs:{lastExpenseCat:'su'}};
  const data=normalizeData(old);
  assert.deepEqual(normalizeData(data),data);
  assert.equal(data.budgets.fatura,500);
  assert.equal(data.prefs.lastExpenseCat,'fatura');
  assert.equal(data.trash[0].payload.detail,'Su');
  assert.equal(data.cats.find(c=>c.id==='egitim').archived,true);
  const list=allTransactions(data);
  assert.equal(new Map(categorySpend(list)).get('fatura'),300);
  assert.deepEqual(Object.fromEntries(detailSpend(list,'fatura')),{'Su':100,'Elektrik':100,'Telefon':100});
});

test('market breakdown includes custom and unspecified details',()=>{
  const row={type:'gider',cat:'market',amount:25};
  assert.deepEqual(detailSpend([row,{...row,detail:'Kahve'},{...row,detail:'Kahve'}],'market'),[['Kahve',50],['Detaysız',25]]);
});
