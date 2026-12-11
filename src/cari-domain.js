// Cari uses integer kurus and an append-only ledger. It never creates BT transactions.
export const emptyCari = {version: 1, deals: []};
export const id = () => crypto.randomUUID();
export const day = () => new Date().toLocaleDateString('sv-SE');
export const money = cents => (cents / 100).toLocaleString('tr-TR', {style:'currency', currency:'TRY'});
export function amount(value) {
  const s = String(value).trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) throw Error('Tutarı 20000 veya 20000,50 biçiminde girin.');
  const n = Math.round(Number(s) * 100);
  if (!Number.isSafeInteger(n) || n <= 0 || n > 1e14) throw Error('Geçerli, sıfırdan büyük bir tutar girin.');
  return n;
}
export function rate(value) {
  const n = amount(value);
  if (n > 10000) throw Error('Oran %100 üzerinde olamaz.');
  return n;
}
export function validDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
}
const total = (rows, key = 'amount') => rows.reduce((s,e) => s + (e[key] || 0), 0);
const ratio = (a,b,c) => Number((BigInt(a)*BigInt(b)*2n+BigInt(c))/(2n*BigInt(c)));
export function split(cents, partners) {
  const sign = cents < 0 ? -1 : 1, n = Math.abs(cents);
  const units = BigInt(total(partners,'weight'));
  const rows = partners.map(p => ({id:p.id, amount:Number(BigInt(n)*BigInt(p.weight)/units), remainder:Number(BigInt(n)*BigInt(p.weight)%units)}));
  let remaining = n - total(rows);
  for (const row of [...rows].sort((a,b)=>b.remainder-a.remainder)) {if (remaining-- <= 0) break; row.amount++;}
  return rows.map(p=>({id:p.id, amount:p.amount*sign}));
}
export function validateTerms(t) {
  if (!Number.isSafeInteger(t.sale) || t.sale <= 0 || !Number.isSafeInteger(t.commission) || t.commission <= 0 || t.commission > t.sale) throw Error('İş bedeli ve komisyon tutarını kontrol edin.');
  if (!['collection','manual'].includes(t.mode)) throw Error('Komisyon ödeme düzenini seçin.');
  if (!Array.isArray(t.partners) || !t.partners.length || t.partners[0].id !== 'self' || new Set(t.partners.map(p=>p.id)).size !== t.partners.length || t.partners.some(p=>!p.name?.trim() || !Number.isInteger(p.weight) || p.weight <= 0) || (!t.saleShares && total(t.partners,'weight') !== 10000)) throw Error('Paylar toplamı %100 olmalı; her kişinin adı ve pozitif payı olmalı.');
  return t;
}
export function activeEntries(deal) {
  const reversed = new Set(deal.entries.filter(e=>e.type==='reversal').map(e=>e.target));
  return deal.entries.filter(e=>e.type!=='reversal' && !reversed.has(e.id));
}
export function payoutSources(deal,on=day()) {
  const active=activeEntries(deal);
  const cleared=new Set(active.filter(e=>e.type==='settled' && e.date<=on).map(e=>e.target));
  return active.filter(e=>e.type==='receipt' && e.date<=on && (e.method!=='cheque'||cleared.has(e.id)));
}
export function summary(deal, on = day()) {
  const entries = activeEntries(deal), terms = deal.terms;
  const sale = terms.sale + total(entries.filter(e=>e.type==='adjustment'),'saleDelta');
  const commission = terms.commission + total(entries.filter(e=>e.type==='adjustment'),'commissionDelta');
  const collected = total(entries.filter(e=>e.type==='customer'||e.type==='clear'));
  const settled = new Set(entries.filter(e=>e.type==='settled' && e.date<=on).map(e=>e.target));
  const receipts = entries.filter(e=>e.type==='receipt' && e.date<=on && (e.method!=='cheque'||settled.has(e.id)));
  const received = total(receipts);
  const earned = total(entries.filter(e=>e.date<=on && ['customer','clear','entitlement','adjustment'].includes(e.type)),'earned');
  const frozenIds=new Set(terms.fixedReceipts||[]);
  const frozen=entries.filter(e=>e.type==='receipt' && frozenIds.has(e.id));
  const expected = split(terms.commission-total(frozen), terms.partners);
  const partnerIds = new Set(terms.partners.map(p=>p.id));
  for (const e of entries) if(e.type==='payout')partnerIds.add(e.person);
  for (const e of entries) for (const a of e.allocations||[]) partnerIds.add(a.id);
  const people = [...partnerIds].map(pid=>{
    const person=terms.partners.find(p=>p.id===pid) || deal.history.flatMap(h=>h.terms.partners).find(p=>p.id===pid);
    const allocated=receipts.reduce((s,e)=>s+(e.allocations.find(a=>a.id===pid)?.amount||0),0);
    const adjustments=entries.filter(e=>e.type==='adjustment').reduce((s,e)=>s+(e.allocations?.find(a=>a.id===pid)?.amount||0),0);
    const paid=total(entries.filter(e=>e.type==='payout'&&e.person===pid));
    const preserved=frozen.reduce((sum,r)=>sum+(r.allocations.find(a=>a.id===pid)?.amount||0),0);
    return {...person, expected:preserved+(expected.find(p=>p.id===pid)?.amount||0)+adjustments, allocated, paid, transfer:allocated-paid};
  });
  const cheques=entries.filter(e=>e.type==='cheque'&&!entries.some(c=>c.type==='clear'&&c.target===e.id));
  const retained = received - total(entries.filter(e=>e.type==='payout' && e.date<=on));
  return {sale,commission,collected,received,retained,earned,due:earned-received,remaining:commission-received,people,cheques};
}
export function addEntry(deal, input) {
  if (deal.archived) throw Error('Önce işi yeniden açın.');
  if (!validDate(input.date)) throw Error('Geçerli bir tarih girin.');
  const e={...input,id:id(),createdAt:new Date().toISOString()}, s=summary(deal), active=activeEntries(deal);
  if (['customer','cheque','receipt','payout','entitlement'].includes(e.type) && (!Number.isSafeInteger(e.amount)||e.amount<=0)) throw Error('Geçerli bir tutar girin.');
  if (['customer','receipt','payout','clear'].includes(e.type) && e.date>day()) throw Error('Gerçekleşmiş ödeme için ileri tarih kullanılamaz.');
  if (e.type==='cheque' && (!validDate(e.due)||e.due<e.date)) throw Error('Çekin vadesini kontrol edin.');
  if (e.type==='clear') {
    const cheque=s.cheques.find(c=>c.id===e.target);
    if (!cheque) throw Error('Çek bulunamadı veya zaten tahsil edildi.');
    if (e.date<cheque.date) throw Error('Tahsil tarihi çek kayıt tarihinden önce olamaz.');
    e.amount=cheque.amount;
  }
  if (e.type==='customer'||e.type==='clear') {
    if (s.collected+e.amount>s.sale) throw Error('Müşteri tahsilatı iş bedelini aşıyor. Önce bedel düzeltmesi girin.');
    e.earned=deal.terms.mode==='collection' ? ratio(s.collected+e.amount,s.commission,s.sale)-ratio(s.collected,s.commission,s.sale) : 0;
  }
  if (e.type==='entitlement') e.earned=e.amount;
  if(e.type==='receipt'&&e.method==='cheque'&&!validDate(e.due))throw Error('Çek vadesini girin.');
  if(e.type==='payout'&&e.source){
    const source=payoutSources(deal,e.date).find(r=>r.id===e.source);
    if(!source)throw Error('Ödeme kaynağı bu tarihte tahsil edilmiş olmalı.');
    if(!source||source.amount-total(active.filter(r=>r.type==='payout'&&r.source===e.source))<e.amount)throw Error('Tutar seçilen çek veya ödemenin kalanını aşıyor.');
  }
  if (e.type==='receipt') e.allocations=split(e.amount,deal.terms.partners);
  if (e.type==='payout' && (e.person==='self'||!s.people.some(p=>p.id===e.person))) throw Error('Ödeme yapılacak ortağı seçin.');
  if (e.type==='adjustment') {
    if (!e.note?.trim()) throw Error('Düzeltmenin nedenini yazın.');
    for (const key of ['saleDelta','commissionDelta','earned']) if (!Number.isSafeInteger(e[key])) throw Error('Düzeltme tutarını kontrol edin.');
    if(s.sale+e.saleDelta<=0 || s.commission+e.commissionDelta<0 || s.commission+e.commissionDelta>s.sale+e.saleDelta) throw Error('Düzeltilmiş iş bedeli ve komisyon geçersiz.');
    e.allocations=split(e.commissionDelta,deal.terms.partners);
  }
  if(e.type==='settled'){
    const cheque=active.find(x=>x.id===e.target&&x.type==='receipt'&&x.method==='cheque');
    if(!cheque||e.date<cheque.date||e.date>day()||active.some(x=>x.type==='settled'&&x.target===e.target))throw Error('Çek veya tahsil tarihi geçersiz; çek zaten tahsil edilmiş olabilir.');
  }
  if (e.type==='reversal') {
    const target=active.find(x=>x.id===e.target);
    if (!target || !e.note?.trim()) throw Error('Geri alınacak hareket ve açıklama gerekli.');
    if(active.some(x=>x.type==='settled'&&x.target===e.target))throw Error('Önce çek tahsil durumunu geri alın.');
    if(target.type==='settled'&&active.some(r=>r.type==='payout'&&r.source===target.target))throw Error('Önce bu çekten yapılan ortak ödemesini geri alın.');
    if(target.type==='receipt'&&active.some(r=>r.type==='payout'&&r.source===target.id))throw Error('Önce bu kaynağa bağlı ortak ödemesini geri alın.');
    if (target.type==='cheque'&&active.some(x=>x.type==='clear'&&x.target===target.id)) throw Error('Önce çekin tahsil kaydını geri alın.');
  }
  if (!['customer','cheque','clear','receipt','payout','entitlement','adjustment','reversal','settled'].includes(e.type)) throw Error('Geçersiz hareket türü.');
  return {...deal,entries:[...deal.entries,e]};
}
export function updateDeal(deal, patch, scope='future') {
  validateTerms(patch.terms);
  if(!patch.title?.trim()||!patch.seller?.trim()||!patch.customer?.trim()) throw Error('İş adı, satıcı ve müşteri gerekli.');
  if(deal.entries.length && (patch.terms.sale!==deal.terms.sale || patch.terms.commission!==deal.terms.commission)) throw Error('Hareket bulunan işte bedelleri Düzeltme bölümünden değiştirin.');
  const signature=ps=>ps.map(p=>p.id+':'+(p.weight/total(ps,'weight')).toFixed(12)).sort().join('|');
  const changed=deal.terms && signature(deal.terms.partners)!==signature(patch.terms.partners);
  const fixedReceipts=changed?(scope==='future'?activeEntries(deal).filter(e=>e.type==='receipt').map(e=>e.id):[]):deal.terms?.fixedReceipts||[];
  patch={...patch,terms:{...patch.terms,fixedReceipts}};
  return {...deal,...patch,history:deal.terms?[...deal.history,{at:new Date().toISOString(),terms:deal.terms}]:[],entries:deal.entries};
}
export function normalizeCari(raw) {
  if (raw==null) return emptyCari;
  if(raw.version!==1 || !Array.isArray(raw.deals)) throw Error('Cari verisi okunamadı; kayıtlar korundu.');
  const ids=new Set();
  for(const d of raw.deals) {
    if(!d.id||ids.has(d.id)||!d.title||!d.seller||!d.customer||!Array.isArray(d.entries)||!Array.isArray(d.history)) throw Error('Cari iş kaydı geçersiz.');
    ids.add(d.id); validateTerms(d.terms);
    for(const h of d.history) {if(!h?.terms)throw Error('Cari anlaşma geçmişi geçersiz.');validateTerms(h.terms);}
    const entryIds=new Set();
    for(const e of d.entries) {
      if(!e.id||entryIds.has(e.id)||!validDate(e.date)||!['customer','cheque','clear','receipt','payout','entitlement','adjustment','reversal','settled'].includes(e.type)) throw Error('Cari hareket kaydı geçersiz.');
      entryIds.add(e.id);
      if(['customer','clear','entitlement','adjustment'].includes(e.type)&&!Number.isSafeInteger(e.earned)) throw Error('Cari hakediş tutarı geçersiz.');
      if(e.type==='adjustment'&&(!Number.isSafeInteger(e.saleDelta)||!Number.isSafeInteger(e.commissionDelta)||!e.note?.trim()))throw Error('Cari düzeltmesi geçersiz.');
      if(e.type==='cheque'&&(!validDate(e.due)||e.due<e.date))throw Error('Cari çek vadesi geçersiz.');
      if(['clear','reversal','settled'].includes(e.type)&&(!e.target||!d.entries.some(x=>x.id===e.target&&x.id!==e.id)))throw Error('Cari hareket bağlantısı geçersiz.');
      if(['customer','cheque','clear','receipt','payout','entitlement'].includes(e.type)&&(!Number.isSafeInteger(e.amount)||e.amount<=0)) throw Error('Cari hareket tutarı geçersiz.');
      if(['receipt','adjustment'].includes(e.type)&&(!Array.isArray(e.allocations)||e.allocations.some(a=>!a.id||!Number.isSafeInteger(a.amount))||total(e.allocations)!==(e.type==='receipt'?e.amount:e.commissionDelta))) throw Error('Cari pay dağılımı geçersiz.');
    }
  }
  return raw;
}

export const personKey=name=>String(name).trim().replace(/\s+/g,' ').toLocaleLowerCase('tr-TR');
export const contactKey=p=>p.contactId||'legacy:'+personKey(p.name);
export function contacts(deals){
  const byId=new Map();
  for(const d of deals)for(const p of [...d.history.flatMap(h=>h.terms.partners),...d.terms.partners]){
    if(p.id==='self')continue;
    const key=contactKey(p);
    if(!byId.has(key))byId.set(key,{key,name:p.name,context:d.seller+' → '+d.customer});
  }
  return [...byId.values()].sort((a,b)=>a.name.localeCompare(b.name,'tr'));
}
export function partnerSheet(deals,name){
  const sheet={expected:0,allocated:0,paid:0,transfer:0,rows:[]};
  for(const deal of deals){
    const people=summary(deal).people.filter(p=>p.id!=='self'&&contactKey(p)===(/^(contact:|legacy:)/.test(name)?name:'legacy:'+personKey(name)));
    if(!people.length)continue;
    const row={deal};
    for(const key of ['expected','allocated','paid','transfer']){
      row[key]=people.reduce((sum,p)=>sum+p[key],0);
      sheet[key]+=row[key];
    }
    sheet.rows.push(row);
  }
  return sheet;
}
