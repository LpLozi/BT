export function saleRateLabel(n) {
  return Number.isFinite(n) ? String(Number(n.toFixed(10))).replace('.', ',') : '';
}
export function shareValue(s) {
  return /^\d+(?:[.,]\d{1,10})?$/.test(String(s)) ? Number(String(s).replace(',', '.')) : NaN;
}
export function totalRate(form) {
  if(form.method==='rate') return shareValue(form.commission);
  const price=shareValue(form.sale), fee=shareValue(form.commission);
  return price>0 ? fee*100/price : NaN;
}
export function remainingRate(total, partners) {
  return saleRateLabel(total-partners.slice(1).reduce((sum,p)=>sum+(p.percent?shareValue(p.percent):0),0));
}
export function saleShares(total, partners) {
  const values=partners.map(p=>shareValue(p.percent));
  if(!Number.isFinite(total)||values.some(n=>!(n>0))||Math.abs(values.reduce((a,b)=>a+b,0)-total)>1e-8)
    throw Error('Kişilerin satış üzerinden payları, toplam komisyon oranına eşit olmalı.');
  const scale=10**Math.max(...partners.map(p=>(String(p.percent).split(/[.,]/)[1]||'').length));
  return partners.map((p,i)=>({id:p.id,name:p.name.trim(),weight:Math.round(values[i]*scale)}));
}
