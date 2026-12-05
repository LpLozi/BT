import {saleRateLabel,totalRate,remainingRate,saleShares} from './cari-shares.js';
import {formatLira, ungroupLira} from './cari-input.js';
import React,{useEffect,useRef,useState} from 'react';
import {emptyCari,id,day,money,amount,rate,summary,addEntry,updateDeal,validateTerms,activeEntries} from './cari-domain.js';
import './cari.css';

const labels={customer:'Müşteri ödemesi',cheque:'Çek alındı',clear:'Çek tahsil edildi',receipt:'Komisyon tahsilatı',payout:'Ortağa ödeme',entitlement:'Komisyon hakedişi',adjustment:'Düzeltme',reversal:'Hareket geri alındı'};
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
export default function Cari({state=emptyCari,setState}) {
  const [query,setQuery]=useState(''),[seller,setSeller]=useState(''),[filter,setFilter]=useState('active'),[selected,setSelected]=useState(null),[editing,setEditing]=useState(false),[creating,setCreating]=useState(false);
  const deals=state.deals, current=deals.find(d=>d.id===selected);
  const detailRef=useRef(null);
  useEffect(()=>{if(selected&&window.innerWidth<=760)detailRef.current?.scrollIntoView({block:'start'});},[selected]);
  function saveDeal(deal) {setState(s=>({...s,deals:s.deals.some(d=>d.id===deal.id)?s.deals.map(d=>d.id===deal.id?deal:d):[deal,...s.deals]}));setSelected(deal.id);setEditing(false);setCreating(false)}
  const list=deals.filter(d=>{
    if(seller&&d.seller!==seller)return false;
    if(!textMatch(`${d.title} ${d.seller} ${d.customer} ${d.payer||''} ${d.description||''}`,query))return false;
    if(filter==='archived')return d.archived;
    if(d.archived)return false;
    if(filter==='due')return summary(d).due>0;
    if(filter==='cheque')return summary(d).cheques.length>0;
    if(filter==='partner')return summary(d).people.some(p=>p.id!=='self'&&p.transfer>0);
    return true;
  });
  return <main className="cari"><header className="cariTitle"><div><small>ÖZEL CARİ DEFTERİ</small><h1>Cari</h1><p>İşi bul, kartı aç, kaydını gir.</p></div><button className="primary" onClick={()=>{setCreating(true);setEditing(false);setSelected(null)}}>＋ Yeni iş</button></header>
    <div className="cariLayout"><aside className="cariSidebar"><input aria-label="Cari içinde ara" placeholder="Satıcı, müşteri veya iş ara…" value={query} onChange={e=>setQuery(e.target.value)}/>
      <select aria-label="Satıcı filtresi" value={seller} onChange={e=>setSeller(e.target.value)}><option value="">Bütün satıcılar</option>{[...new Set(deals.map(d=>d.seller))].sort((a,b)=>a.localeCompare(b,'tr')).map(s=><option key={s}>{s}</option>)}</select>
      <select aria-label="İş durumu" value={filter} onChange={e=>setFilter(e.target.value)}><option value="active">Açık işler</option><option value="due">Komisyon ödemesi bekleyen</option><option value="cheque">Çek bekleyen</option><option value="partner">Ortağa aktarım bekleyen</option><option value="archived">Arşiv</option></select>
      <div className="cariList">{list.map(d=><button key={d.id} className={`cariListItem ${selected===d.id?'selected':''}`} onClick={()=>{setSelected(d.id);setCreating(false);setEditing(false)}}><b>{d.title}</b><span>{d.seller} → {d.customer}</span>{d.description&&<small>{d.description}</small>}</button>)}{!list.length&&<p className="cariEmpty">{deals.length?'Aramana uygun iş bulunamadı.':'İlk işini ekleyerek başlayabilirsin.'}</p>}</div>
    </aside><div ref={detailRef} className="cariDetail" aria-live="polite">{creating||editing?<DealForm key={creating?'new':current.id} initial={creating?null:current} deals={deals} save={saveDeal} close={()=>{setCreating(false);setEditing(false)}}/>:current?<Deal key={current.id} deal={current} save={saveDeal} edit={()=>setEditing(true)}/>:<div className="cariWelcome"><span>▤</span><h2>Cari defterin</h2><p>Bir iş seç veya yeni iş ekle.<br/>Tutarlar yalnızca açtığın işin içinde görünür.</p><small>Kayıtlar bu tarayıcıda saklanır. Cihazlar arasında otomatik eşitleme yoktur.</small></div>}</div></div>
  </main>;
}

function DealForm({initial,deals,save,close}) {
  const [f,setF]=useState(()=>({title:initial?.title||'',seller:initial?.seller||'',customer:initial?.customer||'',payer:initial?.payer||'',description:initial?.description||'',sale:initial?String(initial.terms.sale/100).replace('.',','):'',commission:initial?String(initial.terms.commission/100).replace('.',','):'',method:initial?'fixed':'rate',mode:initial?.terms.mode||'collection',partners:initial?.terms.partners.map((p,i)=>({...p,percent:i===0?'':saleRateLabel(100*initial.terms.commission/initial.terms.sale*p.weight/initial.terms.partners.reduce((s,x)=>s+x.weight,0))}))||[{id:'self',name:'Ben',percent:''}]}));
  const [error,setError]=useState('');const locked=!!initial?.entries.length;
  const change=(k,v)=>setF(x=>({...x,[k]:v}));
  const overall=totalRate(f);
  const own=f.partners[0].percent || remainingRate(overall,f.partners);
  function submit(e) {e.preventDefault();setError('');try {
    const sale=amount(f.sale),commission=f.method==='rate'?Math.round(sale*rate(f.commission)/10000):amount(f.commission);
    const partners=f.partners.length===1?[{id:'self',name:f.partners[0].name.trim(),weight:1}]:saleShares(overall,f.partners.map((p,i)=>i===0?{...p,percent:own}:p));
    const terms=validateTerms({sale,commission,mode:f.mode,partners,saleShares:true});
    const patch={title:f.title.trim(),seller:f.seller.trim(),customer:f.customer.trim(),payer:f.payer.trim()||f.seller.trim(),description:f.description.trim(),terms};
    const base=initial||{id:id(),entries:[],history:[],createdAt:new Date().toISOString(),archived:false};
    save(updateDeal(base,{...patch}));
  }catch(err){setError(err.message)}}
  return <form className="cariPanel" onSubmit={submit}><div className="cariHeading"><h2>{initial?'İşi düzenle':'Yeni iş'}</h2><button type="button" onClick={close}>Vazgeç</button></div>
    <Field label="İş adı"><input autoFocus required value={f.title} onChange={e=>change('title',e.target.value)} placeholder="Örn. Şantiye malzeme alımı"/></Field>
    <div className="cariTwo"><Field label="Satıcı / işi veren"><input required list="cari-sellers" value={f.seller} onChange={e=>change('seller',e.target.value)}/><datalist id="cari-sellers">{[...new Set(deals.map(d=>d.seller))].map(s=><option key={s} value={s}/>)}</datalist></Field><Field label="Müşteri / işi alan"><input required list="cari-customers" value={f.customer} onChange={e=>change('customer',e.target.value)}/><datalist id="cari-customers">{[...new Set(deals.map(d=>d.customer))].map(s=><option key={s} value={s}/>)}</datalist></Field></div>
    <Field label="Komisyonu ödeyen (boşsa satıcı)"><input value={f.payer} onChange={e=>change('payer',e.target.value)} placeholder={f.seller||'Kişi / şirket'}/></Field>
    <Field label="İşin açıklaması / anlaşma notu"><textarea rows="3" value={f.description} onChange={e=>change('description',e.target.value)} placeholder="Komisyonu kim ödeyecek, ödeme şartları, işin ayrıntıları…"/></Field>
    <div className="cariTwo"><Field label="İş bedeli (TL)"><LiraInput required disabled={locked} value={f.sale} onValue={v=>change('sale',v)}/></Field><Field label="Toplam komisyon"><div className="cariInline">{f.method==='fixed'?<LiraInput required aria-label="Komisyon tutarı veya oranı" disabled={locked} value={f.commission} onValue={v=>change('commission',v)}/>:<input required aria-label="Komisyon tutarı veya oranı" inputMode="decimal" disabled={locked} value={f.commission} onChange={e=>change('commission',e.target.value)}/>}<select aria-label="Komisyon birimi" disabled={locked} value={f.method} onChange={e=>change('method',e.target.value)}><option value="fixed">TL</option><option value="rate">%</option></select></div></Field></div>
    {commissionPreview(f)&&<p>Satış üzerinden toplam komisyon: <strong>{commissionPreview(f)}</strong></p>}
    {locked&&<p className="cariHint">Bedel değişikliği için iş kartındaki Düzeltme işlemini kullan.</p>}
    <Field label="Komisyon ne zaman doğuyor?"><select value={f.mode} onChange={e=>change('mode',e.target.value)}><option value="collection">Müşteriden tahsil edildikçe otomatik</option><option value="manual">Sözleşme / vade / hakediş — ben gireceğim</option></select></Field>
    <div className="cariHeading"><h3>Komisyonun paylaşımı</h3><button type="button" onClick={()=>change('partners',[...f.partners,{id:id(),name:'',percent:''}])}>＋ Ortak</button></div>
    <p className="cariHint">Payları satış bedeli üzerinden gir. Toplam komisyon oranı: %{saleRateLabel(overall)||'—'}.</p>
    {f.partners.map((p,i)=><div className="cariPartnerEdit" key={p.id}><Field label={p.id==='self'?'Benim adım':'Ortak adı'}><input required value={p.name} onChange={e=>change('partners',f.partners.map((x,j)=>j===i?{...x,name:e.target.value}:x))}/></Field><Field label="Satıştan pay (%)"><input required inputMode="decimal" value={i===0?own:p.percent} onChange={e=>change('partners',f.partners.map((x,j)=>j===i?{...x,percent:e.target.value}:x))}/></Field>{p.id!=='self'&&<button type="button" aria-label={`${p.name||'Ortak'} kaldır`} onClick={()=>change('partners',f.partners.filter(x=>x.id!==p.id))}>×</button>}</div>)}
    {locked&&<p className="cariHint">Yeni paylaşım sonraki komisyon tahsilatlarına uygulanır. Eski tahsilatların payları korunur.</p>}
    {error&&<p role="alert" className="cariError">{error}</p>}<button className="primary" type="submit">İşi kaydet</button>
  </form>;
}

function Deal({deal,save,edit}) {
  const [action,setAction]=useState(null),[error,setError]=useState('');const s=summary(deal),active=activeEntries(deal),live=new Set(active.map(e=>e.id));
  function record(input){try{save(addEntry(deal,input));setAction(null);setError('')}catch(e){setError(e.message)}}
  return <article><div className="cariHeading"><div><small>{deal.seller} → {deal.customer}</small><h2>{deal.title}</h2></div><div className="cariInline"><button onClick={edit}>Düzenle</button><button onClick={()=>save({...deal,archived:!deal.archived})}>{deal.archived?'Yeniden aç':'Arşivle'}</button></div></div>
    <p className="cariHint">Komisyonu ödeyen: {deal.payer||deal.seller} · Komisyon / iş bedeli: %{(s.commission/s.sale*100).toLocaleString('tr-TR',{maximumFractionDigits:4})}</p>
    {deal.description&&<p className="cariDescription">{deal.description}</p>}
    <div className="cariStats"><Stat label="İş bedeli" value={s.sale}/><Stat label="Toplam komisyon" value={s.commission}/><Stat label="Komisyon tahsilatım" value={s.received}/><Stat label="Kalan toplam komisyon" value={s.remaining}/></div>
    <div className="cariSubstats"><Stat label="Satıcının müşteriden tahsilatı" value={s.collected}/><Stat label="Bugüne kadar doğan hakediş" value={s.earned}/><Stat label={s.due<0?'Hakedişten önce alınan avans':'Ödemesini beklediğim komisyon'} value={Math.abs(s.due)}/></div>
    {!deal.archived&&<div className="cariActions">{['customer','receipt','cheque','entitlement',...(s.people.length>1?['payout']:[]),'adjustment'].map(type=><button key={type} className={type==='receipt'?'primary':''} onClick={()=>{setError('');setAction({type})}}>＋ {labels[type]}</button>)}</div>}
    {action&&<EntryForm key={`${action.type}-${action.target||''}`} action={action} deal={deal} summary={s} submit={record} close={()=>{setAction(null);setError('')}} error={error}/>}
    {s.people.length>1&&<div className="cariShares">{s.people.map(p=><section key={p.id} className="cariShare"><h3>{p.id==='self'?`${p.name} · Benim payım`:p.name}</h3><Stat label="Anlaşılan pay" value={p.expected}/><Stat label={p.id==='self'?'Tahsil edilen payım':'Tahsilattan ayrılan pay'} value={p.allocated}/><Stat label="Henüz tahsil edilmemiş pay" value={p.expected-p.allocated}/>{p.id!=='self'&&<><Stat label="Ortağa ödenen" value={p.paid}/><Stat label={p.transfer<0?'Ortağa avans / fazla ödeme':'Aktarılmayı bekleyen'} value={Math.abs(p.transfer)}/></>}</section>)}</div>}
    {s.cheques.length>0&&<section className="cariPanel"><h3>Bekleyen çekler</h3>{s.cheques.map(e=><div className="cariLedgerRow" key={e.id}><div><b>{money(e.amount)}</b><small>Vade: {dateLabel(e.due)} · {e.note||'Çek'}</small></div><button disabled={deal.archived} onClick={()=>{setError('');setAction({type:'clear',target:e.id})}}>Tahsil edildi</button></div>)}</section>}
    <section className="cariPanel"><h3>Hareketler</h3>{!deal.entries.length&&<p className="cariHint">Henüz hareket yok. Yukarıdan ilk kaydını ekle.</p>}{[...deal.entries].reverse().map(e=><div key={e.id} className={`cariLedgerRow ${!live.has(e.id)&&e.type!=='reversal'?'cariReversed':''}`}><div><b>{labels[e.type]}{e.type==='payout'?` · ${s.people.find(p=>p.id===e.person)?.name||'Ortak'}`:''}</b><small>{dateLabel(e.date)}{e.due?` · Vade ${dateLabel(e.due)}`:''}</small>{e.note&&<p>{e.note}</p>}{!live.has(e.id)&&e.type!=='reversal'&&<small>Geri alındı</small>}{e.type==='adjustment'&&<small>İş: {money(e.saleDelta)} · Komisyon: {money(e.commissionDelta)} · Hakediş: {money(e.earned)}</small>}</div><div><b>{e.amount?money(e.amount):''}</b>{live.has(e.id)&&!deal.archived&&<button onClick={()=>{setError('');setAction({type:'reversal',target:e.id})}}>Geri al</button>}</div></div>)}</section>
    {deal.history.length>0&&<details className="cariPanel"><summary>Anlaşma değişiklikleri</summary>{deal.history.filter(h=>h.terms).map((h,i)=><p key={i}>{new Date(h.at).toLocaleString('tr-TR')} — Önceki paylaşım: {h.terms.partners.map(p=>`${p.name} %${saleRateLabel(100*h.terms.commission/h.terms.sale*p.weight/h.terms.partners.reduce((s,x)=>s+x.weight,0))}`).join(', ')}</p>)}</details>}
  </article>;
}

function EntryForm({action,deal,summary:s,submit,close,error}) {
  const [f,setF]=useState({date:day(),amount:'',due:'',note:'',person:s.people.find(p=>p.id!=='self')?.id||'',saleDelta:'0',commissionDelta:'0',earned:'0'}),[localError,setLocalError]=useState('');
  const formRef=useRef(null);
  useEffect(()=>{formRef.current?.scrollIntoView({block:'start'});},[]);
  const type=action.type;const change=(k,v)=>setF(x=>({...x,[k]:v}));
  function signed(v){if(!v.trim()||Number(v.replace(',','.'))===0)return 0;return v.startsWith('-')?-amount(v.slice(1)):amount(v)}
  function go(e){e.preventDefault();setLocalError('');try{let input={type,date:f.date,note:f.note.trim()};if(['customer','cheque','receipt','payout','entitlement'].includes(type))input.amount=amount(f.amount);if(type==='payout')input.person=f.person;if(type==='cheque')input.due=f.due;if(type==='clear'||type==='reversal')input.target=action.target;if(type==='adjustment')for(const k of ['saleDelta','commissionDelta','earned'])input[k]=signed(f[k]);submit(input)}catch(err){setLocalError(err.message)}}
  return <form ref={formRef} className="cariEntry cariPanel" onSubmit={go}><div className="cariHeading"><h3>{labels[type]}</h3><button type="button" onClick={close}>Vazgeç</button></div>
    {type==='customer'&&<p className="cariHint">Müşterinin satıcıya yaptığı ödemeyi gir. {deal.terms.mode==='collection'?'İlgili komisyon hakedişi otomatik oluşacak.':'Komisyon hakedişini ayrıca girebilirsin.'}</p>}
    {type==='receipt'&&<p className="cariHint">Sana gerçekten ödenen komisyon. Ortakların payları otomatik ayrılır; ortağa ödeme ayrıca kaydedilir.</p>}
    {type==='entitlement'&&<p className="cariHint">Sözleşme, vade veya hakediş nedeniyle ödenmesi gereken komisyon. Tahsilata bağlı otomatik oluşmuş hakedişi tekrar ekleme.</p>}
    {type==='cheque'&&<p className="cariHint">Çek teslimi tahsilat sayılmaz. Para ödendiğinde “Tahsil edildi” işlemini kullan.</p>}
    {type==='clear'&&<p className="cariHint">Çekin tamamı satıcının tahsilatına eklenecek.</p>}
    {type==='reversal'&&<p className="cariHint">Hareket hesaplardan çıkarılır, geçmişte açıklamasıyla korunur.</p>}
    {type==='payout'&&<Field label="Ortak"><select value={f.person} onChange={e=>change('person',e.target.value)}>{s.people.filter(p=>p.id!=='self').map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>}
    <div className="cariTwo"><Field label={type==='entitlement'?'Hakediş / ödeme vadesi':'Tarih'}><input required type="date" value={f.date} onChange={e=>change('date',e.target.value)}/></Field>{['customer','cheque','receipt','payout','entitlement'].includes(type)&&<Field label="Tutar (TL)"><LiraInput autoFocus required value={f.amount} onValue={v=>change('amount',v)} placeholder="20.000,00"/></Field>}</div>
    {type==='cheque'&&<Field label="Çek vadesi"><input required type="date" value={f.due} onChange={e=>change('due',e.target.value)}/></Field>}
    {type==='adjustment'&&<><p className="cariHint">Artış için pozitif, azalış için eksi tutar gir. Örn. iade için -10000. Geçmiş tahsilatlar değişmez; hakediş düzeltmesini ayrıca belirt.</p>{[['saleDelta','İş bedeli değişimi (TL)'],['commissionDelta','Toplam komisyon değişimi (TL)'],['earned','Doğmuş hakediş değişimi (TL)']].map(([key,label])=><Field key={key} label={label}><LiraInput required value={f[key]} onValue={v=>change(key,v)}/></Field>)}</>}
    <Field label={['adjustment','reversal'].includes(type)?'Açıklama (zorunlu)':'Açıklama / dekont / çek bilgisi'}><input required={['adjustment','reversal'].includes(type)} value={f.note} onChange={e=>change('note',e.target.value)}/></Field>
    {(localError||error)&&<p role="alert" className="cariError">{localError||error}</p>}<button type="submit" className="primary">Kaydet</button>
  </form>;
}
