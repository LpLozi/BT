import {saleRateLabel,totalRate,remainingRate,saleShares} from './cari-shares.js';
import {formatLira, ungroupLira} from './cari-input.js';
import React,{useEffect,useRef,useState} from 'react';
import {contacts,contactKey,payoutSources,partnerSheet,personKey,emptyCari,id,day,money,amount,rate,summary,addEntry,updateDeal,validateTerms,activeEntries} from './cari-domain.js';
import './cari.css';

const labels={settled:'Çek tahsil edildi',commissionCheque:'Komisyona çek aldım',customer:'Müşteri ödemesi',cheque:'Çek alındı',clear:'Çek tahsil edildi',receipt:'Komisyon aldım',payout:'Ortağa ödeme',entitlement:'Komisyon hakedişi',adjustment:'Düzeltme',reversal:'Hareket geri alındı'};
const textMatch=(s,q)=>s.toLocaleLowerCase('tr-TR').includes(q.toLocaleLowerCase('tr-TR'));
const dateLabel=s=>s.split('-').reverse().join('.');
function LiraInput({value,onValue,...props}) {
  function edit(event) {
    const input=event.currentTarget, typed=input.value, pos=input.selectionStart ?? typed.length;
    const raw=ungroupLira(typed);
    if(!/^-?\d*(,\d{0,2})?$/.test(raw)) return;
    const before=ungroupLira(typed.slice(0,pos)).length;
    const formatted=formatLira(raw);
    let caret=0, seen=0;
    while(caret<formatted.length && seen<before) if(formatted[caret++]!=='.') seen++;
    input.value=formatted;
    input.setSelectionRange(caret,caret);
    onValue(raw);
  }
  return <input {...props} inputMode="decimal" value={formatLira(value)} onChange={edit}/>;
}
function commissionPreview(f) {
  try {return f.method==='rate'?money(Math.round(amount(f.sale)*rate(f.commission)/10000)):null} catch{return null}
}
function Field({label,children}) {return <label className="cariField"><span>{label}</span>{children}</label>}
function Stat({label,value}) {return <div className="cariStat"><span>{label}</span><strong>{money(value)}</strong></div>}
export default function Cari({state=emptyCari,setState,onExit}) {
  const [seller,setSeller]=useState(''),[partner,setPartner]=useState(''),[selected,select]=useState(null),[form,setForm]=useState(''),[section,sectionTo]=useState('Satıcılar'),[query,search]=useState('');
  const deals=state.deals, current=deals.find(d=>d.id===selected);
  const names=contacts(deals);
  const contactLabel=k=>{const p=names.find(n=>n.key===k);return p?(names.some(n=>n.key!==k&&personKey(n.name)===personKey(p.name))?p.name+' · '+p.context+' · '+p.key.slice(-5):p.name):''};
  const routes=useRef(new Map()), seq=useRef(0);
  const apply=r=>{setSeller(r.s);setPartner(r.p);select(r.job);setForm(r.form);sectionTo(r.section);search(r.q);window.scrollTo(0,0)};
  const snapshot=()=>({s:seller,p:partner,job:selected,form,section,q:query});
  useEffect(()=>{
    routes.current.set(0,snapshot());history.replaceState({...history.state,cariPage:0},'');
    const pop=e=>{const r=routes.current.get(e.state?.cariPage);if(r)apply(r);else onExit()};
    window.addEventListener('popstate',pop);return ()=>window.removeEventListener('popstate',pop);
  },[]);
  function navigate(r,replace=false){
    routes.current.set(history.state?.cariPage,snapshot());
    const key=++seq.current;routes.current.set(key,r);
    history[replace?'replaceState':'pushState']({...history.state,cariPage:key},'');apply(r);
  }
  const go=(s='',p='',job=null)=>navigate({s,p,job,form:'',section,q:''});
  const openForm=form=>navigate({...snapshot(),form});
  const back=()=>history.state?.cariPage?history.back():onExit();
  function removeJob(job){
    setState(s=>({...s,deals:s.deals.filter(d=>d.id!==job.id)}));
    const remaining=deals.filter(d=>d.id!==job.id);
    const keepPartner=partner && partnerSheet(remaining,partner).rows.length;
    const keepSeller=!partner && remaining.some(d=>personKey(d.seller)===personKey(job.seller));
    navigate({s:keepSeller?job.seller:'',p:keepPartner?partner:'',job:null,form:'',section,q:''},true);
  }
  function save(job){
    setState(s=>({...s,deals:s.deals.some(d=>d.id===job.id)?s.deals.map(d=>d.id===job.id?job:d):[job,...s.deals]}));
    if(form==='edit'){back();return}
    if(form==='new')navigate({s:job.seller,p:'',job:job.id,form:'',section,q:''},true);
  }
  const searchable=v=>textMatch(v,query.trim());
  const directory=section==='Satıcılar'?deals.map(d=>d.seller):names.map(p=>p.key);
  const entries=[...new Map(directory.map(n=>[personKey(n),n])).values()].sort((a,b)=>a.localeCompare(b,'tr'));
  const row=(key,title,sub,click)=><button key={key} className="cariListItem" onClick={click}><b>{title}</b><small>{sub}</small></button>;
  const report=partner?partnerSheet(deals,partner):null;
  return <main className="cari"><header className="cariHeading"><div><small>CARİ DEFTERİ</small><h1>{form==='new'?'Yeni iş':current?.title||contactLabel(partner)||seller||'Cari'}</h1></div>
  <button type="button" onClick={back}>← Geri</button>
  {!partner&&!current&&!form&&<button className="primary" onClick={()=>openForm('new')}>＋ Yeni iş</button>}</header>
  {form?<DealForm initial={form==='edit'?current:null} defaultSeller={seller} names={names} deals={deals} save={save} close={back}/>:current?<Deal remove={removeJob} deal={current} save={save} edit={()=>openForm('edit')} key={current.id}/>:<>
  {!seller&&!partner&&<div className="seg">{['Satıcılar','Ortaklar'].map(s=><button key={s} className={section===s?'on':''} onClick={()=>{sectionTo(s);search('')}}>{s}</button>)}</div>}
  <input aria-label="Cari içinde ara" placeholder={seller||partner?'Müşteri veya iş ara…':'İsim ara…'} value={query} onChange={e=>search(e.target.value)}/>
  {report&&<div className="cariStats">{[['Toplam ortaklık payı','expected'],['Fiilen ödenen','paid']].map(([label,key])=><Stat key={key} label={label} value={report[key]}/>)}</div>}
  <div className="sheetRows">{partner?report.rows.filter(r=>searchable(r.deal.title+' '+r.deal.customer+' '+r.deal.seller)).map(r=>row(r.deal.id,r.deal.seller+' → '+r.deal.customer+(r.deal.invoiceDate?' · '+dateLabel(r.deal.invoiceDate):''),'Pay '+money(r.expected)+' · Ödenen '+money(r.paid),()=>go(r.deal.seller,partner,r.deal.id))):seller?deals.filter(d=>personKey(d.seller)===personKey(seller)&&searchable(d.customer+' '+d.title)).map(d=>row(d.id,d.customer,d.archived?'Arşiv':d.invoiceDate?dateLabel(d.invoiceDate):'',()=>go(seller,'',d.id))):entries.filter(n=>searchable(section==='Satıcılar'?n:contactLabel(n))).map(n=>row(n,section==='Satıcılar'?n:contactLabel(n),section==='Satıcılar'?'Satıcı carisi':'Ortak carisi',()=>section==='Satıcılar'?go(n):go('',n)))}</div>
  {!entries.length&&!seller&&!partner&&<p>{section==='Ortaklar'?'Bir işe eklediğin ortak burada görünür.':'İlk satıcı yaprağını açmak için Yeni iş seç.'}</p>}</>}</main>
}
function DealForm({initial,deals,save,close,names,defaultSeller}) {
  const [f,setF]=useState(()=>({title:initial?.title||'',invoiceDate:initial?.invoiceDate||'',seller:initial?.seller||defaultSeller||'',customer:initial?.customer||'',payer:initial?.payer||'',description:initial?.description||'',sale:initial?String(initial.terms.sale/100).replace('.',','):'',commission:initial?String(initial.terms.commission/100).replace('.',','):'',method:initial?'fixed':'rate',mode:initial?.terms.mode||'collection',partners:initial?.terms.partners.map((p,i)=>({...p,contactId:i?contactKey(p):undefined,percent:i===0?'':saleRateLabel(100*initial.terms.commission/initial.terms.sale*p.weight/initial.terms.partners.reduce((s,x)=>s+x.weight,0))}))||[{id:'self',name:'Ben',percent:''}]}));
  const [error,setError]=useState('');const locked=!!initial?.entries.length;
  const change=(k,v)=>setF(x=>({...x,[k]:v}));
  const overall=totalRate(f);
  const [scope,setScope]=useState('future');
  const own=f.partners[0].percent || remainingRate(overall,f.partners);
  function submit(e) {e.preventDefault();setError('');try {
    const sale=amount(f.sale),commission=f.method==='rate'?Math.round(sale*rate(f.commission)/10000):amount(f.commission);
    const partners=f.partners.length===1?[{id:'self',name:f.partners[0].name.trim(),weight:1}]:saleShares(overall,f.partners.map((p,i)=>i===0?{...p,percent:own}:p));
    for(const p of partners.filter(p=>p.id!=='self')){const input=f.partners.find(x=>x.id===p.id);p.contactId=input.contactId||'contact:'+p.id;}
    if(new Set(partners.filter(p=>p.id!=='self').map(contactKey)).size!==partners.length-1)throw Error('Aynı ortak bu işte iki kez seçilmiş.');
    const terms=validateTerms({sale,commission,mode:'manual',partners,saleShares:true});
    const patch={invoiceDate:f.invoiceDate,title:initial?.title||f.seller.trim()+' → '+f.customer.trim(),seller:f.seller.trim(),customer:f.customer.trim(),payer:f.payer.trim()||f.seller.trim(),description:f.description.trim(),terms};
    const base=initial||{id:id(),entries:[],history:[],createdAt:new Date().toISOString(),archived:false};
    save(updateDeal(base,{...patch},scope));
  }catch(err){setError(err.message)}}
  return <form className="cariPanel" onSubmit={submit}><div className="cariHeading"><h2>{initial?'İşi düzenle':'Yeni iş'}</h2><button type="button" onClick={close}>Vazgeç</button></div>
    <div className="cariTwo"><Field label="Satıcı / işi veren"><input required list="cari-sellers" value={f.seller} onChange={e=>change('seller',e.target.value)}/><datalist id="cari-sellers">{[...new Set(deals.map(d=>d.seller))].map(s=><option key={s} value={s}/>)}</datalist></Field><Field label="Müşteri / işi alan"><input required list="cari-customers" value={f.customer} onChange={e=>change('customer',e.target.value)}/><datalist id="cari-customers">{[...new Set(deals.map(d=>d.customer))].map(s=><option key={s} value={s}/>)}</datalist></Field></div>
    <div className="cariTwo"><Field label="İş bedeli (TL)"><LiraInput required disabled={locked} value={f.sale} onValue={v=>change('sale',v)}/></Field><Field label="Toplam komisyon"><div className="cariInline">{f.method==='fixed'?<LiraInput required aria-label="Komisyon tutarı veya oranı" disabled={locked} value={f.commission} onValue={v=>change('commission',v)}/>:<input required aria-label="Komisyon tutarı veya oranı" inputMode="decimal" disabled={locked} value={f.commission} onChange={e=>change('commission',e.target.value)}/>}<select aria-label="Komisyon birimi" disabled={locked} value={f.method} onChange={e=>change('method',e.target.value)}><option value="fixed">TL</option><option value="rate">%</option></select></div></Field></div>
    {commissionPreview(f)&&<p>Satış üzerinden toplam komisyon: <strong>{commissionPreview(f)}</strong></p>}
    {locked&&<p className="cariHint">Bedel değişikliği için iş kartındaki Düzeltme işlemini kullan.</p>}
    <Field label="Fatura / sevk tarihi"><input type="date" value={f.invoiceDate} onChange={e=>change('invoiceDate',e.target.value)}/></Field>
    <div className="cariHeading"><h3>Komisyonun paylaşımı</h3><button type="button" onClick={()=>change('partners',[...f.partners,{id:id(),name:'',percent:''}])}>＋ Ortak</button></div>
    <p className="cariHint">Payları satış bedeli üzerinden gir. Toplam komisyon oranı: %{saleRateLabel(overall)||'—'}.</p>
    {f.partners.map((p,i)=><div className="cariPartnerEdit" key={p.id}><Field label={p.id==='self'?'Benim adım':'Ortak adı'}>{i>0&&<select aria-label="Kayıtlı ortak" value={p.contactId||''} onChange={e=>{const c=names.find(n=>n.key===e.target.value);change('partners',f.partners.map((x,j)=>j===i?{...x,id:initial?.terms.partners.some(old=>old.id===x.id)?id():x.id,contactId:c?.key,name:c?.name||''}:x))}}><option value="">Yeni kişi oluştur</option>{names.map(c=><option key={c.key} value={c.key}>{c.name} · {c.context} · {c.key.slice(-5)}</option>)}</select>}<input required readOnly={!!p.contactId} value={p.name} onChange={e=>change('partners',f.partners.map((x,j)=>j===i?{...x,name:e.target.value}:x))}/></Field><Field label="Satıştan pay (%)"><input required inputMode="decimal" value={i===0?own:p.percent} onChange={e=>change('partners',f.partners.map((x,j)=>j===i?{...x,percent:e.target.value}:x))}/></Field>{p.id!=='self'&&<button type="button" aria-label={`${p.name||'Ortak'} kaldır`} onClick={()=>change('partners',f.partners.filter(x=>x.id!==p.id))}>×</button>}</div>)}
    {locked&&<Field label="Oran değişikliği"><select value={scope} onChange={e=>setScope(e.target.value)}><option value="future">Bugünden itibaren — kayıtlı tahsilat ve çeklerin payını koru</option><option value="correction">İlk anlaşmayı düzelt — toplam hakkı yeni oranla hesapla</option></select></Field>}
    {error&&<p role="alert" className="cariError">{error}</p>}<button className="primary" type="submit">İşi kaydet</button>
  </form>;
}

function Deal({deal,save,edit,remove}) {
  const confirmation=useRef(null);
  const [action,setAction]=useState(null),[error,setError]=useState('');const s=summary(deal),active=activeEntries(deal),live=new Set(active.map(e=>e.id));
  function record(input){try{save(addEntry(deal,input));setAction(null);setError('')}catch(e){setError(e.message)}}
  return <article><dialog ref={confirmation} aria-labelledby="delete-deal-title" className="deleteDealDialog"><h2 id="delete-deal-title">İş tamamen silinsin mi?</h2><p><strong>{deal.seller} → {deal.customer}</strong>{deal.invoiceDate?' · '+dateLabel(deal.invoiceDate):''}</p><p>{deal.entries.length} hareket kaydı, bu işe ait çekler ve ortak payları kalıcı olarak silinecek. Ortak carileri yeniden hesaplanacak. Bu işlem geri alınamaz.</p><div className="cariInline"><button autoFocus onClick={()=>confirmation.current.close()}>Vazgeç</button><button className="deleteDealConfirm" onClick={()=>{confirmation.current.close();remove(deal)}}>Evet, işi tamamen sil</button></div></dialog><div className="cariHeading"><div><small>{deal.seller} → {deal.customer}</small><h2>{deal.title}</h2></div><div className="cariInline"><button onClick={edit}>Düzenle</button><button className="dangerGhost" onClick={()=>confirmation.current?.showModal()}>İşi sil</button><button onClick={()=>save({...deal,archived:!deal.archived})}>{deal.archived?'Yeniden aç':'Arşivle'}</button></div></div>
    <p className="cariHint">Komisyon / iş bedeli: %{(s.commission/s.sale*100).toLocaleString('tr-TR',{maximumFractionDigits:4})}</p>
    <div className="cariStats"><Stat label="İş bedeli" value={s.sale}/><Stat label="Toplam komisyon" value={s.commission}/><Stat label="Toplam tahsil edilen komisyon" value={s.received}/><Stat label="Kalan toplam komisyon" value={s.remaining}/></div>
    {deal.invoiceDate&&<p>Fatura / sevk: {dateLabel(deal.invoiceDate)}</p>}
    {active.some(e=>e.type==='entitlement')&&<Stat label="Vadesi gelmiş, tahsil edilmemiş komisyon" value={Math.max(0,s.due)}/>}
    {!deal.archived&&<div className="cariActions">{['receipt','commissionCheque','entitlement',...(s.people.length>1?['payout']:[]),'adjustment'].map(type=><button key={type} className={type==='receipt'?'primary':''} onClick={()=>{setError('');setAction({type})}}>＋ {labels[type]}</button>)}</div>}
    {action&&<EntryForm key={`${action.type}-${action.target||''}`} action={action} deal={deal} summary={s} submit={record} close={()=>{setAction(null);setError('')}} error={error}/>}
    {s.people.length>1&&<div className="cariShares">{s.people.map(p=><section key={p.id} className="cariShare"><h3>{p.id==='self'?`${p.name} · Benim payım`:p.name}</h3><Stat label="Anlaşılan pay" value={p.expected}/>{p.id==='self'?<Stat label="Bende kalan tahsilat" value={s.retained}/>:<Stat label="Ortağa ödenen" value={p.paid}/>}</section>)}</div>}

    <section className="cariPanel"><h3>Hareketler</h3>{!deal.entries.length&&<p className="cariHint">Henüz hareket yok. Yukarıdan ilk kaydını ekle.</p>}{[...deal.entries].reverse().map(e=><div key={e.id} className={`cariLedgerRow ${!live.has(e.id)&&e.type!=='reversal'?'cariReversed':''}`}><div><b>{e.type==='receipt'&&e.method==='cheque'?labels.commissionCheque:labels[e.type]}{e.type==='payout'?` · ${s.people.find(p=>p.id===e.person)?.name||'Ortak'}`:''}</b><small>{dateLabel(e.date)}{e.due?` · Vade ${dateLabel(e.due)}`:''}</small>{e.source&&<small>Kaynak: {receiptLabel(deal.entries.find(r=>r.id===e.source))}</small>}{e.note&&<p>{e.note}</p>}{!live.has(e.id)&&e.type!=='reversal'&&<small>Geri alındı</small>}{e.type==='adjustment'&&<small>İş: {money(e.saleDelta)} · Komisyon: {money(e.commissionDelta)} · Hakediş: {money(e.earned)}</small>}</div><div><b>{e.amount?money(e.amount):''}</b>{live.has(e.id)&&e.type==='receipt'&&e.method==='cheque'&&(active.some(x=>x.type==='settled'&&x.target===e.id)?<small>Tahsil edildi</small>:!deal.archived&&<button onClick={()=>{setError('');setAction({type:'settled',target:e.id})}}>Tahsil edildi</button>)}{live.has(e.id)&&!deal.archived&&<button onClick={()=>{setError('');setAction({type:'reversal',target:e.id})}}>Geri al</button>}</div></div>)}</section>
    {deal.history.length>0&&<details className="cariPanel"><summary>Anlaşma değişiklikleri</summary>{deal.history.filter(h=>h.terms).map((h,i)=><p key={i}>{new Date(h.at).toLocaleString('tr-TR')} — Önceki paylaşım: {h.terms.partners.map(p=>`${p.name} %${saleRateLabel(100*h.terms.commission/h.terms.sale*p.weight/h.terms.partners.reduce((s,x)=>s+x.weight,0))}`).join(', ')}</p>)}</details>}
  </article>;
}

function receiptLabel(e){return e?dateLabel(e.date)+' · '+money(e.amount)+' · '+(e.method==='cheque'?'Çek':'Ödeme')+(e.note?' · '+e.note:''):''}
function EntryForm({action,deal,summary:s,submit,close,error}) {
  const [f,setF]=useState({date:day(),amount:'',due:'',source:'',note:'',person:s.people.find(p=>p.id!=='self')?.id||'',saleDelta:'0',commissionDelta:'0',earned:'0'}),[localError,setLocalError]=useState('');
  const formRef=useRef(null);
  useEffect(()=>{formRef.current?.scrollIntoView({block:'start'});},[]);
  const type=action.type;const change=(k,v)=>setF(x=>({...x,[k]:v}));
  function signed(v){if(!v.trim()||Number(v.replace(',','.'))===0)return 0;return v.startsWith('-')?-amount(v.slice(1)):amount(v)}
  function go(e){e.preventDefault();setLocalError('');try{let input={type:type==='commissionCheque'?'receipt':type,date:f.date,note:f.note.trim()};if(['commissionCheque','customer','cheque','receipt','payout','entitlement'].includes(type))input.amount=amount(f.amount);if(type==='payout'){input.person=f.person;input.source=f.source}if(type==='commissionCheque'){input.method='cheque';input.due=f.due}if(type==='cheque')input.due=f.due;if(type==='settled'||type==='clear'||type==='reversal')input.target=action.target;if(type==='adjustment')for(const k of ['saleDelta','commissionDelta','earned'])input[k]=signed(f[k]);submit(input)}catch(err){setLocalError(err.message)}}
  return <form ref={formRef} className="cariEntry cariPanel" onSubmit={go}><div className="cariHeading"><h3>{labels[type]}</h3><button type="button" onClick={close}>Vazgeç</button></div>
    {type==='customer'&&<p className="cariHint">Müşterinin satıcıya yaptığı ödemeyi gir. {deal.terms.mode==='collection'?'İlgili komisyon hakedişi otomatik oluşacak.':'Komisyon hakedişini ayrıca girebilirsin.'}</p>}
    {type==='receipt'&&<p className="cariHint">Sana gerçekten ödenen komisyon. Ortağa yaptığın ödemeyi girdiğinde bu tutar sende kalan tahsilattan düşer.</p>}
    {type==='entitlement'&&<p className="cariHint">Sözleşme, vade veya hakediş nedeniyle ödenmesi gereken komisyon. </p>}
    {type==='cheque'&&<p className="cariHint">Çek teslimi tahsilat sayılmaz. Para ödendiğinde “Tahsil edildi” işlemini kullan.</p>}
    {type==='clear'&&<p className="cariHint">Çekin tamamı satıcının tahsilatına eklenecek.</p>}
    {type==='reversal'&&<p className="cariHint">Hareket hesaplardan çıkarılır, geçmişte açıklamasıyla korunur.</p>}
    {type==='payout'&&<Field label="Hangi çekten veya ödemeden?"><select value={f.source} onChange={e=>change('source',e.target.value)}><option value="">Kaynak belirtmeden</option>{payoutSources(deal,f.date).map(e=><option value={e.id} key={e.id}>{receiptLabel(e)}</option>)}</select></Field>}
    {type==='commissionCheque'&&<p>Her çek için ayrı kayıt gir. Çek, “Tahsil edildi” kaydını girdiğinde komisyon alacağından düşer.</p>}
    {type==='payout'&&<Field label="Ortak"><select value={f.person} onChange={e=>change('person',e.target.value)}>{s.people.filter(p=>p.id!=='self').map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>}
    <div className="cariTwo"><Field label={type==='entitlement'?'Hakediş / ödeme vadesi':'Tarih'}><input required type="date" value={f.date} onChange={e=>change('date',e.target.value)}/></Field>{['commissionCheque','customer','cheque','receipt','payout','entitlement'].includes(type)&&<Field label="Tutar (TL)"><LiraInput autoFocus required value={f.amount} onValue={v=>change('amount',v)} placeholder="20.000,00"/></Field>}</div>
    {type==='commissionCheque'&&<Field label="Çek vadesi"><input required type="date" value={f.due} onChange={e=>change('due',e.target.value)}/></Field>}
    {type==='adjustment'&&<><p className="cariHint">Artış için pozitif, azalış için eksi tutar gir. Örn. iade için -10000. Geçmiş tahsilatlar değişmez; hakediş düzeltmesini ayrıca belirt.</p>{[['saleDelta','İş bedeli değişimi (TL)'],['commissionDelta','Toplam komisyon değişimi (TL)'],['earned','Doğmuş hakediş değişimi (TL)']].map(([key,label])=><Field key={key} label={label}><LiraInput required value={f[key]} onValue={v=>change(key,v)}/></Field>)}</>}
    <Field label={['adjustment','reversal'].includes(type)?'Açıklama (zorunlu)':'Açıklama / dekont / çek bilgisi'}><input required={['adjustment','reversal'].includes(type)} value={f.note} onChange={e=>change('note',e.target.value)}/></Field>
    {(localError||error)&&<p role="alert" className="cariError">{localError||error}</p>}<button type="submit" className="primary">Kaydet</button>
  </form>;
}
