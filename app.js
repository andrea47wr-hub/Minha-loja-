(()=>{'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const KEY='minhaLojaLocal_v1', AUTH='minhaLojaLocal_auth_v1';
const money=n=>(Number(n)||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const today=()=>new Date().toLocaleDateString('en-CA');
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
let data={customers:[],products:[],sales:[],expenses:[],personal:[],personalCats:[]};
let page='inicio';
function load(){try{const d=JSON.parse(localStorage.getItem(KEY)||'null');if(d&&typeof d==='object')data={...data,...d}}catch(e){}normalizeSales()}
function save(){localStorage.setItem(KEY,JSON.stringify(data));render()}
function showApp(){render();updateNotifUI();checkDue()}
const TITLES={inicio:['Olá! 👋','Minha Loja • dados salvos neste celular'],vendas:['Vendas','Registre vendas e pagamentos'],clientes:['Clientes','Fichas, cobranças e WhatsApp'],ficha:['Ficha do cliente',''],produtos:['Produtos','Estoque, preços e compras'],mais:['Mais',''],despesas:['Despesas da loja',''],pessoal:['Pessoal','Separado da loja'],relatorios:['Relatórios',''],seguranca:['Backup e ajustes',''],ajuda:['Como usar','']};
const NAVMAIN=['inicio','vendas','clientes','produtos'];
function go(p,fromHistory){if(!fromHistory&&p===page&&p!=='ficha')return;if(!fromHistory){try{history.pushState({page:p,cust:currentCustomer},'')}catch(e){}}closeModals();page=p;$$('.page').forEach(x=>x.classList.add('hidden'));$('#page-'+p).classList.remove('hidden');const nav=p==='ficha'?'clientes':NAVMAIN.includes(p)?p:'mais';$$('#nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===nav));const t=TITLES[p]||['Minha Loja',''];$('#pageTitle').textContent=t[0];$('#pageSub').textContent=t[1];$('#pageSub').classList.toggle('hidden',!t[1]);window.scrollTo(0,0);render();$('#backBtn').classList.toggle('hidden',p==='inicio');$('#avatarBox').classList.toggle('hidden',p!=='inicio')}
const pkey=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').replace(/[^a-z0-9]+/g,' ').trim();
let onceT={};function once(k){const n=Date.now();if(n-(onceT[k]||0)<1500)return false;onceT[k]=n;return true}
function dupGroups(){const g={};data.products.forEach(p=>{const k=pkey(p.name);if(!k)return;(g[k]=g[k]||[]).push(p)});return Object.values(g).filter(a=>a.length>1)}
function soldOf(id){let n=0;data.sales.forEach(s=>(s.items||[]).forEach(i=>{if(i.product===id)n+=+i.qty||0}));data.sales.forEach(s=>{if(!s.items&&s.product===id)n+=+s.qty||0});return n}
function closeModals(){$$('.modal').forEach(m=>m.classList.add('hidden'));try{editingSale=null;ocrJob++;waitJob++;acCust=null}catch(e){}}
try{history.replaceState({page:'inicio'},'')}catch(e){}
window.addEventListener('popstate',e=>{const st=e.state||{page:'inicio'};if(st.cust)currentCustomer=st.cust;go(st.page||'inicio',true)});
$('#backBtn').addEventListener('click',()=>{if(history.state&&history.state.page&&history.state.page!=='inicio')history.back();else go('inicio')});
$('#nav').addEventListener('click',e=>{const b=e.target.closest('button[data-page]');if(b)go(b.dataset.page)});
document.addEventListener('click',e=>{const b=e.target.closest('[data-goto]');if(b)go(b.dataset.goto)});
function escapeHtml(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function customerName(id,s){return data.customers.find(x=>x.id===id)?.name||(s&&s.customerName)||'Cliente removido/sem nome'}
function productName(id,s){return data.products.find(x=>x.id===id)?.name||(s&&s.productName)||'Produto removido'}
const sum=(arr,fn)=>arr.reduce((n,x)=>n+fn(x),0);
const openAmount=s=>Math.max(0,(+s.total||0)-(+s.paid||0));
const salesOf=id=>data.sales.filter(s=>s.customer===id);
const fmtDate=d=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(d||'');return m?m[3]+'/'+m[2]+'/'+m[1]:(d||'')};
const MESES=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const monthLabel=k=>/^\d{4}-\d{2}$/.test(k)?MESES[+k.slice(5)-1]+' de '+k.slice(0,4):'Sem data';
let currentCustomer=null;
function totals(){let received=data.sales.reduce((s,x)=>s+(+x.paid||0),0);let open=data.sales.reduce((s,x)=>s+Math.max(0,(+x.total||0)-(+x.paid||0)),0);let expenses=data.expenses.reduce((s,x)=>s+(+x.amount||0),0);return{received,open,expenses,balance:received-expenses}}
function render(){if($('#app').classList.contains('hidden'))return;
const prevC=$('#saleCustomer').value,prevP=$('#saleProduct').value;
$('#saleCustomer').innerHTML='<option value="">Venda sem cliente</option>'+data.customers.slice().sort((a,b)=>a.name.localeCompare(b.name)).map(c=>`<option value="${c.id}">${escapeHtml(c.name)}${custStats(c).heart?' ❤️':''}</option>`).join('');$('#saleCustomer').value=prevC;
const pq=normQ($('#saleProductSearch').value),plist=sortedProducts().filter(p=>!pq||normQ(p.name).includes(pq));
$('#saleProduct').innerHTML=plist.length?plist.map(p=>`<option value="${p.id}" data-price="${p.price}">${escapeHtml(p.name)} — ${money(p.price)}</option>`).join(''):'<option value="">Nenhum produto encontrado</option>';
if(prevP&&plist.some(p=>p.id===prevP))$('#saleProduct').value=prevP;
if(!$('#saleProduct').value&&plist.length)$('#saleProduct').value=plist[0].id;
if(page==='vendas'&&!$('#saleTotal').value)fillTotal();
$('#recentSales').innerHTML=salesMarkup(data.sales.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||'')).slice(0,5));
$('#customersList').innerHTML=data.customers.length?(lastL='',sortedCustomers()).map(c=>{const hd=letterHdr(c);const ss=salesOf(c.id),op=sum(ss,openAmount);return hd+`<div class="item sale hidden" data-q="${escapeHtml(c.name+' '+(c.phone||'')+' '+String(c.phone||'').replace(/\D/g,''))}"><div class="details link" data-ficha="${c.id}"><b>${nameHtml(c)}</b> <span class="pill">${ss.length} compra(s)</span>${op>0?' <span class="pill warn">deve '+money(op)+'</span>':''}<div class="muted">${escapeHtml(c.phone||'Sem telefone')} ${c.notes?' • '+escapeHtml(c.notes):''}</div></div><div class="row" style="flex:1 1 100%"><button class="small" data-ficha="${c.id}">Abrir ficha</button>${op>0?`<button class="small" data-cust-pay="${c.id}">Registrar pagamento</button>`:''}${c.phone?`<button class="secondary small" data-wa="${c.id}">WhatsApp</button>`:''}<button class="danger small" data-del-customer="${c.id}">Excluir</button></div></div>`}).join(''):'<div class="empty">Nenhum cliente cadastrado.</div>';
{const dg=dupGroups();$('#dupBox').innerHTML=dg.map(a=>`<div class="dupwarn"><b>⚠️ Produto repetido</b><div>"${escapeHtml(a[0].name)}" está cadastrado <b>${a.length} vezes</b>. Por isso o estoque parece errado.</div><button class="small" data-merge="${a[0].id}">Juntar em um só</button></div>`).join('');$('#dupBox').classList.toggle('hidden',!dg.length)}
{const mx=Math.max(1,...data.products.map(p=>+p.stock||0));$('#productsList').innerHTML=data.products.length?data.products.slice().sort((x,y)=>x.name.localeCompare(y.name,'pt-BR',{sensitivity:'base'})).map(p=>prodRow(p,mx)).join(''):'<div class="empty">Nenhum produto cadastrado.</div>'}
$('#salesList').innerHTML=salesMarkup(data.sales.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||'')));
$('#expensesList').innerHTML=data.expenses.length?data.expenses.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||'')).map(x=>`<div class="item"><div class="details"><b>${escapeHtml(x.description)}</b> ${x.auto?'<span class="pill">automática</span>':''}<div class="muted">${escapeHtml(x.category)} • ${escapeHtml(fmtDate(x.date))}</div></div><div><b>${money(x.amount)}</b> <button class="danger small" data-del-expense="${x.id}">Excluir</button></div></div>`).join(''):'<div class="empty">Nenhuma despesa registrada.</div>';
renderPanel();renderCustPanel();renderProdPanel();renderFicha();updateSaleStockInfo();renderLegend();filterCustomers();filterProducts();renderPersonal();setDateMax();renderCartList();
}
function dueTag(s){const rs=saleReceipts(s).filter(r=>r.date);if(!rs.length)return '';const d=daysUntil(rs[0].date);return d<0?` <span class="pill bad">cobrança atrasada ${-d} dia(s)</span>`:d===0?' <span class="pill warn">cobrar hoje</span>':` <span class="pill">cobrar em ${escapeHtml(fmtDate(rs[0].date))}</span>`}
function salesMarkup(arr,noPay){return arr.length?arr.map(s=>{const known=s.customer&&data.customers.some(c=>c.id===s.customer);const who=s.customer||s.customerName?(known?`<span class="link" data-ficha="${escapeHtml(s.customer)}" style="text-decoration:underline">${whoHtml(s)}</span>`:escapeHtml(customerName(s.customer,s))):'Venda sem cliente';return `<div class="item sale"><div class="details"><b>${escapeHtml(saleTitle(s))}</b> — ${money(s.total)}${dueTag(s)}${itemsHtml(s)}<div class="muted">${escapeHtml(fmtDate(s.date))} • ${who}</div><div class="muted">Pago: ${money(s.paid)} • Falta: ${money(openAmount(s))}</div>${parcLine(s)}${s.notes?`<div class="muted">${escapeHtml(s.notes)}</div>`:''}</div><div class="row" style="flex:1 1 100%">${noPay?'':`<button class="secondary small" data-pay="${s.id}">Registrar pagamento</button>`}${openAmount(s)>0?`<button class="secondary small" data-edit-sale="${s.id}">Datas de cobrança</button>`:''}<button class="secondary small" data-edit-sale="${s.id}">Editar venda</button><button class="danger small" data-del-sale="${s.id}">Excluir</button></div></div>`}).join(''):'<div class="empty">Nenhuma venda registrada.</div>'}
function showNewCust(open){$('#customerForm').classList.toggle('hidden',!open);$('#newCustToggle').classList.toggle('hidden',open);if(open)setTimeout(()=>{$('#customerForm').elements.name.focus()},50)}
$('#newCustToggle').addEventListener('click',()=>showNewCust(true));
document.addEventListener('click',e=>{if(e.target.closest('[data-newcust]'))setTimeout(()=>{showNewCust(true);$('#customerForm').scrollIntoView({block:'center'})},30)});
$('#customerForm').addEventListener('submit',e=>{e.preventDefault();const f=new FormData(e.target),name=f.get('name').trim();const dup=data.customers.find(c=>c.name.trim().toLocaleLowerCase('pt-BR')===name.toLocaleLowerCase('pt-BR'));if(dup){alert('Já existe um cliente com esse nome. Abrindo a ficha dele, onde ficam todas as compras.');e.target.reset();openFicha(dup.id);return}data.customers.push({id:uid(),name,phone:f.get('phone').trim(),notes:f.get('notes').trim()});e.target.reset();showNewCust(false);save();alert('Cliente salvo.')});
function addPurchase(p,qty,unit,date){p.stock=(+p.stock||0)+qty;data.expenses.push({id:uid(),description:'Compra: '+p.name+(qty>1?' ('+qty+' un.)':''),category:'Reposição',amount:+(unit*qty).toFixed(2),date:date||today(),productId:p.id,auto:true})}
$('#productForm').elements.date.value=today();
function originHint(){const f=$('#productForm').elements,buy=f.origin.value==='buy';$('#buyDateBox').classList.toggle('hidden',!buy);$('#originHint').textContent=buy?'A compra (quanto paguei × quantidade) será lançada em Despesas como Reposição. Ela entra no caixa, mas não diminui o lucro: o custo só conta quando o produto for vendido.':'As unidades entram no estoque sem virar despesa. O "quanto paguei" é usado só para calcular o lucro quando vender.'}
$('#productForm').addEventListener('change',e=>{if(e.target.name==='origin')originHint()});originHint();
$('#productForm').addEventListener('submit',e=>{e.preventDefault();const f=new FormData(e.target),cost=+f.get('cost')||0,qty=Math.max(0,Math.floor(+f.get('qty')||0)),buy=f.get('origin')==='buy',name=f.get('name').trim();
if(!name){alert('Digite o nome do produto.');return}
if(!once('prod:'+pkey(name)+'|'+qty))return;
const dup=data.products.find(x=>pkey(x.name)===pkey(name));if(dup){if(!confirm('"'+dup.name+'" já está cadastrado.\nPara não repetir o produto, vou somar '+qty+' un. ao estoque dele (hoje: '+(+dup.stock||0)+' un.) e atualizar os preços.\n\nContinuar?'))return;
if(+f.get('price')>0)dup.price=+f.get('price');if(cost>0)dup.cost=cost;if(dup.stock===undefined)dup.stock=0;const l2=buy&&cost>0&&qty>0;if(l2)addPurchase(dup,qty,cost,f.get('date'));else dup.stock=(+dup.stock||0)+qty;
e.target.reset();$('#productForm').elements.date.value=today();originHint();showNewProd(false);save();alert('Estoque de "'+dup.name+'" agora: '+dup.stock+' un.'+(l2?' Compra de '+money(cost*qty)+' lançada em Despesas.':''));return}
const p={id:uid(),name,price:+f.get('price'),cost,stock:0,minStock:Math.max(0,Math.floor(+f.get('min')||0))};data.products.push(p);
const launched=buy&&cost>0&&qty>0;if(launched)addPurchase(p,qty,cost,f.get('date'));else p.stock=qty;
e.target.reset();$('#productForm').elements.date.value=today();originHint();showNewProd(false);save();alert('Produto salvo. Estoque: '+qty+' un.'+(launched?' Compra de '+money(cost*qty)+' lançada em Despesas.':' Nenhuma despesa lançada.'))});
function fillTotal(){if(cart.length){$('#saleTotal').value=cartTotal().toFixed(2);return}const p=data.products.find(x=>x.id===$('#saleProduct').value);if(p)$('#saleTotal').value=(p.price*(+$('#saleForm').elements.qty.value||1)).toFixed(2)}
$('#saleProduct').addEventListener('change',()=>{fillTotal();updateSaleStockInfo()});
$('#saleForm').elements.qty.addEventListener('input',()=>{fillTotal();updateSaleStockInfo()});
$('#saleForm').elements.date.value=today();
$('#expenseForm').elements.date.value=today();
$('#expenseForm').addEventListener('submit',e=>{e.preventDefault();const f=new FormData(e.target);data.expenses.push({id:uid(),description:f.get('description').trim(),category:f.get('category'),amount:+f.get('amount'),date:f.get('date')||today()});e.target.reset();$('#expenseForm').elements.date.value=today();save();alert('Despesa salva.')});
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;
if(b.dataset.pay){const s=data.sales.find(x=>x.id===b.dataset.pay);if(!s)return;const remaining=Math.max(0,s.total-s.paid);if(!remaining){alert('Esta venda já está totalmente paga.');return}const v=prompt('Quanto recebeu agora? Falta '+money(remaining));if(v===null)return;const n=Number(v.replace(',','.'));if(!Number.isFinite(n)||n<=0||n>remaining){alert('Digite um valor maior que zero e até '+money(remaining));return}s.payments=Array.isArray(s.payments)?s.payments:(s.paid>0?[{date:s.date||today(),amount:+s.paid}]:[]);s.payments.push({date:today(),amount:n});s.paid=+(s.paid+n).toFixed(2);save()}
if(b.dataset.delCustomer){if(confirm('Excluir este cliente? As vendas antigas serão mantidas.')){data.customers=data.customers.filter(x=>x.id!==b.dataset.delCustomer);save()}}
if(b.dataset.merge){openMerge(b.dataset.merge);return}
if(b.dataset.delProduct){if(confirm('Excluir este produto? As vendas antigas serão mantidas.')){data.products=data.products.filter(x=>x.id!==b.dataset.delProduct);save()}}
if(b.dataset.delSale){if(confirm('Excluir esta venda? O valor recebido deixará de contar no caixa e o produto volta ao estoque.')){const s=data.sales.find(x=>x.id===b.dataset.delSale);if(s)itemsOf(s).forEach(it=>{const p=prodOf(it.product);if(p&&p.stock!==undefined&&it.stockUsed)p.stock=(+p.stock||0)+(+it.stockUsed||0)});data.sales=data.sales.filter(x=>x.id!==b.dataset.delSale);save()}}
if(b.dataset.delExpense){const xx=data.expenses.find(x=>x.id===b.dataset.delExpense);if(confirm(xx&&xx.productId?'Excluir esta compra das despesas?\nO estoque do produto não muda. Use isto se o produto já estava com você e não foi uma compra nova.':'Excluir esta despesa?')){data.expenses=data.expenses.filter(x=>x.id!==b.dataset.delExpense);save()}}
});
$('#customerSearch').addEventListener('input',filterCustomers);
$('#runReport').addEventListener('click',()=>{const a=$('#reportFrom').value||'0000-01-01',b=$('#reportTo').value||'9999-12-31';if(a>b){alert('A data "De" está depois da data "Até".');return}const P=stats(a,b),sales=P.ss;const byCustomer={};sales.forEach(s=>{if(s.customer)byCustomer[s.customer]=(byCustomer[s.customer]||0)+(+s.total||0)});const byProduct={};sales.forEach(s=>itemsOf(s).forEach(it=>{byProduct[it.product]=(byProduct[it.product]||0)+(+it.qty||1)}));const topC=Object.entries(byCustomer).sort((x,y)=>y[1]-x[1]).slice(0,5),topP=Object.entries(byProduct).sort((x,y)=>y[1]-x[1]).slice(0,5);const br=(t,v,c)=>`<div class="brow ${c||''}"><span>${t}</span><span class="mv"${c==='total'&&v.neg?' style="color:var(--red)"':''}>${v.txt||v}</span></div>`;const per=(a==='0000-01-01'?'o início':fmtDate(a))+' até '+(b==='9999-12-31'?'hoje':fmtDate(b));$('#reportResults').innerHTML=`<div class="card"><h3>Lucro • de ${escapeHtml(per)}</h3>${br('Vendas ('+sales.length+')',money(P.sold))}${br('− Custo dos produtos vendidos',money(P.cogs),'sub')}${br('= Lucro bruto',money(P.gross),'total')}${br('− Despesas da loja',money(P.opex),'sub')}${br('= Lucro',{txt:money(P.net),neg:P.net<0},'total')}</div><div class="card"><h3>Caixa</h3>${br('Dinheiro recebido no período',money(P.received))}${br('Lucro recebido (já descontadas as despesas da loja)',{txt:money(P.recNet),neg:P.recNet<0})}${br('− Compras de produtos',money(P.buys),'sub')}${br('− Despesas da loja',money(P.opex),'sub')}${br('= Caixa',{txt:money(P.cash),neg:P.cash<0},'total')}${br('Ainda em aberto das vendas do período',money(P.open))}</div><div class="card"><h3>Clientes com maior valor vendido</h3>${topC.length?topC.map(([id,v])=>br(escapeHtml(customerName(id)),money(v))).join(''):'<p class="muted">Sem vendas associadas a clientes.</p>'}</div><div class="card"><h3>Produtos mais vendidos (quantidade)</h3>${topP.length?topP.map(([id,v])=>br(escapeHtml(productName(id)),v+' un.')).join(''):'<p class="muted">Sem vendas.</p>'}</div>`});
$('#exportBtn').addEventListener('click',()=>{const blob=new Blob([JSON.stringify({format:'MinhaLojaLocalBackupV1',createdAt:new Date().toISOString(),data},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='backup-minha-loja-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
$('#importFile').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;try{const obj=JSON.parse(await file.text());if(obj.format!=='MinhaLojaLocalBackupV1'||!obj.data||!Array.isArray(obj.data.sales)||!Array.isArray(obj.data.customers)||!Array.isArray(obj.data.products)||!Array.isArray(obj.data.expenses))throw new Error('Arquivo inválido');if(confirm('Restaurar este backup? Os dados atuais serão substituídos.')){data={personal:[],personalCats:[],...obj.data};normalizeSales();save();alert('Backup restaurado.')}}catch(err){alert('Não foi possível restaurar. Confira se escolheu um backup do Minha Loja.')}e.target.value=''});

function openFicha(id){currentCustomer=id;go('ficha');window.scrollTo(0,0)}
function renderFicha(){if(page!=='ficha')return;const c=data.customers.find(x=>x.id===currentCustomer);if(!c){$('#fichaBody').innerHTML='<div class="empty">Cliente não encontrado.</div>';return}
const ss=salesOf(c.id).sort((a,b)=>(b.date||'').localeCompare(a.date||''));const groups={};ss.forEach(s=>{const k=(s.date||'').slice(0,7);(groups[k]=groups[k]||[]).push(s)});
const mini=(t,v)=>`<div class="card"><div class="muted">${t}</div><div class="metric" style="font-size:20px">${v}</div></div>`;
$('#fichaBody').innerHTML=`<h2 style="margin-top:0;font-size:22px">${nameHtml(c)}</h2><div class="muted">${statusText(c)}</div><div class="muted">${escapeHtml(c.phone||'Sem telefone')}${c.notes?' • '+escapeHtml(c.notes):''}</div><div class="grid" style="margin-top:10px">${mini('Compras',ss.length)}${mini('Total comprado',money(sum(ss,s=>+s.total||0)))}${mini('Já pagou',money(sum(ss,s=>+s.paid||0)))}${mini('Em aberto',money(sum(ss,openAmount)))}</div><div class="row" style="margin-top:6px">${sum(ss,openAmount)>0?`<button data-cust-pay="${c.id}">Registrar pagamento</button>`:''}<button class="secondary" data-sale-for="${c.id}">+ Nova venda</button><button class="secondary" data-wa="${c.id}">WhatsApp</button>${sum(ss,openAmount)>0?`<button class="secondary" data-wa-charge="${c.id}">Cobrar no WhatsApp</button>`:''}<button class="secondary" data-edit-customer="${c.id}">Editar dados</button></div>${debtCardHtml(c)}${payHistoryHtml(ss)}<h3 style="margin-top:16px">Histórico de compras</h3>`+(ss.length?Object.keys(groups).sort().reverse().map(k=>`<div class="month">${monthLabel(k)} <span class="muted">• ${money(sum(groups[k],s=>+s.total||0))}</span></div>${salesMarkup(groups[k],true)}`).join(''):'<div class="empty">Este cliente ainda não tem compras.</div>')}
function buy(id){const p=data.products.find(x=>x.id===id);if(!p)return;const q=prompt('Quantas unidades de "'+p.name+'" você comprou?','1');if(q===null)return;const qty=Math.floor(Number(q.replace(',','.')));if(!Number.isFinite(qty)||qty<1){alert('Digite uma quantidade válida.');return}const c=prompt('Quanto pagou por unidade? (R$)',String(p.cost||''));if(c===null)return;const unit=Number(c.replace(',','.'));if(!Number.isFinite(unit)||unit<=0){alert('Digite um valor maior que zero.');return}p.cost=unit;addPurchase(p,qty,unit,today());save();alert('Compra lançada em Despesas: '+money(unit*qty)+'\nEstoque agora: '+p.stock+' un.')}
document.addEventListener('click',e=>{const f=e.target.closest('[data-ficha]');if(f&&!e.target.closest('[data-del-customer],[data-pay],[data-del-sale]')){openFicha(f.dataset.ficha);return}
const sf=e.target.closest('[data-sale-for]');if(sf){go('vendas');$('#saleCustomer').value=sf.dataset.saleFor;window.scrollTo(0,0);return}
const bb=e.target.closest('[data-buy]');if(bb)buy(bb.dataset.buy)});
function periodRange(v){v=v||'mes';const n=new Date(),y=n.getFullYear(),m=n.getMonth(),iso=d=>d.toLocaleDateString('en-CA');
if(v==='mes')return[iso(new Date(y,m,1)),iso(new Date(y,m+1,0))];if(v==='mesPassado')return[iso(new Date(y,m-1,1)),iso(new Date(y,m,0))];if(v==='30d')return[iso(new Date(y,m,n.getDate()-29)),iso(n)];if(v==='ano')return[y+'-01-01',y+'-12-31'];return['0000-01-01','9999-12-31']}
function bars(items,cls,max){if(!items.length)return '<div class="empty">Sem dados no período.</div>';max=max||Math.max(...items.map(i=>i.value))||1;return items.map(i=>`<div class="bar${i.id?' link':''}" ${i.id?`data-ficha="${escapeHtml(i.id)}"`:''}><div class="lbl" title="${escapeHtml(i.label)}">${i.labelHtml||escapeHtml(i.label)}</div><div class="track"><div class="fill ${cls||''}" style="width:${Math.max(2,i.value/max*100)}%"></div></div><div class="val">${i.text}</div></div>`).join('')}
function groupBy(arr,keyFn){const g={};arr.forEach(x=>{const k=keyFn(x);(g[k]=g[k]||[]).push(x)});return g}
/* ===== Lucro e caixa por período ===== */
const isStockBuy=x=>!!(x.auto||x.category==='Reposição');
function paymentsOf(s){return Array.isArray(s.payments)&&s.payments.length?s.payments:((+s.paid||0)>0?[{date:s.date||'',amount:+s.paid}]:[])}
function stats(a,b){const inP=x=>{const d=x.date||'';return d>=a&&d<=b};const ss=data.sales.filter(inP),ex=data.expenses.filter(inP);
const sold=sum(ss,s=>+s.total||0),cogs=sum(ss,costOfSale),opex=sum(ex.filter(x=>!isStockBuy(x)),x=>+x.amount||0),buys=sum(ex.filter(isStockBuy),x=>+x.amount||0);
const received=sum(data.sales,s=>sum(paymentsOf(s).filter(inP),x=>+x.amount||0));
const recGross=sum(data.sales,s=>marginOf(s)*sum(paymentsOf(s).filter(inP),x=>+x.amount||0));
return{ss,ex,sold,cogs,gross:sold-cogs,opex,net:sold-cogs-opex,buys,received,recGross,recCost:received-recGross,recNet:recGross-opex,cash:received-buys-opex,open:sum(ss,openAmount)}}
function futureMonthsHtml(){const tm=today().slice(0,7),fut=[1,2,3].map(i=>addMonth(tm,i)),acc={},late={amt:0,luc:0};
data.sales.forEach(s=>{const mg=marginOf(s);saleReceipts(s).forEach(r=>{const k=(r.date||'').slice(0,7);if(!k||k<=tm){late.amt+=r.amount;late.luc+=r.amount*mg;return}if(!fut.includes(k))return;const o=acc[k]=acc[k]||{amt:0,luc:0};o.amt+=r.amount;o.luc+=r.amount*mg})});
const mx=Math.max(1,...fut.map(k=>(acc[k]||{}).luc||0),late.luc);const row=(lbl,o,extra)=>`<div class="bar"><div class="lbl" style="flex-basis:22%">${lbl}</div><div class="track"><div class="fill fut" style="width:${Math.max(2,o.luc/mx*100)}%"></div></div><div class="val"><span class="mv">${money(o.luc)}</span><div class="muted" style="font-size:11px;font-weight:400;text-align:right">de <span class="mv">${money(o.amt)}</span>${extra||''}</div></div></div>`;
return '<h3 style="margin:16px 0 2px;font-size:16px">Próximos meses</h3><p class="muted" style="margin:0 0 4px">Lucro das parcelas e cobranças marcadas para cada mês.</p>'+fut.map(k=>row(`${MCURTO[+k.slice(5)-1]}/${k.slice(2,4)}`,acc[k]||{amt:0,luc:0})).join('')+(late.amt>0.004?row('<span style="color:var(--red)">A cobrar</span>',late,''):'')+`<p class="muted" style="margin:6px 0 0">Total previsto: <b class="mv">${money(sum(fut,k=>(acc[k]||{}).luc||0)+late.luc)}</b> de lucro em <span class="mv">${money(sum(fut,k=>(acc[k]||{}).amt||0)+late.amt)}</span> a receber. "A cobrar" = vence este mês, está atrasado ou não tem data.</p>`}
function marginOf(s){const t=+s.total||0;return t>0?(t-costOfSale(s))/t:0}
function openTotals(){const op=data.sales.filter(s=>openAmount(s)>0.004);return{total:sum(op,openAmount),profit:sum(op,s=>openAmount(s)*marginOf(s)),n:op.length,people:new Set(op.map(s=>s.customer||('n:'+(s.customerName||s.id)))).size}}
function monthRange(k){const[y,m]=k.split('-').map(Number);return[k+'-01',new Date(y,m,0).toLocaleDateString('en-CA')]}
function addMonth(k,n){const[y,m]=k.split('-').map(Number),d=new Date(y,m-1+n,1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')}
let curMonth=today().slice(0,7);
const MCURTO=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
function renderPanel(){renderDue();renderStockBox();renderProductSummary();renderFutureBox();renderReceivable();
const cm=today().slice(0,7);if(curMonth>cm)curMonth=cm;
const[a,b]=monthRange(curMonth),P=stats(a,b),ss=P.ss,ex=P.ex;
$('#mLabel').textContent=(l=>l[0].toUpperCase()+l.slice(1))(monthLabel(curMonth))+(curMonth===cm?' (este mês)':'');$('#mNext').disabled=curMonth>=cm;
$('#mLucro').textContent=money(P.net);$('#mLucro').classList.toggle('neg',P.net<0);
$('#mLucroInfo').innerHTML=P.ss.length?P.ss.length+' venda(s) no mês • vendido <span class="mv">'+money(P.sold)+'</span>':'Nenhuma venda neste mês';
const br=(t,v,c)=>`<div class="brow ${c||''}"><span>${t}</span><span class="mv">${v}</span></div>`;
const OT=openTotals();$('#mLucroRec').textContent=money(P.recNet);$('#mLucroRec').style.color=P.recNet<0?'var(--red)':'';$('#mLucroRecInfo').innerHTML=`de <span class="mv">${money(P.received)}</span> recebidos`;
$('#mAReceber').textContent=money(OT.total);$('#mAReceberInfo').innerHTML=OT.total>0?`lucro: <span class="mv">${money(OT.profit)}</span> • ${OT.people} cliente(s)`:'ninguém devendo 🎉';
$('#profitBreak').innerHTML=br('Vendas do mês',money(P.sold))+br('− Custo dos produtos vendidos',money(P.cogs),'sub')+br('= Lucro bruto',money(P.gross),'total')+br('− Despesas da loja',money(P.opex),'sub')+br('= Lucro do mês',money(P.net),'total')+`<p class="muted" style="margin:8px 0 0">Compras de produtos (<span class="mv">${money(P.buys)}</span>) não entram aqui: o custo de cada produto só conta quando ele é vendido. Vendas não pagas contam no mês da venda.</p>`+`<h3 style="margin:16px 0 2px">Lucro recebido no mês</h3>`+br('Dinheiro recebido no mês',money(P.received))+br('− Custo dos produtos desse dinheiro',money(P.recCost),'sub')+br('= Lucro bruto recebido',money(P.recGross),'total')+br('− Despesas da loja',money(P.opex),'sub')+br('= Lucro recebido',money(P.recNet),'total')+`<p class="muted" style="margin:8px 0 0">De cada pagamento, conta só a parte que é lucro daquela venda (inclui pagamentos de vendas de meses anteriores).</p><h3 style="margin:16px 0 2px">Total a receber (hoje)</h3>`+br('Clientes ainda devem',money(OT.total))+br('− Custo dos produtos',money(OT.total-OT.profit),'sub')+br('= Lucro a receber',money(OT.profit),'total');
$('#mRecebido').textContent=money(P.received);$('#mVendido').textContent=money(P.sold);$('#mCompras').textContent=money(P.buys);$('#mDespesas').textContent=money(P.opex);$('#mSaldo').textContent=money(P.cash);$('#mSaldo').style.color=P.cash<0?'var(--red)':'';
const months=[];for(let i=5;i>=0;i--)months.push(addMonth(cm,-i));const mv=months.map(k=>stats(...monthRange(k)).net),mx=Math.max(1,...mv.map(v=>Math.abs(v)));
$('#panelMonths').innerHTML=months.slice().reverse().map((k,i)=>{const v=mv[months.length-1-i];return `<div class="bar link" data-month="${k}"><div class="lbl" style="flex-basis:22%${k===curMonth?';font-weight:700;color:var(--green)':''}">${MCURTO[+k.slice(5)-1]}/${k.slice(2,4)}</div><div class="track"><div class="fill${v<0?' exp':''}" style="width:${Math.max(2,Math.abs(v)/mx*100)}%"></div></div><div class="val mv"${v<0?' style="color:var(--red)"':''}>${money(v)}</div></div>`}).join('')+'<p class="muted" style="margin:6px 0 0">Toque em um mês para ver o detalhe no topo.</p>'+futureMonthsHtml();
const byC=groupBy(ss.filter(s=>s.customer||s.customerName),s=>s.customer||('n:'+s.customerName));
$('#panelCustomers').innerHTML=bars(Object.values(byC).map(g=>({id:data.customers.some(c=>c.id===g[0].customer)?g[0].customer:'',label:customerName(g[0].customer,g[0]),labelHtml:whoHtml(g[0]),value:sum(g,s=>+s.total||0),text:money(sum(g,s=>+s.total||0))+' • '+g.length+'x'})).sort((x,y)=>y.value-x.value).slice(0,8));
const byP=groupBy(ss.flatMap(s=>itemsOf(s).map(it=>({s,it}))),x=>x.it.product);
$('#panelProducts').innerHTML=bars(Object.values(byP).map(g=>({label:productName(g[0].it.product,g[0].it),value:sum(g,x=>+x.it.qty||1),text:sum(g,x=>+x.it.qty||1)+' un. • '+money(sum(g,x=>itemRev(x.s,x.it)))})).sort((x,y)=>y.value-x.value).slice(0,8));
const byE=groupBy(ex,x=>x.category||'Outras');
$('#panelExpenses').innerHTML=bars(Object.entries(byE).map(([k,g])=>({label:k,value:sum(g,x=>+x.amount||0),text:money(sum(g,x=>+x.amount||0))})).sort((x,y)=>y.value-x.value),'exp');
const byD=groupBy(data.sales.filter(s=>openAmount(s)>0),s=>s.customer||('n:'+(s.customerName||'')));
$('#panelDebtors').innerHTML=Object.keys(byD).length?bars(Object.values(byD).map(g=>({id:data.customers.some(c=>c.id===g[0].customer)?g[0].customer:'',label:g[0].customer||g[0].customerName?customerName(g[0].customer,g[0]):'Venda sem cliente',labelHtml:whoHtml(g[0]),value:sum(g,openAmount),text:money(sum(g,openAmount))})).sort((x,y)=>y.value-x.value),'exp'):'<div class="empty">Ninguém devendo. 🎉</div>'}
$('#mPrev').addEventListener('click',()=>{curMonth=addMonth(curMonth,-1);renderPanel()});
$('#mNext').addEventListener('click',()=>{curMonth=addMonth(curMonth,1);renderPanel()});
$('#profitToggle').addEventListener('click',e=>{const h=$('#profitBreak').classList.toggle('hidden');e.target.textContent=h?'Ver como foi calculado':'Esconder detalhes'});
document.addEventListener('click',e=>{const m=e.target.closest('[data-month]');if(m){curMonth=m.dataset.month;renderPanel();window.scrollTo({top:0,behavior:'smooth'})}});
/* ===== Olho: esconder valores ===== */
const HIDEKEY='minhaLojaLocal_hide';
function applyHide(){let h=false;try{h=localStorage.getItem(HIDEKEY)==='1'}catch(e){}document.documentElement.classList.toggle('hidev',h);$('#eyeBtn').innerHTML=`<svg class="ico"><use href="#i-${h?'eyeoff':'eye'}"/></svg>`;$('#eyeBtn').setAttribute('aria-label',h?'Mostrar valores':'Esconder valores')}
$('#eyeBtn').addEventListener('click',()=>{const h=!document.documentElement.classList.contains('hidev');try{localStorage.setItem(HIDEKEY,h?'1':'0')}catch(e){}applyHide()});applyHide();

/* ===== Tema claro/escuro ===== */
const THEME='minhaLojaLocal_theme',NOTIF='minhaLojaLocal_notified_v1';
function getTheme(){try{return localStorage.getItem(THEME)||'auto'}catch(e){return 'auto'}}
const ACCENT='minhaLojaLocal_accent_v2',DEFHUE=276;
const HUES=[['Roxo',276],['Azul',214],['Turquesa',182],['Verde',147],['Rosa',328],['Vermelho',4],['Laranja',26]];
function getAccent(){try{const v=parseInt(localStorage.getItem(ACCENT),10);return Number.isFinite(v)?v:DEFHUE}catch(e){return DEFHUE}}
const hsl=(h,s,l)=>`hsl(${h} ${s}% ${l}%)`;
function hex(h,s,l){s/=100;l/=100;const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l),f=n=>l-a*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1)));return '#'+[f(0),f(8),f(4)].map(x=>Math.round(x*255).toString(16).padStart(2,'0')).join('')}
function hueOf(hx){const r=parseInt(hx.slice(1,3),16)/255,g=parseInt(hx.slice(3,5),16)/255,b=parseInt(hx.slice(5,7),16)/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;if(!d)return DEFHUE;let h=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;h=Math.round(h*60);return (h+360)%360}
function applyTheme(){const t=getTheme(),root=document.documentElement;if(t==='auto')root.removeAttribute('data-theme');else root.setAttribute('data-theme',t);const dark=t==='dark'||(t==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches);
const h=getAccent(),st=root.style,props=['--green','--dark','--bg','--line','--text','--header','--card','--soft','--soft-text','--field','--muted','--metric','--pill-text'];let meta=dark?'#5b0a96':'#820ad1';
if(h===DEFHUE){props.forEach(p=>st.removeProperty(p))}else{const warm=h>=20&&h<=70,S=warm?90:70,Lb=warm?33:31;const v=dark?{'--green':hsl(h,S-5,Lb+25),'--dark':hsl(h,70,40),'--bg':hsl(h,10,7),'--line':hsl(h,8,18),'--text':hsl(h,15,95),'--header':hsl(h,70,24),'--card':hsl(h,8,11),'--soft':hsl(h,25,18),'--soft-text':hsl(h,70,85),'--field':hsl(h,8,25),'--muted':hsl(h,6,66),'--metric':hsl(h,15,95),'--pill-text':hsl(h,70,85)}:{'--green':hsl(h,S,Lb+6),'--dark':hsl(h,80,26),'--bg':hsl(h,12,96),'--line':hsl(h,12,92),'--text':hsl(h,20,12),'--header':hsl(h,S,Lb+6),'--card':'#fff','--soft':hsl(h,60,95),'--soft-text':hsl(h,80,28),'--field':hsl(h,12,86),'--muted':hsl(h,6,44),'--metric':hsl(h,20,12),'--pill-text':hsl(h,80,28)};Object.entries(v).forEach(([k,x])=>st.setProperty(k,x));meta=dark?hex(h,70,24):hex(h,S,Lb+6)}
const m=document.querySelector('meta[name=theme-color]');if(m)m.content=meta;renderSwatches()}
function renderSwatches(){const el=$('#swatches');if(!el)return;const cur=getAccent();el.innerHTML=HUES.map(([n,h])=>`<button type="button" class="swatch${h===cur?' sel':''}" data-hue="${h}" title="${n}" aria-label="${n}" style="background:${hsl(h,(h>=20&&h<=70)?90:70,37)}"></button>`).join('')}
function setAccent(h){try{localStorage.setItem(ACCENT,String(h))}catch(e){}applyTheme()}
document.addEventListener('click',e=>{const s=e.target.closest('.swatch');if(s)setAccent(+s.dataset.hue)});
$('#accentCustom').addEventListener('input',e=>setAccent(hueOf(e.target.value)));
$('#accentReset').addEventListener('click',()=>setAccent(DEFHUE));
applyTheme();try{matchMedia('(prefers-color-scheme: dark)').addEventListener('change',applyTheme)}catch(e){}
$('#themeSelect').value=getTheme();
$('#themeSelect').addEventListener('change',e=>{try{localStorage.setItem(THEME,e.target.value)}catch(err){}applyTheme()});
/* ===== Datas e cobranças ===== */
function daysUntil(iso){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(iso||'');if(!m)return 9999;const t=today().split('-').map(Number);return Math.round((Date.UTC(+m[1],+m[2]-1,+m[3])-Date.UTC(t[0],t[1]-1,t[2]))/864e5)}
function parseDue(v){v=String(v).trim();if(!v)return '';if(/^\d{1,3}$/.test(v)){const d=new Date();d.setDate(d.getDate()+ +v);return d.toLocaleDateString('en-CA')}const m=/^(\d{1,2})[\/\-.](\d{1,2})(?:[\/\-.](\d{2,4}))?$/.exec(v);if(!m)return null;let y=m[3]?+m[3]:new Date().getFullYear();if(y<100)y+=2000;const dt=new Date(y,+m[2]-1,+m[1]);if(dt.getMonth()!==+m[2]-1)return null;return dt.toLocaleDateString('en-CA')}
function dueList(){return allReceipts().filter(r=>r.date).map(r=>({s:r.s,date:r.date,amount:r.amount,days:daysUntil(r.date)})).filter(x=>x.days<=7).sort((a,b)=>a.days-b.days)}
function renderDue(){const el=$('#dueBox'),list=dueList();if(!list.length){el.innerHTML='';return}
const g=new Map();list.forEach(x=>{const k=x.s.customer||('s:'+x.s.id);const o=g.get(k)||{s:x.s,c:data.customers.find(c=>c.id===x.s.customer),amount:0,days:x.days,date:x.date,n:0};o.amount+=x.amount;o.n++;if(x.days<o.days){o.days=x.days;o.date=x.date}g.set(k,o)});
el.innerHTML='<div class="card"><h2>Cobranças</h2>'+[...g.values()].sort((a,b)=>a.days-b.days).map(({s,c,days,date,amount,n})=>{const tag=days<0?`<span class="pill bad">atrasada ${-days} dia(s)</span>`:days===0?'<span class="pill warn">hoje</span>':`<span class="pill">em ${days} dia(s)</span>`;return `<div class="item sale"><div class="details${c?' link" data-ficha="'+c.id:''}"><b>${whoHtml(s)}</b> ${tag}<div class="muted">${c?'':escapeHtml(saleLabel(s))+' • '}cobrar <span class="mv">${money(amount)}</span>${n>1?' ('+n+' parcelas até 7 dias)':' em '+escapeHtml(fmtDate(date))}</div></div><div class="row" style="flex:1 1 100%">${c&&c.phone?`<button class="small" data-wa-charge="${c.id}">Cobrar no WhatsApp</button>`:''}${c?`<button class="secondary small" data-cust-pay="${c.id}">Registrar pagamento</button>`:`<button class="secondary small" data-pay="${s.id}">Registrar pagamento</button>`}</div></div>`}).join('')+'</div>'}
function restockList(){return data.products.filter(p=>p.stock!==undefined&&(+p.stock||0)<=(p.minStock===undefined?2:+p.minStock)).map(p=>{const min=p.minStock===undefined?2:+p.minStock,st=+p.stock||0,target=Math.max(min*2,min+2),need=Math.max(1,target-st);return{p,st,need,cost:need*(+p.cost||0)}}).sort((a,b)=>a.st-b.st||a.p.name.localeCompare(b.p.name,'pt-BR'))}
function renderStockBox(){const el=$('#stockBox'),low=restockList();if(!low.length){el.innerHTML='';return}
el.innerHTML='<div class="card"><h2>Precisa repor</h2><p class="muted">Produtos no limite de aviso ou abaixo dele. A quantidade sugerida leva o estoque ao dobro do limite de aviso.</p>'+low.map(({p,st,need,cost})=>`<div class="item sale"><div class="details"><b>${escapeHtml(p.name)}</b> ${st<=0?'<span class="pill bad">sem estoque</span>':'<span class="pill warn">restam '+st+' un.</span>'}<div class="muted">Sugestão: comprar ${need} un.${cost>0?' • gasto estimado '+money(cost):''}</div></div><div class="row" style="flex:1 1 100%"><button class="secondary small" data-buy="${p.id}">Registrar compra</button></div></div>`).join('')+`<div class="month">Total estimado para repor: ${money(sum(low,x=>x.cost))}</div></div>`}
function renderProductSummary(){const el=$('#panelProfit');
const buys=data.expenses.filter(x=>x.auto||x.category==='Reposição'),spent=sum(buys,x=>+x.amount||0);
const costOf=costOfSale;
const sold=sum(data.sales,s=>+s.total||0),cogs=sum(data.sales,costOf),profit=sold-cogs;
const stockCost=sum(data.products.filter(p=>p.stock!==undefined),p=>Math.max(0,+p.stock||0)*(+p.cost||0)),stockProfit=sum(data.products.filter(p=>p.stock!==undefined),p=>Math.max(0,+p.stock||0)*((+p.price||0)-(+p.cost||0)));
const mini=(t,v,c)=>`<div class="card"><div class="muted">${t}</div><div class="metric" style="font-size:20px${c?';color:'+c:''}">${v}</div></div>`;
const byP=groupBy(data.sales.flatMap(s=>itemsOf(s).map(it=>({s,it}))),x=>x.it.product),rank=Object.values(byP).map(g=>({label:productName(g[0].it.product,g[0].it),value:sum(g,x=>itemRev(x.s,x.it)-itemCost(x.it)),qty:sum(g,x=>+x.it.qty||1)})).filter(x=>x.value>0).sort((a,b)=>b.value-a.value).slice(0,5);
el.innerHTML=`<div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr));margin:0">${mini('Gasto comprando produtos',money(spent))}${mini('Total vendido',money(sold))}${mini('Custo dos produtos vendidos',money(cogs))}${mini('Lucro total',money(profit),profit<0?'var(--red)':'')}${mini('Dinheiro parado em estoque',money(stockCost))}${mini('Lucro previsto do estoque',money(stockProfit))}</div><div class="muted" style="margin-top:6px">Lucro total = tudo que vendeu − o que pagou nos produtos vendidos (todo o período, sem contar despesas da loja).</div><h3 style="margin-top:14px">Produtos que mais deram lucro</h3>`+bars(rank.map(x=>({label:x.label,value:x.value,text:money(x.value)+' • '+x.qty+' un.'})))}
function updateSaleStockInfo(){const el=$('#saleStockInfo');if(!el)return;const p=data.products.find(x=>x.id===$('#saleProduct').value);if(!p){el.textContent='';return}el.textContent=p.stock===undefined?'Estoque deste produto não está sendo controlado.':'Estoque disponível: '+p.stock+' un.'}
/* ===== Notificações ===== */
function notifState(){return 'Notification' in window?Notification.permission:'unsupported'}
function updateNotifUI(){const st=notifState();$('#notifStatus').textContent=st==='granted'?'Notificações ativadas.':st==='denied'?'Notificações bloqueadas. Libere nas configurações do navegador/Android.':st==='unsupported'?'Este navegador não suporta notificações.':'Notificações desativadas.';$('#notifBtn').classList.toggle('hidden',st!=='default');$('#notifTest').classList.toggle('hidden',st!=='granted')}
async function showNotif(title,body,tag){try{const reg=navigator.serviceWorker&&await navigator.serviceWorker.getRegistration();if(reg&&reg.showNotification){await reg.showNotification(title,{body,tag,icon:'icon-roxo-192.png',badge:'icon-roxo-192.png'});return}}catch(e){}try{new Notification(title,{body,tag,icon:'icon-roxo-192.png'})}catch(e){}}
function checkDue(){if(notifState()!=='granted'||$('#app').classList.contains('hidden'))return;const t=today();let seen={};try{seen=JSON.parse(localStorage.getItem(NOTIF)||'{}')}catch(e){}const fresh=dueList().filter(x=>x.days<=0&&seen[x.s.id+'|'+x.date]!==t);if(!fresh.length)return;fresh.forEach(x=>seen[x.s.id+'|'+x.date]=t);try{localStorage.setItem(NOTIF,JSON.stringify(seen))}catch(e){}
showNotif(fresh.length===1?'Dia de cobrança':fresh.length+' cobranças para hoje',fresh.slice(0,4).map(x=>(x.s.customer||x.s.customerName?customerName(x.s.customer,x.s):'Venda sem cliente')+' — '+money(x.amount)+(x.days<0?' (atrasada)':'')).join('\n'),'cobranca-'+t)}
$('#notifBtn').addEventListener('click',async()=>{try{await Notification.requestPermission()}catch(e){}updateNotifUI();checkDue()});
$('#notifTest').addEventListener('click',()=>showNotif('Minha Loja','Teste: as notificações estão funcionando.','teste'));
setInterval(checkDue,30*60*1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){render();checkDue()}});
/* ===== WhatsApp ===== */
function waNumber(phone){let d=String(phone||'').replace(/\D/g,'');if(d.startsWith('00'))d=d.slice(2);if(d.length===10||d.length===11)d='55'+d;return d.length>=12?d:''}
function openWA(id,msg){const c=data.customers.find(x=>x.id===id);if(!c){alert('Cliente não encontrado.');return}const n=waNumber(c.phone);if(!n){alert('Cadastre o telefone de '+c.name+' (com DDD) para abrir o WhatsApp. Use "Editar dados" na ficha do cliente.');return}window.open('https://wa.me/'+n+(msg?'?text='+encodeURIComponent(msg):''),'_blank','noopener')}
function chargeMsg(c){const d=custDebt(c),first=c.name.trim().split(/\s+/)[0];let m='Olá, '+first+'! Tudo bem? Passando para lembrar do valor em aberto:\n';
if(d.dated.length){if(d.late>0.004)m+='• Vencido: '+money(d.late)+'\n';d.dated.filter(x=>x.date>=today()).slice(0,6).forEach(x=>{m+='• '+fmtDate(x.date)+': '+money(x.amount)+'\n'});if(d.undated>0.004)m+='• Sem data: '+money(d.undated)+'\n'}
else d.open.forEach(s=>{m+='• '+fmtDate(s.date)+' – '+saleLabel(s)+': '+money(openAmount(s))+'\n'});
return m+'Total: '+money(d.owed)+'\nQualquer dúvida é só me chamar. Obrigada!'}
function editProduct(id){const p=data.products.find(x=>x.id===id);if(!p)return;const n=prompt('Nome do produto:',p.name);if(n===null)return;if(!n.trim()){alert('O nome não pode ficar vazio.');return}const pr=prompt('Preço de venda (R$):',String(p.price??'').replace('.',','));if(pr===null)return;const price=parseMoney(pr);if(!Number.isFinite(price)||price<0){alert('Preço inválido.');return}const co=prompt('Quanto pagou por unidade (R$)?\nUsado para calcular o lucro das próximas vendas.',String(p.cost??0).replace('.',','));if(co===null)return;const cost=parseMoney(co||'0');if(!Number.isFinite(cost)||cost<0){alert('Valor inválido.');return}p.name=n.trim();p.price=price;p.cost=cost;save();alert('Produto salvo.')}
function editCustomer(id){const c=data.customers.find(x=>x.id===id);if(!c)return;const n=prompt('Nome do cliente:',c.name);if(n===null)return;if(!n.trim()){alert('O nome não pode ficar vazio.');return}const ph=prompt('Telefone com DDD (usado no WhatsApp):',c.phone||'');if(ph===null)return;const nt=prompt('Observações:',c.notes||'');if(nt===null)return;c.name=n.trim();c.phone=ph.trim();c.notes=nt.trim();data.sales.forEach(s=>{if(s.customer===c.id)s.customerName=c.name});save()}
document.addEventListener('click',e=>{
const w=e.target.closest('[data-wa]');if(w){openWA(w.dataset.wa);return}
const wc=e.target.closest('[data-wa-charge]');if(wc){const c=data.customers.find(x=>x.id===wc.dataset.waCharge);if(c)openWA(c.id,chargeMsg(c));return}
const ec=e.target.closest('[data-edit-customer]');if(ec){editCustomer(ec.dataset.editCustomer);return}
const du=e.target.closest('[data-due]');if(du){const s=data.sales.find(x=>x.id===du.dataset.due);if(!s)return;const v=prompt('Cobrar quando? Digite a data (dd/mm/aaaa) ou em quantos dias (ex.: 7). Deixe vazio para remover.',s.dueDate?fmtDate(s.dueDate):'');if(v===null)return;const d=parseDue(v);if(d===null){alert('Data inválida. Exemplo: 25/12/2026 ou 7.');return}s.dueDate=d;save();return}
const ep=e.target.closest('[data-edit-product]');if(ep){editProduct(ep.dataset.editProduct);return}
const sk=e.target.closest('[data-stock]');if(sk){const p=data.products.find(x=>x.id===sk.dataset.stock);if(!p)return;const q=prompt('Quantas unidades de "'+p.name+'" você tem em estoque agora?',p.stock===undefined?'':String(p.stock));if(q===null)return;const n=Math.floor(Number(q.replace(',','.')));if(!Number.isFinite(n)||n<0){alert('Digite um número válido.');return}const m=prompt('Avisar quando restar até quantas unidades?',String(p.minStock===undefined?2:p.minStock));if(m===null)return;p.stock=n;p.minStock=Math.max(0,Math.floor(Number(m.replace(',','.'))||0));save()}
});

/* ===== Classificação de clientes ===== */
const HIGHKEY='minhaLojaLocal_highN';
function highN(){try{return Math.max(2,parseInt(localStorage.getItem(HIGHKEY),10)||3)}catch(e){return 3}}
function settledDate(s){if(openAmount(s)>0)return null;const p=Array.isArray(s.payments)?s.payments:null;if(!p||!p.length)return s.date||'';let acc=0;for(const x of p.slice().sort((u,v)=>(u.date||'').localeCompare(v.date||''))){acc+=+x.amount||0;if(acc>=(+s.total||0)-0.005)return x.date||s.date||''}return p[p.length-1].date||s.date||''}
function payStatus(s){const fd=finalDue(s);if(openAmount(s)>0)return saleReceipts(s).some(r=>r.date&&daysUntil(r.date)<0)?'late':'na';const sd=settledDate(s);if(fd)return sd<=fd?'ok':'late';return sd<=(s.date||'')?'ok':'na'}
function custStats(c){const ss=salesOf(c.id),st=ss.map(payStatus),ok=st.filter(x=>x==='ok').length,late=st.filter(x=>x==='late').length;return{n:ss.length,ok,late,level:ss.length===0?'none':ss.length>=highN()?'high':'low',heart:late===0&&ok>=2}}
function nameHtml(c){const k=custStats(c);return `<span class="cn cn-${k.level}">${escapeHtml(c.name)}</span>${k.heart?' <span title="Sempre paga em dia">❤️</span>':''}`}
function whoHtml(s){const c=data.customers.find(x=>x.id===s.customer);if(c)return nameHtml(c);return s.customerName?escapeHtml(s.customerName):'Venda sem cliente'}
function statusText(c){const k=custStats(c);return (k.level==='high'?'Compra muito ('+k.n+' compras)':k.level==='low'?'Comprou pouco ('+k.n+' compra'+(k.n>1?'s':'')+')':'Ainda não comprou')+(k.heart?' • ❤️ Sempre paga em dia':'')+(k.late>0?' • ⚠️ teve atraso no pagamento':'')}
function renderLegend(){$('#custLegend').innerHTML=`<span class="cn cn-high">● Compra muito (${highN()}+ compras)</span> &nbsp; <span class="cn cn-low">● Comprou pouco</span> &nbsp; <span class="cn cn-none">● Ainda não comprou</span> &nbsp; ❤️ Sempre paga em dia`}
$('#highN').value=highN();
$('#highN').addEventListener('change',e=>{const v=Math.max(2,parseInt(e.target.value,10)||3);e.target.value=v;try{localStorage.setItem(HIGHKEY,String(v))}catch(err){}render()});

/* ===== Dívida somada do cliente e parcelamento ===== */
function custDebt(c){const t=today(),open=salesOf(c.id).filter(s=>openAmount(s)>0.004).sort((a,b)=>(a.date||'').localeCompare(b.date||''));const m=new Map();let undated=0;
open.forEach(s=>saleReceipts(s).forEach(r=>{if(r.date)m.set(r.date,(m.get(r.date)||0)+r.amount);else undated+=r.amount}));
const dated=[...m].map(([date,amount])=>({date,amount})).sort((a,b)=>a.date.localeCompare(b.date));
return{open,owed:sum(open,openAmount),dated,undated,late:sum(dated.filter(x=>x.date<t),x=>x.amount),todayAmt:sum(dated.filter(x=>x.date===t),x=>x.amount),next:dated.find(x=>x.date>=t)||null}}
function debtCardHtml(c){const d=custDebt(c);if(d.owed<=0.004)return '';const t=today();
const rows=d.dated.map(x=>`<div class="brow"><span>${fmtDate(x.date)}${x.date<t?' <span class="pill bad">atrasada</span>':x.date===t?' <span class="pill warn">hoje</span>':''}</span><span class="mv">${money(x.amount)}</span></div>`).join('')+(d.undated>0.004?`<div class="brow"><span>Sem data de cobrança</span><span class="mv">${money(d.undated)}</span></div>`:'');
const ac=c.acordo&&c.acordo.parcelas?`<div class="muted" style="margin-bottom:6px">Parcelamento feito em ${fmtDate(c.acordo.date)}: ${c.acordo.parcelas.length}x${c.acordo.entrada?' (entrada de '+money(c.acordo.entrada)+')':''}</div>`:'';
return `<div class="card" style="margin-top:14px"><h3>Resumo da dívida</h3>${ac}<div class="grid" style="margin-bottom:8px"><div><div class="muted">Deve ao todo</div><div class="metric">${money(d.owed)}</div><div class="muted">${d.open.length} compra(s)</div></div><div><div class="muted">Atrasado</div><div class="metric"${d.late>0.004?' style="-webkit-text-fill-color:var(--red);color:var(--red)"':''}>${money(d.late)}</div>${d.next?`<div class="muted">próxima: ${fmtDate(d.next.date)}</div>`:''}</div></div>${rows}<div class="row" style="margin-top:10px"><button class="small" data-acordo="${c.id}">Juntar e parcelar</button>${c.phone?`<button class="secondary small" data-wa-charge="${c.id}">Cobrar no WhatsApp</button>`:''}</div></div>`}
let acCust=null;
function acDates(first,n,int){const[y,m,d]=first.split('-').map(Number),out=[];for(let i=0;i<n;i++){let dt;if(int==='m'){const last=new Date(y,m-1+i+1,0).getDate();dt=new Date(y,m-1+i,Math.min(d,last))}else dt=new Date(y,m-1,d+i*(int==='q'?15:7));out.push(dt.toLocaleDateString('en-CA'))}return out}
function acSel(){return $$('#acSales input:checked').map(i=>data.sales.find(s=>s.id===i.value)).filter(Boolean).sort((a,b)=>(a.date||'').localeCompare(b.date||''))}
function acPlan(){const S=acSel(),owedC=Math.round(sum(S,openAmount)*100),entC=Math.round((+$('#acEntrada').value||0)*100),n=+$('#acN').value||1,first=$('#acFirst').value,restC=owedC-entC;
if(!S.length)return{err:'Escolha pelo menos uma compra.',S,owedC};if(entC<0||entC>owedC)return{err:'A entrada não pode ser maior que o total devendo.',S,owedC};if(restC>0&&!first)return{err:'Escolha a data da 1ª parcela.',S,owedC};
const base=Math.floor(restC/n),inst=restC>0?Array.from({length:n},(_,i)=>base+(i===n-1?restC-base*n:0)):[],dates=restC>0?acDates(first,n,$('#acInt').value):[];
return{S,owedC,entC,restC,n,parc:inst.map((c,i)=>({date:dates[i],cents:c}))}}
function acPreview(){const P=acPlan();$('#acTotal').textContent=money((P.owedC||0)/100);if(P.err){$('#acPrev').innerHTML=`<div class="notice">${escapeHtml(P.err)}</div>`;$('#acSave').disabled=true;return}$('#acSave').disabled=false;
$('#acPrev').innerHTML=(P.entC?`<div class="brow"><span>Entrada hoje</span><span>${money(P.entC/100)}</span></div>`:'')+(P.restC>0?P.parc.map((x,i)=>`<div class="brow"><span>${i+1}ª parcela • ${fmtDate(x.date)}</span><span>${money(x.cents/100)}</span></div>`).join(''):'<div class="brow"><span>Quita tudo hoje 🎉</span><span></span></div>')}
function openAcordo(id){const c=data.customers.find(x=>x.id===id);if(!c)return;const d=custDebt(c);if(d.owed<=0.004){alert('Este cliente não tem valor em aberto.');return}acCust=id;
$('#acWho').textContent=c.name+' deve '+money(d.owed)+' em '+d.open.length+' compra(s). Junte tudo e divida em parcelas.';
$('#acSales').innerHTML=d.open.map(s=>`<label class="brow" style="justify-content:flex-start;gap:10px;margin:0;color:var(--text);font-weight:400;cursor:pointer"><input type="checkbox" value="${s.id}" checked style="width:20px;height:20px;flex:0 0 auto;accent-color:var(--green)"><span style="flex:1;min-width:0">${fmtDate(s.date)} • ${escapeHtml(saleLabel(s))}</span><span>${money(openAmount(s))}</span></label>`).join('');
$('#acEntrada').value='';$('#acN').innerHTML=[1,2,3,4,5,6,7,8,9,10,11,12,18,24].map(n=>`<option value="${n}">${n}x</option>`).join('');$('#acN').value='3';
const f=new Date();f.setMonth(f.getMonth()+1);$('#acFirst').value=f.toLocaleDateString('en-CA');$('#acInt').value='m';acPreview();$('#acordoModal').classList.remove('hidden')}
function closeAcordo(){acCust=null;$('#acordoModal').classList.add('hidden')}
['#acSales','#acEntrada','#acN','#acFirst','#acInt'].forEach(k=>{$(k).addEventListener('input',acPreview);$(k).addEventListener('change',acPreview)});
document.addEventListener('click',e=>{const a=e.target.closest('[data-acordo]');if(a){openAcordo(a.dataset.acordo);return}if(e.target.closest('[data-ac-cancel]'))closeAcordo()});
$('#acordoModal').addEventListener('click',e=>{if(e.target===$('#acordoModal'))closeAcordo()});
$('#acSave').addEventListener('click',()=>{const c=data.customers.find(x=>x.id===acCust);if(!c){closeAcordo();return}const P=acPlan();if(P.err){alert(P.err);return}const d=today(),pid=uid();
let ent=P.entC;const rem=new Map();for(const s of P.S){let o=Math.round(openAmount(s)*100);if(ent>0){const take=Math.min(ent,o);s.payments=Array.isArray(s.payments)?s.payments:(s.paid>0?[{date:s.date||d,amount:+s.paid}]:[]);s.payments.push({date:d,amount:take/100,pid});s.paid=+((Math.round((+s.paid||0)*100)+take)/100).toFixed(2);o-=take;ent-=take}rem.set(s.id,o)}
const q=P.parc.map(x=>({...x}));let qi=0;for(const s of P.S){let o=rem.get(s.id);const parts=[];while(o>0&&qi<q.length){const take=Math.min(o,q[qi].cents);const last=parts[parts.length-1];if(last&&last.date===q[qi].date)last.c+=take;else parts.push({date:q[qi].date,c:take});o-=take;q[qi].cents-=take;if(q[qi].cents<=0)qi++}
s.parcelas=parts.map(x=>({date:x.date,amount:x.c/100}));s.dueDate=parts.length?parts[0].date:''}
c.acordo={date:d,entrada:P.entC/100,total:P.restC/100,parcelas:P.parc.map(x=>({date:x.date,amount:x.cents/100})),sales:P.S.map(s=>s.id)};
closeAcordo();save();
const msg='Olá, '+c.name.trim().split(/\s+/)[0]+'! Tudo certo? Como combinamos, juntei suas compras em aberto ('+money(P.owedC/100)+').'+(P.entC?'\nEntrada paga hoje: '+money(P.entC/100)+'.':'')+(P.restC>0?'\nFica assim:\n'+P.parc.map((x,i)=>(i+1)+'ª parcela – '+fmtDate(x.date)+' – '+money(x.cents/100)).join('\n'):'\nTudo quitado. Obrigada!')+'\nQualquer dúvida é só me chamar. Obrigada! 💜';
if(c.phone&&confirm('Parcelamento salvo! Enviar o combinado para '+c.name+' no WhatsApp?'))openWA(c.id,msg);else alert('Parcelamento salvo'+(P.restC>0?': '+P.n+'x de '+money(P.parc[0].cents/100):'')+'.')});
/* ===== Painel automático de clientes ===== */
function renderCustPanel(){const el=$('#custPanel');if(!el)return;const t=today(),cm=t.slice(0,7),CS=data.customers;
if(!CS.length){el.innerHTML='';return}
const info=CS.map(c=>{const ss=salesOf(c.id),rs=ss.flatMap(s=>saleReceipts(s).map(r=>({...r,s}))),late=rs.filter(r=>r.date&&r.date<t);const last=ss.reduce((x,s)=>(s.date||'')>x?(s.date||''):x,'');
return{c,ss,n:ss.length,tot:sum(ss,s=>+s.total||0),op:sum(ss,openAmount),lateAmt:sum(late,r=>r.amount),lateDays:late.length?Math.max(...late.map(r=>-daysUntil(r.date))):0,last,month:ss.some(s=>(s.date||'').slice(0,7)===cm)}});
const owing=info.filter(x=>x.op>0.004),lateL=info.filter(x=>x.lateAmt>0.004).sort((a,b)=>b.lateDays-a.lateDays||b.lateAmt-a.lateAmt),buyers=info.filter(x=>x.month).length;
const gone=info.filter(x=>x.n&&x.last&&daysUntil(x.last)<-60).sort((a,b)=>a.last.localeCompare(b.last));
const tile=(t,v,sub)=>`<div class="card"><div class="muted">${t}</div><div class="metric">${v}</div>${sub?`<div class="muted">${sub}</div>`:''}</div>`;
const act=(x,btns)=>`<div class="item sale"><div class="details link" data-ficha="${x.c.id}"><b>${nameHtml(x.c)}</b> ${btns[0]}<div class="muted">${btns[1]}</div></div><div class="row" style="flex:1 1 100%">${btns[2]}</div></div>`;
let h=`<div class="card"><h2>Painel de clientes</h2><div class="grid">${tile('Clientes',CS.length)}${tile('Compraram no mês',buyers)}${tile('Devendo',owing.length,'<span class="mv">'+money(sum(owing,x=>x.op))+'</span>')}${tile('Atrasados',lateL.length,'<span class="mv">'+money(sum(lateL,x=>x.lateAmt))+'</span>')}</div></div>`;
h+=`<div class="card"><h2>🔔 Cobrar agora</h2>`+(lateL.length?lateL.slice(0,8).map(x=>act(x,[`<span class="pill bad">atrasado ${x.lateDays} dia(s)</span>`,`Atrasado: <span class="mv">${money(x.lateAmt)}</span> • deve ao todo <span class="mv">${money(x.op)}</span>`,(x.c.phone?`<button class="small" data-wa-charge="${x.c.id}">Cobrar no WhatsApp</button>`:'')+`<button class="secondary small" data-cust-pay="${x.c.id}">Registrar pagamento</button>`])).join('')+(lateL.length>8?`<div class="muted">+ ${lateL.length-8} cliente(s) atrasado(s)</div>`:''):'<div class="empty">Ninguém atrasado. 🎉</div>')+`</div>`;
const best=info.filter(x=>x.n).sort((a,b)=>b.tot-a.tot).slice(0,5);
h+=`<div class="card"><h2>🏆 Melhores clientes</h2>`+bars(best.map(x=>({id:x.c.id,label:x.c.name,labelHtml:nameHtml(x.c),value:x.tot,text:money(x.tot)+' • '+x.n+'x'})))+`</div>`;
h+=`<div class="card"><h2>💤 Sumidos</h2><p class="muted" style="margin-top:-6px">Compraram antes e não voltam há mais de 60 dias.</p>`+(gone.length?gone.slice(0,6).map(x=>act(x,['',`Última compra: ${fmtDate(x.last)} (há ${-daysUntil(x.last)} dias) • ${x.n} compra(s)`,x.c.phone?`<button class="secondary small" data-wa-hello="${x.c.id}">Chamar no WhatsApp</button>`:'<span class="muted">Sem telefone</span>'])).join(''):'<div class="empty">Ninguém sumido. 👏</div>')+`</div>`;
el.innerHTML=h}
document.addEventListener('click',e=>{const b=e.target.closest('[data-wa-hello]');if(!b)return;const c=data.customers.find(x=>x.id===b.dataset.waHello);if(c)openWA(c.id,'Oi, '+c.name.trim().split(/\s+/)[0]+'! Tudo bem? Faz tempo que não conversamos. Chegaram novidades por aqui, quer que eu te mostre? 😊')});
/* ===== Ordenação da lista de clientes ===== */
const SORTKEY='minhaLojaLocal_custSort';let lastL='';
function custSort(){return 'nome'}
function sortedCustomers(){const m=custSort(),cmp=(a,b)=>a.name.localeCompare(b.name,'pt-BR',{sensitivity:'base'});const arr=data.customers.slice();
const I=new Map(arr.map(c=>{const ss=salesOf(c.id);return[c.id,{n:ss.length,op:sum(ss,openAmount),tot:sum(ss,s=>+s.total||0),last:ss.reduce((x,s)=>(s.date||'')>x?(s.date||''):x,'')}]}));
const by={az:cmp,za:(a,b)=>cmp(b,a),mais:(a,b)=>I.get(b.id).n-I.get(a.id).n||cmp(a,b),valor:(a,b)=>I.get(b.id).tot-I.get(a.id).tot||cmp(a,b),aberto:(a,b)=>I.get(b.id).op-I.get(a.id).op||cmp(a,b),recente:(a,b)=>I.get(b.id).last.localeCompare(I.get(a.id).last)||cmp(a,b)};
return arr.sort(by[m]||cmp)}
function letterHdr(c){const m=custSort();if(m!=='az'&&m!=='za')return '';let ch=(c.name.trim()[0]||'#').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase();if(!/[A-Z]/.test(ch))ch='#';if(ch===lastL)return '';lastL=ch;return `<div class="month" data-letter>${ch}</div>`}
function filterCustomers(){const q=normQ($('#customerSearch').value),qd=q.replace(/\D/g,'');let n=0;$$('#customersList>*').forEach(el=>{const t=normQ(el.dataset.q||'');const show=!!q&&!!el.dataset.q&&(t.includes(q)||(qd.length>=3&&t.includes(qd)));el.classList.toggle('hidden',!show);if(show)n++});$('#custHint').textContent=!q?(data.customers.length?'Digite o nome ou o telefone para encontrar um cliente.':'Nenhum cliente cadastrado ainda. Toque em + Novo cliente.'):n?n+' cliente(s) encontrado(s)':'Nenhum cliente encontrado com esse nome.';$('#custHint').style.display=q&&n?'none':''}


/* ===== Visual 3D futurista e sons ===== */
const SNDKEY='minhaLojaLocal_sound';
const soundOn=()=>{try{return localStorage.getItem(SNDKEY)!=='off'}catch(e){return true}};
const FXKEY='minhaLojaLocal_fx2';const fxOn=()=>{try{return localStorage.getItem(FXKEY)!=='off'}catch(e){return true}};
function applyFx(){document.documentElement.classList.toggle('fx3d',fxOn())}applyFx();
$('#fxSelect').value=fxOn()?'on':'off';$('#fxSelect').addEventListener('change',e=>{try{localStorage.setItem(FXKEY,e.target.value)}catch(err){}applyFx()});
$('#soundSelect').value=soundOn()?'on':'off';
$('#soundSelect').addEventListener('change',e=>{try{localStorage.setItem(SNDKEY,e.target.value)}catch(err){}playSound('ok')});
let audioCtx=null;
const sGet=(k,d)=>{try{const v=localStorage.getItem(k);return v===null?d:v}catch(e){return d}},sSet=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const SNDVOL='minhaLojaLocal_soundVol',SNDSTY='minhaLojaLocal_soundStyle';
const sndVol=()=>{const v=+sGet(SNDVOL,'1');return Number.isFinite(v)?Math.min(1,Math.max(0,v)):1},sndStyle=()=>sGet(SNDSTY,'raio');
let sndMaster=null,sndPost=null,noiseBuf=null;
function sndCtx(){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;audioCtx=audioCtx||new AC();if(audioCtx.state==='suspended')audioCtx.resume();
if(!sndMaster){const c=audioCtx.createDynamicsCompressor();c.threshold.value=-14;c.knee.value=4;c.ratio.value=12;c.attack.value=.001;c.release.value=.1;sndMaster=audioCtx.createGain();sndMaster.gain.value=3.2;sndPost=audioCtx.createGain();sndMaster.connect(c);c.connect(sndPost);sndPost.connect(audioCtx.destination)}
sndPost.gain.value=sndVol()*1.12;return audioCtx}
function tone(freq,dur,type,vol,when,slide){const ac=sndCtx();if(!ac)return;const t=ac.currentTime+(when||0),o=ac.createOscillator(),g=ac.createGain();o.type=type||'sine';o.frequency.setValueAtTime(freq,t);if(slide)o.frequency.exponentialRampToValueAtTime(slide,t+dur);g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(Math.min(.9,(vol||.05)*10),t+.006);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);o.connect(g);g.connect(sndMaster);o.start(t);o.stop(t+dur+.03)}
function noise(dur,vol,when,type,f1,f2){const ac=sndCtx();if(!ac)return;if(!noiseBuf){noiseBuf=ac.createBuffer(1,ac.sampleRate*1.5,ac.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
const t=ac.currentTime+(when||0),src=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();src.buffer=noiseBuf;f.type=type||'highpass';f.frequency.setValueAtTime(f1||2000,t);if(f2)f.frequency.exponentialRampToValueAtTime(f2,t+dur);
g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.003);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);src.connect(f);f.connect(g);g.connect(sndMaster);src.start(t,Math.random()*.8);src.stop(t+dur+.03)}
function zap(big){noise(big?.2:.14,.95,0,'highpass',4000,900);noise(big?.25:.18,.9,0,'bandpass',1400,500);tone(2600,big?.18:.14,'sawtooth',.08,0,60);tone(1800,.1,'square',.05,.01,200);noise(.07,.9,.03,'bandpass',2600);if(big){noise(.5,.8,.05,'lowpass',900,60);tone(90,.45,'triangle',.08,.05,38)}}
function playSound(kind){if(!soundOn()||sndVol()<=0)return;try{
if(sndStyle()==='raio'){
if(kind==='tick')zap();
else if(kind==='sec')zap();
else if(kind==='nav'){zap();noise(.18,.5,.04,'lowpass',700,90)}
else if(kind==='danger')zap(true);
else if(kind==='warn'){zap();noise(.3,.6,.08,'lowpass',500,60)}
else if(kind==='ok'){zap();tone(880,.12,'sine',.06,.08);tone(1320,.2,'sine',.06,.17)}
return}
if(kind==='tick')tone(880,.06,'triangle',.05,0,1320);
else if(kind==='sec')tone(700,.05,'triangle',.04,0,950);
else if(kind==='nav')tone(520,.08,'sine',.05,0,820);
else if(kind==='danger')tone(240,.15,'sawtooth',.035,0,110);
else if(kind==='warn'){tone(300,.1,'square',.025);tone(240,.14,'square',.025,.11)}
else if(kind==='ok'){tone(660,.09,'sine',.06);tone(990,.16,'sine',.06,.09)}
}catch(e){}}
const VIBKEY='minhaLojaLocal_vib',VIBM={fraco:.5,medio:1,forte:2};const vibLvl=()=>sGet(VIBKEY,'medio');
function vib(kind){const m=VIBM[vibLvl()];if(!m||!navigator.vibrate)return;const b=Math.round(28*m);try{navigator.vibrate(kind==='danger'?[b*2,50,b*3]:kind==='warn'?[b,60,b]:kind==='ok'?[b,40,b*2]:kind==='nav'?Math.round(b*1.3):b)}catch(e){}}
function fillSndUI(){$('#vibSelect').value=vibLvl();$('#soundStyle').value=sndStyle();$('#soundVol').value=sndVol();$('#soundVolVal').textContent=Math.round(sndVol()*100)+'%'}
$('#soundStyle').addEventListener('change',e=>{sSet(SNDSTY,e.target.value);fillSndUI();playSound('tick')});
$('#soundVol').addEventListener('input',e=>{sSet(SNDVOL,e.target.value);fillSndUI()});$('#soundVol').addEventListener('change',()=>playSound('tick'));
$('#soundTest').addEventListener('click',()=>setTimeout(()=>playSound('danger'),120));
fillSndUI();
$('#vibSelect').addEventListener('change',e=>{sSet(VIBKEY,e.target.value);vib('ok');if(!navigator.vibrate)alert('Este celular ou navegador não permite vibrar pelo app (o iPhone não permite).')});
document.addEventListener('pointerdown',e=>{const b=e.target.closest('button');if(b){if(b.disabled)return;const k=b.closest('#nav')?'nav':b.classList.contains('danger')?'danger':b.classList.contains('secondary')?'sec':'tick';playSound(k);vib(k);return}if(e.target.closest('.link,[data-ficha],[data-open-prod]')){playSound('sec');vib('sec')}},true);
const _alert=window.alert.bind(window);window.alert=m=>{const k=/salv|lançad|restaurad|ativad|funcionando|registrad|pronto|achei/i.test(String(m))?'ok':'warn';playSound(k);vib(k);_alert(m)};

const normQ=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim();
/* ===== Pagamento por cliente (abate o saldo devedor) ===== */
function parseMoney(v){v=String(v).trim().replace(/[R$\s]/g,'');if(v.includes(','))v=v.replace(/\./g,'').replace(',','.');return Number(v)}
function customerPay(id){const c=data.customers.find(x=>x.id===id);if(!c)return;const open=salesOf(c.id).filter(s=>openAmount(s)>0).sort((x,y)=>(x.date||'').localeCompare(y.date||''));const owed=Math.round(sum(open,openAmount)*100);if(!owed){alert('Este cliente não tem valor em aberto.');return}
const D=custDebt(c),dueNow=Math.round((D.late+D.todayAmt)*100),nextC=D.next?Math.round(D.next.amount*100):0,sug=dueNow>0?dueNow:(nextC>0?nextC:owed);
const v=prompt('Quanto '+c.name+' pagou agora?\nSaldo devedor: '+money(owed/100)+(dueNow>0?'\nVencido até hoje: '+money(dueNow/100):(D.next?'\nPróxima parcela: '+money(D.next.amount)+' em '+fmtDate(D.next.date):''))+'\nO valor abate do saldo, começando pelas compras mais antigas.',(Math.min(sug,owed)/100).toFixed(2).replace('.',','));if(v===null)return;
const n=parseMoney(v);if(!Number.isFinite(n)||n<=0){alert('Digite um valor maior que zero.');return}const cents=Math.round(n*100);if(cents>owed){alert('O valor é maior que o saldo devedor ('+money(owed/100)+'). Digite até esse valor.');return}
let rest=cents;const pid=uid(),d=today();for(const s of open){if(rest<=0)break;const take=Math.min(rest,Math.round(openAmount(s)*100));s.payments=Array.isArray(s.payments)?s.payments:(s.paid>0?[{date:s.date||d,amount:+s.paid}]:[]);s.payments.push({date:d,amount:take/100,pid});s.paid=+((Math.round((+s.paid||0)*100)+take)/100).toFixed(2);rest-=take}
save();alert('Pagamento de '+money(cents/100)+' registrado. Saldo devedor agora: '+money((owed-cents)/100)+'.')}
document.addEventListener('click',e=>{const b=e.target.closest('[data-cust-pay]');if(b)customerPay(b.dataset.custPay)});
function payHistoryHtml(ss){const g=new Map();let i=0;ss.forEach(s=>{const p=Array.isArray(s.payments)&&s.payments.length?s.payments:(s.paid>0?[{date:s.date,amount:+s.paid}]:[]);p.forEach(x=>{const k=x.pid||('l'+(i++));const o=g.get(k)||{date:x.date||'',amount:0};o.amount+=+x.amount||0;g.set(k,o)})});const list=[...g.values()];if(!list.length)return '';list.sort((x,y)=>y.date.localeCompare(x.date));const tot=sum(list,x=>x.amount);return `<h3 style="margin-top:16px">Pagamentos recebidos <span class="muted">• ${money(tot)}</span></h3>`+list.slice(0,10).map(x=>`<div class="item"><div class="details">${escapeHtml(fmtDate(x.date))}</div><b>${money(x.amount)}</b></div>`).join('')+(list.length>10?`<div class="muted">+ ${list.length-10} pagamentos mais antigos</div>`:'')}
/* ===== Produtos: ordem alfabética e busca ===== */
let lastP='';
function letterHdrP(p){let ch=(p.name.trim()[0]||'#').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase();if(!/[A-Z]/.test(ch))ch='#';if(ch===lastP)return '';lastP=ch;return `<div class="month" data-letter>${ch}</div>`}
let pFilter='';
function stockPill(p){const low=p.minStock===undefined?2:+p.minStock;return p.stock===undefined?'<span class="pill">sem controle</span>':+p.stock<=0?'<span class="pill bad">esgotado</span>':+p.stock<=low?`<span class="pill warn">${p.stock} un.</span>`:`<span class="pill">${p.stock} un.</span>`}
function pbar(p,value,max,text,cls,attrs){const dn=data.products.filter(x=>pkey(x.name)===pkey(p.name)).length;return `<div class="bar link${attrs?' hidden':''}" data-open-prod="${p.id}" ${attrs||''}><div class="lbl" title="${escapeHtml(p.name)}">${dn>1?'⚠️ ':''}${escapeHtml(p.name)}</div><div class="track"><div class="fill ${cls||''}" style="width:${Math.max(2,Math.min(100,value/(max||1)*100))}%"></div></div><div class="val">${text}</div></div>`}
function prodRow(p,mx){const ps=pStat(p),st=ps.st;const cls=st===null?'':st<=0?'out':st<=ps.low?'exp':'';const t=st===null?'—':st<=0?'<span style="color:#d33">esgotado</span>':st+' un.';return pbar(p,st===null?0:st,mx,t+' • <span class="mv">'+money(p.price)+'</span>',cls,`data-q="${escapeHtml(p.name)}" data-pf="${ps.tags.join(' ')}"`)}
function openProd(id){const p=data.products.find(x=>x.id===id);if(!p)return;const ps=pStat(p),lu=(+p.price||0)-(+p.cost||0),mg=+p.price>0?Math.round(lu/(+p.price)*100):0;
const st=(t,v)=>`<div class="pst"><div class="muted">${t}</div><b>${v}</b></div>`;
$('#prodBody').innerHTML=`<h2 style="margin-bottom:4px">${escapeHtml(p.name)}</h2><div>${stockPill(p)}</div><div class="pstats">${st('Vendo por','<span class="mv">'+money(p.price)+'</span>')}${st('Paguei','<span class="mv">'+money(p.cost)+'</span>')}${st('Lucro por un.','<span class="mv">'+money(lu)+'</span> <span class="muted">('+mg+'%)</span>')}${st('Estoque',ps.st===null?'—':ps.st+' un.')}${st('Vendidas no mês',ps.month)}${st('Vendidas no total',ps.total)}</div><p class="muted" style="margin:8px 2px">${ps.last?'Última venda: '+fmtDate(ps.last)+(daysUntil(ps.last)>=0?' (hoje)':' (há '+(-daysUntil(ps.last))+' dia(s))'):'Ainda não vendeu.'}${ps.st>0?' • Em estoque vale <span class="mv">'+money(ps.st*(+p.price||0))+'</span>':''}</p>
<div class="row"><button class="small" data-sell-prod="${p.id}">Vender</button><button class="secondary small" data-buy="${p.id}">Registrar compra</button><button class="secondary small" data-stock="${p.id}">Ajustar estoque</button><button class="secondary small" data-edit-product="${p.id}">Editar</button><button class="danger small" data-del-product="${p.id}">Excluir</button></div><button type="button" class="secondary" data-close-prod style="width:100%;margin-top:10px">Fechar</button>`;
$('#prodModal').classList.remove('hidden')}
document.addEventListener('click',e=>{if(e.target.closest('button,a'))return;const c=e.target.closest('[data-open-prod]');if(c)openProd(c.dataset.openProd)});
$('#prodModal').addEventListener('click',e=>{if(e.target===$('#prodModal')||e.target.closest('button'))$('#prodModal').classList.add('hidden')},true);
document.addEventListener('click',e=>{const b=e.target.closest('[data-sell-prod]');if(!b)return;go('vendas');setTimeout(()=>{const sel=$('#saleProduct');sel.value=b.dataset.sellProd;sel.dispatchEvent(new Event('change'));$('#saleForm').scrollIntoView({block:'start'})},50)});

function pStat(p){const t=today(),cm=t.slice(0,7);let month=0,total=0,last='';data.sales.forEach(sl=>{const its=sl.items||(sl.product?[{product:sl.product,qty:sl.qty}]:[]);its.forEach(i=>{if(i.product!==p.id)return;const q=+i.qty||0;total+=q;if((sl.date||'').slice(0,7)===cm)month+=q;if((sl.date||'')>last)last=sl.date||''})});
const st=p.stock===undefined?null:+p.stock,low=p.minStock===undefined?2:+p.minStock,tags=['all'];if(st!==null&&st<=0)tags.push('out');else if(st!==null&&st<=low)tags.push('low');if(st>0&&(!last||daysUntil(last)<-60))tags.push('stop');if(month>0)tags.push('hot');return{month,total,last,st,low,tags}}
const PF={all:'Todos',low:'Acabando',out:'Sem estoque',stop:'Parados',hot:'Vendidos no mês'};
function filterProducts(){const q=normQ($('#productSearch').value);let hdr=null,any=false,n=0;const flush=()=>{if(hdr)hdr.classList.toggle('hidden',!any)};$$('#productsList>*').forEach(el=>{if(el.hasAttribute('data-letter')){flush();hdr=el;any=false}else if(el.dataset.q){const show=(!!q||!!pFilter)&&normQ(el.dataset.q).includes(q)&&(!pFilter||(el.dataset.pf||'').split(' ').includes(pFilter));el.classList.toggle('hidden',!show);if(show){any=true;n++}}else el.classList.add('hidden')});flush();
const cnt=k=>data.products.filter(p=>pStat(p).tags.includes(k)).length;$('#pfChips').innerHTML=data.products.length?Object.keys(PF).map(k=>`<button type="button" data-pfilter="${k}" class="${pFilter===k?'on':''}">${PF[k]} ${cnt(k)}</button>`).join(''):'';
const h=$('#prodHint');h.textContent=!data.products.length?'Nenhum produto cadastrado ainda. Toque em + Novo produto.':!(q||pFilter)?'Digite o nome ou toque num filtro para ver os produtos.':n?n+' produto(s)'+(pFilter?' • '+PF[pFilter]:''):'Nenhum produto encontrado.';h.style.display=(q||pFilter)&&n?'none':''}
function renderProdPanel(){const el=$('#prodPanel');if(!el)return;const PS=data.products;if(!PS.length){el.innerHTML='';return}
const info=PS.map(p=>({p,...pStat(p)}));const ctl=info.filter(x=>x.st!==null&&x.st>0);
const units=sum(ctl,x=>x.st),vCost=sum(ctl,x=>x.st*(+x.p.cost||0)),vSale=sum(ctl,x=>x.st*(+x.p.price||0));
const out=info.filter(x=>x.tags.includes('out')),low=info.filter(x=>x.tags.includes('low')),stop=info.filter(x=>x.tags.includes('stop')).sort((a,b)=>(a.last||'').localeCompare(b.last||'')||b.st*(+b.p.cost||0)-a.st*(+a.p.cost||0));
const tile=(t,v,sub,f)=>`<div class="card${f?' ptile':''}" ${f?`data-pfilter="${f}"`:''}><div class="muted">${t}</div><div class="metric">${v}</div>${sub?`<div class="muted">${sub}</div>`:''}</div>`;
let h=`<div class="card"><h2>Painel de produtos</h2><div class="grid">${tile('Produtos',PS.length,'',  'all')}${tile('Unidades em estoque',units)}${tile('Estoque vale',`<span class="mv">${money(vSale)}</span>`,'paguei <span class="mv">'+money(vCost)+'</span>')}${tile('Lucro guardado',`<span class="mv">${money(vSale-vCost)}</span>`,'se vender tudo')}${tile('Acabando',low.length,'toque para ver','low')}${tile('Sem estoque',out.length,'toque para ver','out')}</div></div>`;
const rep=[...out.filter(x=>x.total>0).sort((a,b)=>b.month-a.month||b.total-a.total),...low.sort((a,b)=>b.month-a.month||a.st-b.st)];
const rmx=Math.max(1,...rep.map(x=>Math.max(x.low,1)*2));
h+=`<div class="card"><h2>Repor agora</h2>`+(rep.length?rep.slice(0,6).map(x=>pbar(x.p,Math.max(0,x.st),rmx,(x.st<=0?'<span style="color:#d33">esgotado</span>':x.st+' un.')+(x.month?' • 🔥'+x.month:''),x.st<=0?'out':'exp')).join(''):'<div class="empty">Estoque em dia. 👏</div>')+`</div>`;
const top=info.filter(x=>x.month>0).sort((a,b)=>b.month-a.month).slice(0,5),tmx=top.length?top[0].month:1;
h+=`<div class="card"><h2>Mais vendidos do mês</h2>`+(top.length?top.map(x=>pbar(x.p,x.month,tmx,x.month+' un.')).join(''):'<div class="empty">Nenhuma venda neste mês ainda.</div>')+`</div>`;
const smx=Math.max(1,...stop.map(x=>x.st*(+x.p.cost||0)));
h+=`<div class="card"><h2>Parados há mais de 60 dias</h2>`+(stop.length?stop.slice(0,5).map(x=>pbar(x.p,x.st*(+x.p.cost||0),smx,x.st+' un. • <span class="mv">'+money(x.st*(+x.p.cost||0))+'</span>','exp')).join('')+'<p class="muted">Que tal uma promoção?</p>':'<div class="empty">Nada parado. 🎉</div>')+`</div>`;
h+='<p class="muted" style="margin:0 6px 12px">Toque em um produto para ver os detalhes.</p>';
el.innerHTML=h}
document.addEventListener('click',e=>{const b=e.target.closest('[data-pfilter]');if(!b)return;const k=b.dataset.pfilter;pFilter=pFilter===k&&b.closest('#pfChips')?'':k;filterProducts();if(!b.closest('#pfChips'))$('#productSearch').closest('.card').scrollIntoView({behavior:'smooth',block:'start'})});
$('#productSearch').addEventListener('input',()=>{if(!$('#productSearch').value&&pFilter==='all')pFilter=''});
function showNewProd(open){$('#newProdBox').classList.toggle('hidden',!open);$('#newProdToggle').classList.toggle('hidden',open);if(open)setTimeout(()=>{$('#newProdBox').scrollIntoView({behavior:'smooth',block:'start'})},30)}
$('#newProdToggle').addEventListener('click',()=>{showNewProd(true);setTimeout(()=>$('#productForm').elements.name.focus(),300)});$('#newProdClose').addEventListener('click',()=>showNewProd(false));
$('#productSearch').addEventListener('input',filterProducts);
/* ===== v9: sem senha, produtos A-Z, editar venda, a receber por mês, despesas pessoais ===== */
try{localStorage.removeItem(AUTH)}catch(e){}
const sortedProducts=()=>data.products.slice().sort((x,y)=>x.name.localeCompare(y.name,'pt-BR',{sensitivity:'base'}));
function setDateMax(){const t=today();['#saleForm','#editSaleForm','#personalForm'].forEach(s=>{const el=$(s)&&$(s).elements.date;if(el)el.max=t})}
$('#saleProductSearch').addEventListener('input',()=>{render();fillTotal();updateSaleStockInfo()});

/* --- Vendas com data futura (explica "vendi em dezembro" estando em novembro) --- */
function renderFutureBox(){const el=$('#futureBox'),t=today(),fut=data.sales.filter(s=>(s.date||'')>t).sort((a,b)=>a.date.localeCompare(b.date));
if(!fut.length){el.innerHTML='';return}
el.innerHTML='<div class="card"><h2>⚠️ Vendas com data futura</h2><p class="muted">Estas vendas estão com data depois de hoje ('+escapeHtml(fmtDate(t))+'), por isso aparecem em meses que ainda não chegaram. Provavelmente a data foi digitada errado. Toque em Corrigir data.</p>'+fut.map(s=>`<div class="item sale"><div class="details"><b>${escapeHtml(saleLabel(s))}</b> — ${money(s.total)}<div class="muted">Data lançada: ${escapeHtml(fmtDate(s.date))} • ${whoHtml(s)}</div></div><div class="row" style="flex:1 1 100%"><button class="small" data-edit-sale="${s.id}">Corrigir data</button></div></div>`).join('')+'</div>'}

/* --- Vários produtos em uma venda --- */
function normalizeSales(){data.sales.forEach(s=>{if(Array.isArray(s.items)&&s.items.length)return;s.items=[{product:s.product||'',productName:s.productName||'',qty:+s.qty||1,total:+s.total||0,costUnit:s.costUnit!=null?+s.costUnit:(data.products.find(p=>p.id===s.product)?.cost||0),stockUsed:+s.stockUsed||0}];delete s.product;delete s.productName;delete s.qty;delete s.costUnit;delete s.stockUsed})}
const itemsOf=s=>Array.isArray(s.items)?s.items:[];
const prodOf=id=>data.products.find(p=>p.id===id);
const itemCost=it=>(it.costUnit!=null?+it.costUnit:(prodOf(it.product)?.cost||0))*(+it.qty||1);
const costOfSale=s=>sum(itemsOf(s),itemCost);
const saleLabel=s=>itemsOf(s).map(it=>((+it.qty>1)?it.qty+'× ':'')+productName(it.product,it)).join(', ')||'Venda';
const saleTitle=s=>itemsOf(s).length>1?itemsOf(s).length+' produtos':saleLabel(s);
function itemRev(s,it){const sub=sum(itemsOf(s),x=>+x.total||0);return sub>0?(+it.total||0)*((+s.total||0)/sub):(+s.total||0)/Math.max(1,itemsOf(s).length)}
function itemsHtml(s){const its=itemsOf(s);if(its.length<2)return '';return '<div style="margin:4px 0">'+its.map(it=>`<div class="muted">• ${escapeHtml(it.qty)}× ${escapeHtml(productName(it.product,it))} — ${money(it.total)}</div>`).join('')+'</div>'}
let cart=[];
const cartTotal=()=>sum(cart,i=>i.unit*i.qty);
function renderCartList(){const el=$('#cartBox');if(!el)return;el.innerHTML=cart.length?'<div style="border:1px solid var(--line);border-radius:10px;padding:2px 10px;margin:8px 0"><div class="muted" style="padding-top:6px">Produtos desta venda:</div>'+cart.map((i,ix)=>`<div class="item"><div class="details"><b>${escapeHtml(i.qty)}× ${escapeHtml(productName(i.product))}</b> — ${money(i.unit*i.qty)}</div><button type="button" class="danger small" data-rm-cart="${ix}" aria-label="Remover">✕</button></div>`).join('')+'</div>':''}
$('#addItemBtn').addEventListener('click',()=>{const p=prodOf($('#saleProduct').value),q=Math.floor(+$('#saleForm').elements.qty.value||0);if(!p){alert('Escolha um produto.');return}if(q<1){alert('Digite a quantidade.');return}const ex=cart.find(i=>i.product===p.id);if(ex)ex.qty+=q;else cart.push({product:p.id,qty:q,unit:+p.price||0});$('#saleForm').elements.qty.value=1;renderCartList();fillTotal()});
document.addEventListener('click',e=>{const b=e.target.closest('[data-rm-cart]');if(b){cart.splice(+b.dataset.rmCart,1);renderCartList();fillTotal()}});
$('#saleForm').addEventListener('submit',e=>{e.preventDefault();if(!once('sale:'+JSON.stringify([...new FormData(e.target)].filter(x=>typeof x[1]==='string'))+JSON.stringify(cart)))return;const f=new FormData(e.target),total=+f.get('total'),paid=+f.get('paid')||0;
let lines=cart.map(i=>({...i}));
if(!lines.length){const p=prodOf(f.get('product')),q=Math.floor(+f.get('qty')||0);if(!p){alert('Cadastre um produto antes de registrar uma venda.');return}if(q<1){alert('Digite a quantidade.');return}lines=[{product:p.id,qty:q,unit:+p.price||0}]}
if(paid>total){alert('O valor pago não pode ser maior que o total da venda.');return}
const pc=buildParcelas(getParc('#saleParc'),total-paid);if(!pc.ok){alert(pc.msg);return}
const short=lines.filter(l=>{const p=prodOf(l.product);return p&&p.stock!==undefined&&l.qty>Math.max(0,+p.stock||0)});
if(short.length&&!confirm('Estoque insuficiente: '+short.map(l=>{const p=prodOf(l.product);return p.name+' (há '+Math.max(0,+p.stock||0)+' un., venda de '+l.qty+')'}).join('; ')+'. Registrar a venda mesmo assim?'))return;
const items=lines.map(l=>{const p=prodOf(l.product);let used=0;if(p.stock!==undefined){const a=Math.max(0,+p.stock||0);used=Math.min(l.qty,a);p.stock=a-used}return{product:p.id,productName:p.name,qty:l.qty,total:+(l.unit*l.qty).toFixed(2),costUnit:p.cost||0,stockUsed:used}});
const cust=data.customers.find(c=>c.id===f.get('customer'));
data.sales.push({id:uid(),customer:cust?cust.id:'',customerName:cust?cust.name:'',items,total,paid,payments:paid>0?[{date:f.get('date')||today(),amount:paid}]:[],date:f.get('date')||today(),dueDate:pc.due,parcelas:pc.parcelas,notes:f.get('notes')});
cart=[];e.target.reset();setParc('#saleParc',[]);$('#saleForm').elements.qty.value=1;$('#saleForm').elements.date.value=today();$('#saleTotal').value='';save();
const low=items.map(i=>prodOf(i.product)).filter(p=>p&&p.stock!==undefined&&p.stock<=(p.minStock===undefined?2:+p.minStock));
alert('Venda salva.'+(cust?' Ela já aparece na ficha de '+cust.name+'.':'')+(low.length?'\nAtenção, estoque baixo: '+low.map(p=>p.name+' ('+p.stock+' un.)').join(', ')+'.':''))});

/* --- Linhas de produtos na edição da venda --- */
function editRow(it){const opts=sortedProducts().map(p=>`<option value="${p.id}"${it&&p.id===it.product?' selected':''}>${escapeHtml(p.name)}</option>`).join('')+(it&&it.product&&!prodOf(it.product)?`<option value="${escapeHtml(it.product)}" selected>${escapeHtml(it.productName||'Produto removido')} (removido)</option>`:'');return `<div class="row prow erow" style="flex-wrap:nowrap"><select class="ep" style="min-width:0">${opts}</select><input type="number" class="eq" min="1" step="1" value="${it?escapeHtml(it.qty):1}" style="flex:0 0 74px;min-width:0"><button type="button" class="danger small" data-rm-erow aria-label="Remover produto" style="flex:0 0 44px;min-width:44px">✕</button></div>`}
function editLines(){const m=new Map();$$('#editItems .erow').forEach(r=>{const id=r.querySelector('.ep').value,q=Math.floor(+r.querySelector('.eq').value||0);if(id&&q>0)m.set(id,(m.get(id)||0)+q)});return[...m].map(([product,qty])=>({product,qty}))}
function editUnit(s,id){const o=itemsOf(s).find(i=>i.product===id);return o&&o.qty>0?o.total/o.qty:(+prodOf(id)?.price||0)}
function syncEditTotal(){const s=data.sales.find(x=>x.id===editingSale);if(!s)return;$('#editSaleForm').elements.total.value=sum(editLines(),l=>editUnit(s,l.product)*l.qty).toFixed(2)}
$('#editItems').addEventListener('input',syncEditTotal);$('#editItems').addEventListener('change',syncEditTotal);
$('#editAddItem').addEventListener('click',()=>{$('#editItems').insertAdjacentHTML('beforeend',editRow(null));syncEditTotal()});
document.addEventListener('click',e=>{const b=e.target.closest('[data-rm-erow]');if(b){const row=b.closest('.erow');if($$('#editItems .erow').length>1){row.remove();syncEditTotal()}else alert('A venda precisa ter pelo menos um produto.')}});

/* --- Parcelas / várias datas de cobrança --- */
function parcStatus(s){const P=(Array.isArray(s.parcelas)?s.parcelas:[]).slice().sort((a,b)=>a.date.localeCompare(b.date));if(!P.length)return null;const tot=sum(P,x=>+x.amount||0);let extra=Math.max(0,(+s.paid||0)-((+s.total||0)-tot));return P.map(x=>{const a=+x.amount||0,use=Math.min(a,extra);extra-=use;return{date:x.date,amount:a,rest:+(a-use).toFixed(2)}})}
function saleReceipts(s){const op=openAmount(s);if(op<=0.004)return[];const ps=parcStatus(s);if(!ps)return[{date:s.dueDate||'',amount:op}];const out=ps.filter(x=>x.rest>0.004).map(x=>({date:x.date,amount:x.rest}));const left=+(op-sum(out,x=>x.amount)).toFixed(2);if(left>0.004)out.push({date:'',amount:left});return out}
const allReceipts=()=>data.sales.flatMap(s=>saleReceipts(s).map(r=>({s,...r})));
function finalDue(s){const ps=parcStatus(s);return ps?ps[ps.length-1].date:(s.dueDate||'')}
function parcLine(s){const ps=parcStatus(s);if(!ps||ps.length<2)return '';return '<div class="muted">Parcelas: '+ps.map(x=>escapeHtml(fmtDate(x.date).slice(0,5))+' '+money(x.amount)+(x.rest<=0.004?' ✓':'')).join(' • ')+'</div>'}
function parcRowsOf(s){const rs=saleReceipts(s).filter(r=>r.date);if(rs.length)return rs.map(r=>({date:r.date,amount:(s.parcelas&&s.parcelas.length)?r.amount.toFixed(2):''}));return s.dueDate?[{date:s.dueDate,amount:''}]:[]}
function parcRow(d,a){return `<div class="row prow" style="flex-wrap:nowrap"><input type="date" class="pd" value="${escapeHtml(d||'')}"><input type="number" class="pv" min="0" step=".01" inputmode="decimal" placeholder="Valor" value="${escapeHtml(a===undefined||a===null?'':a)}"><button type="button" class="danger small" data-rm-parc aria-label="Remover data" style="flex:0 0 44px;min-width:44px">✕</button></div>`}
function setParc(sel,arr){$(sel).innerHTML=(arr&&arr.length?arr:[{}]).map(x=>parcRow(x.date,x.amount)).join('')}
function getParc(sel){return $$(sel+' .prow').map(r=>({date:r.querySelector('.pd').value,amount:r.querySelector('.pv').value}))}
function buildParcelas(rows,remaining){const r=rows.filter(x=>x.date).map(x=>({date:x.date,amount:String(x.amount).trim()===''?null:+x.amount}));
if(!r.length)return{ok:true,parcelas:[],due:''};
if(remaining<=0.004||(r.length===1&&r[0].amount===null))return{ok:true,parcelas:[],due:r.map(x=>x.date).sort()[0]};
if(r.some(x=>x.amount!==null&&!(x.amount>0)))return{ok:false,msg:'Os valores das parcelas precisam ser maiores que zero (ou deixe em branco).'};
const cents=Math.round(remaining*100),fixedC=Math.round(sum(r.filter(x=>x.amount!==null),x=>x.amount)*100),blanks=r.filter(x=>x.amount===null);
if(fixedC>cents+1)return{ok:false,msg:'As parcelas somam '+money(fixedC/100)+', mais do que falta receber ('+money(cents/100)+').'};
if(!blanks.length&&Math.abs(fixedC-cents)>1)return{ok:false,msg:'As parcelas somam '+money(fixedC/100)+', mas falta receber '+money(cents/100)+'. Ajuste os valores ou deixe um em branco.'};
if(blanks.length){const rest=cents-fixedC,base=Math.floor(rest/blanks.length);blanks.forEach((x,i)=>{x.amount=(base+(i===blanks.length-1?rest-base*blanks.length:0))/100})}
r.sort((a,b)=>a.date.localeCompare(b.date));return{ok:true,parcelas:r,due:r[0].date}}
document.addEventListener('click',e=>{const a=e.target.closest('[data-add-parc]');if(a){$('#'+a.dataset.addParc).insertAdjacentHTML('beforeend',parcRow());return}
const x=e.target.closest('[data-rm-parc]');if(x){const row=x.closest('.prow'),c=row.parentElement;if(c.querySelectorAll('.prow').length>1)row.remove();else{row.querySelector('.pd').value='';row.querySelector('.pv').value=''}}});
setParc('#saleParc',[]);

/* --- A receber por mês (painel com lucro a receber) --- */
function renderReceivable(){const el=$('#panelReceivable'),rs=allReceipts();
if(!rs.length){el.innerHTML='<div class="empty">Nada a receber. 🎉</div>';return}
const t=today(),cur=t.slice(0,7),lu=r=>r.amount*marginOf(r.s),g=groupBy(rs,r=>(r.date||r.s.date||'').slice(0,7)),keys=Object.keys(g).sort();
const tot=sum(rs,r=>r.amount),totL=sum(rs,lu),late=rs.filter(r=>r.date&&r.date<t),lateV=sum(late,r=>r.amount),lateL=sum(late,lu);
const cap=l=>l[0].toUpperCase()+l.slice(1);
let h=`<div class="grid" style="margin-bottom:6px"><div><div class="muted">Total a receber</div><div class="metric mv">${money(tot)}</div></div><div><div class="muted">Lucro a receber</div><div class="metric mv">${money(totL)}</div><div class="muted">${tot>0?Math.round(totL/tot*100):0}% do valor</div></div></div>`;
if(lateV>0.004)h+=`<div class="muted" style="margin-bottom:4px">Atrasado: <span class="mv" style="color:var(--red)">${money(lateV)}</span> • lucro <span class="mv">${money(lateL)}</span></div>`;
const recM={};data.sales.forEach(sl=>paymentsOf(sl).forEach(p=>{const d=p.date||'';if(!d||d===sl.date)return;const k=d.slice(0,7);if(k<cur)return;recM[k]=(recM[k]||0)+(+p.amount||0)}));
const mk=[...new Set([...keys,...Object.keys(recM)])].sort(),fal=k=>g[k]?sum(g[k],r=>r.amount):0,rec=k=>recM[k]||0,gmx=Math.max(1,...mk.map(k=>fal(k)+rec(k)));
const cf=fal(cur),cr=rec(cur);if(cf+cr>0.004)h+=`<div class="card" style="margin:10px 0 4px;padding:12px;background:color-mix(in srgb,var(--green) 8%,var(--card))"><div style="font-weight:700">${cap(monthLabel(cur))}</div><div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));margin-top:6px;gap:6px"><div><div class="muted" style="font-size:12px">Total do mês</div><b class="mv">${money(cf+cr)}</b></div><div><div class="muted" style="font-size:12px">Já recebi</div><b class="mv" style="color:#1f9d55">${money(cr)}</b></div><div><div class="muted" style="font-size:12px">Falta receber</div><b class="mv">${money(cf)}</b></div></div><div class="track" style="height:10px;border-radius:99px;background:var(--circle);overflow:hidden;margin-top:8px;display:flex"><div style="width:${(cf+cr)>0?cr/(cf+cr)*100:0}%;background:#2fb36d"></div></div><div class="muted" style="font-size:12px;margin-top:4px">${(cf+cr)>0?Math.round(cr/(cf+cr)*100):0}% recebido</div></div>`;
h+='<div style="margin:12px 0 2px;font-weight:700">A receber por mês</div><div class="muted" style="font-size:12px;margin-bottom:4px"><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:#2fb36d;vertical-align:-1px"></span> já recebi &nbsp; <span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:var(--green);vertical-align:-1px"></span> falta receber</div>'+mk.map(k=>{const v=fal(k),r=rec(k),l=g[k]?sum(g[k],lu):0,past=k<cur;return `<div class="bar"><div class="lbl" style="flex-basis:24%${k===cur?';font-weight:700;color:var(--green)':past?';color:var(--red)':''}">${MCURTO[+k.slice(5)-1]}/${k.slice(2,4)}${past?' ⚠️':''}</div><div class="track" style="display:flex"><div style="width:${r/gmx*100}%;background:#2fb36d;height:100%"></div><div class="fill${past?' out':''}" style="width:${Math.max(v>0?2:0,v/gmx*100)}%"></div></div><div class="val" style="text-align:right">${v>0.004?'falta <span class="mv">'+money(v)+'</span>':'<span style="color:#1f9d55">tudo recebido ✓</span>'}<div class="muted" style="font-size:11px;font-weight:400">${r>0.004?'recebi <span class="mv">'+money(r)+'</span> de <span class="mv">'+money(v+r)+'</span>':'lucro <span class="mv">'+money(l)+'</span>'}</div></div></div>`}).join('')+`<div class="bar" style="border-top:1px solid var(--line);padding-top:8px"><div class="lbl" style="flex-basis:24%;font-weight:700">Falta tudo</div><div style="flex:1"></div><div class="val" style="text-align:right;font-size:15px"><span class="mv">${money(tot)}</span><div class="muted" style="font-size:11px;font-weight:400">lucro <span class="mv">${money(totL)}</span></div></div></div><p class="muted" style="margin:4px 0 0">"Já recebi" conta os pagamentos de vendas a prazo feitos no mês (não entra o que foi pago no dia da venda). ⚠️ em vermelho = meses que já passaram e não foram pagos.</p>`;
h+=`<details class="rdet"><summary>Ver por dia</summary>`+keys.map(k=>{const days=groupBy(g[k],r=>r.date||'sem');const dk=Object.keys(days).sort((a,b)=>a==='sem'?1:b==='sem'?-1:a.localeCompare(b));
return `<div class="month">${monthLabel(k)} <span class="muted">• <span class="mv">${money(sum(g[k],r=>r.amount))}</span> • lucro <span class="mv">${money(sum(g[k],lu))}</span></span>${k===cur?' <span class="pill">este mês</span>':''}</div>`+dk.map(d=>{const v=sum(days[d],r=>r.amount),l=sum(days[d],lu),n=new Set(days[d].map(r=>r.s.id)).size,lt=d!=='sem'&&d<t;return `<div class="item"><div class="details"><b>${d==='sem'?'Sem data de cobrança':'Dia '+(+d.slice(8))}</b>${lt?' <span class="pill bad">atrasado</span>':d===t?' <span class="pill warn">hoje</span>':''}<div class="muted">${n} venda(s)</div></div><div style="text-align:right"><b class="mv">${money(v)}</b><div class="muted">lucro <span class="mv">${money(l)}</span></div></div></div>`}).join('')}).join('')+`</details>`;
el.innerHTML=h+'<p class="muted">Lucro a receber = valor a receber − custo dos produtos (proporcional a cada venda). Vendas parceladas aparecem em cada data; vendas sem data entram no mês da venda (defina em Vendas > Datas de cobrança).</p>'}
/* --- Editar venda --- */
let editingSale=null;
function closeEditSale(){editingSale=null;$('#editSaleModal').classList.add('hidden')}
function openEditSale(id){const s=data.sales.find(x=>x.id===id);if(!s)return;editingSale=id;const f=$('#editSaleForm').elements,cmp=(a,b)=>a.name.localeCompare(b.name,'pt-BR',{sensitivity:'base'});
let co='<option value="">Venda sem cliente</option>'+data.customers.slice().sort(cmp).map(c=>`<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
if(s.customer&&!data.customers.some(c=>c.id===s.customer))co+=`<option value="${escapeHtml(s.customer)}">${escapeHtml(s.customerName||'Cliente removido')} (removido)</option>`;
f.customer.innerHTML=co;f.customer.value=s.customer||'';
$('#editItems').innerHTML=itemsOf(s).map(editRow).join('');
f.total.value=(+s.total||0).toFixed(2);f.paid.value=(+s.paid||0).toFixed(2);f.date.value=s.date||today();setParc('#editParc',parcRowsOf(s));f.notes.value=s.notes||'';
setDateMax();$('#editSaleModal').classList.remove('hidden')}
$('#editSaleForm').addEventListener('submit',e=>{e.preventDefault();const s=data.sales.find(x=>x.id===editingSale);if(!s){closeEditSale();return}
const f=new FormData(e.target),total=+f.get('total'),paid=+f.get('paid')||0,newDate=f.get('date')||s.date,oldDate=s.date;
if(!(total>=0)){alert('Digite o valor total da venda.');return}
if(paid>total+0.004){alert('O valor pago não pode ser maior que o total da venda.');return}
const pc=buildParcelas(getParc('#editParc'),total-paid);if(!pc.ok){alert(pc.msg);return}
if(newDate>today()&&!confirm('A data da venda está no futuro. Salvar mesmo assim?'))return;
const lines=editLines();if(!lines.length){alert('Escolha pelo menos um produto.');return}
const oldItems=itemsOf(s),availOf=id=>{const p=prodOf(id);return p&&p.stock!==undefined?Math.max(0,(+p.stock||0)+sum(oldItems.filter(i=>i.product===id),i=>+i.stockUsed||0)):null};
const short=lines.filter(l=>{const a=availOf(l.product);return a!==null&&l.qty>a});
if(short.length&&!confirm('Estoque insuficiente: '+short.map(l=>prodOf(l.product).name+' (disponível '+availOf(l.product)+' un., venda de '+l.qty+')').join('; ')+'. Salvar mesmo assim?'))return;
oldItems.forEach(i=>{const p=prodOf(i.product);if(p&&p.stock!==undefined&&i.stockUsed)p.stock=(+p.stock||0)+(+i.stockUsed||0)});
s.items=lines.map(l=>{const p=prodOf(l.product),old=oldItems.find(i=>i.product===l.product),unit=old&&old.qty>0?old.total/old.qty:(p?+p.price||0:0);let used=old?+old.stockUsed||0:0;if(p){used=0;if(p.stock!==undefined){const a=Math.max(0,+p.stock||0);used=Math.min(l.qty,a);p.stock=a-used}}return{product:l.product,productName:p?p.name:(old?old.productName:''),qty:l.qty,total:+(unit*l.qty).toFixed(2),costUnit:old?old.costUnit:(p?p.cost||0:0),stockUsed:used}});
const cv=f.get('customer'),cust=data.customers.find(c=>c.id===cv);
if(cust){s.customer=cust.id;s.customerName=cust.name}else if(!cv){s.customer='';s.customerName=''}
s.total=total;s.date=newDate;s.dueDate=pc.due;s.parcelas=pc.parcelas;s.notes=f.get('notes')||'';
if(Math.abs(paid-(+s.paid||0))>0.004){s.payments=paid>0?[{date:newDate,amount:paid}]:[]}
else if(newDate!==oldDate&&Array.isArray(s.payments))s.payments.forEach(p=>{if(p.date===oldDate)p.date=newDate});
s.paid=paid;
closeEditSale();save();alert('Venda salva com as alterações.')});
$('#editSaleCancel').addEventListener('click',closeEditSale);
$('#editSaleModal').addEventListener('click',e=>{if(e.target===$('#editSaleModal'))closeEditSale()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&editingSale)closeEditSale()});
document.addEventListener('click',e=>{const b=e.target.closest('[data-edit-sale]');if(b)openEditSale(b.dataset.editSale)});

/* --- Despesas pessoais (separadas da loja) --- */
const P_DEF=['Posto / Combustível','Feira / Mercado','Padaria','Farmácia','Alimentação fora','Contas da casa','Saúde','Lazer','Transporte','Outros'];
const allPCats=()=>[...new Set([...P_DEF,...(data.personalCats||[]),...(data.personal||[]).map(x=>x.category).filter(Boolean)])];
let editingPersonal=null;
function fillPCat(){const sel=$('#pCategory'),prev=sel.value,all=allPCats();sel.innerHTML=all.map(c=>`<option>${escapeHtml(c)}</option>`).join('')+'<option value="__new">➕ Nova categoria…</option>';if(prev&&all.includes(prev))sel.value=prev}
$('#pCategory').addEventListener('change',e=>{if(e.target.value!=='__new')return;const n=(prompt('Nome da nova categoria (ex.: Academia):')||'').trim();if(!n){fillPCat();return}
const low=x=>x.toLocaleLowerCase('pt-BR');let m=allPCats().find(c=>low(c)===low(n));if(!m){data.personalCats=data.personalCats||[];data.personalCats.push(n);m=n}save();$('#pCategory').value=m});
function cancelPersonalEdit(){editingPersonal=null;const f=$('#personalForm');f.reset();f.elements.date.value=today();$('#personalBtn').textContent='Salvar despesa pessoal';$('#personalTitle').textContent='Nova despesa pessoal';$('#personalCancel').classList.add('hidden')}
$('#personalCancel').addEventListener('click',cancelPersonalEdit);
$('#personalForm').elements.date.value=today();
$('#personalForm').addEventListener('submit',e=>{e.preventDefault();const f=new FormData(e.target),amount=+f.get('amount'),cat=f.get('category');
if(!(amount>0)){alert('Digite um valor maior que zero.');return}
if(!cat||cat==='__new'){alert('Escolha uma categoria.');return}
data.personal=data.personal||[];const rec={description:(f.get('description')||'').trim(),category:cat,amount,date:f.get('date')||today()};
if(editingPersonal){const x=data.personal.find(y=>y.id===editingPersonal);if(x)Object.assign(x,rec)}else data.personal.push({id:uid(),...rec});
cancelPersonalEdit();save();alert('Despesa pessoal salva.')});
function editPersonal(id){const x=(data.personal||[]).find(y=>y.id===id);if(!x)return;editingPersonal=id;const f=$('#personalForm').elements;fillPCat();f.category.value=x.category;f.amount.value=x.amount;f.description.value=x.description||'';f.date.value=x.date;
$('#personalBtn').textContent='Salvar alterações';$('#personalTitle').textContent='Editando despesa pessoal';$('#personalCancel').classList.remove('hidden');$('#personalForm').scrollIntoView({behavior:'smooth',block:'center'})}
document.addEventListener('click',e=>{const ed=e.target.closest('[data-edit-personal]');if(ed){editPersonal(ed.dataset.editPersonal);return}
const dl=e.target.closest('[data-del-personal]');if(dl&&confirm('Excluir esta despesa pessoal?')){data.personal=data.personal.filter(x=>x.id!==dl.dataset.delPersonal);if(editingPersonal===dl.dataset.delPersonal)cancelPersonalEdit();save()}});
function renderPersonal(){fillPCat();const v=$('#pPeriod').value,[a,b]=periodRange(v),list=(data.personal||[]).filter(x=>(x.date||'')>=a&&(x.date||'')<=b);
$('#pRange').textContent=v==='tudo'?'Todo o período':fmtDate(a)+' a '+fmtDate(b);
const total=sum(list,x=>+x.amount||0),pct=n=>total?Math.round(n/total*100):0;$('#pTotal').textContent=money(total);
const byC=Object.entries(groupBy(list,x=>x.category||'Outros')).map(([k,g])=>({label:k,value:sum(g,x=>+x.amount||0)})).sort((x,y)=>y.value-x.value);
$('#pTop').textContent=byC.length?byC[0].label:'—';$('#pTopInfo').textContent=byC.length?money(byC[0].value)+' ('+pct(byC[0].value)+'% do total)':'Sem gastos no período';
$('#pCats').innerHTML=bars(byC.map(c=>({label:c.label,value:c.value,text:money(c.value)+' • '+pct(c.value)+'%'})),'exp');
const mG=groupBy(list,x=>(x.date||'').slice(0,7)),keys=Object.keys(mG).sort().reverse().slice(0,12),mv=keys.map(k=>sum(mG[k],x=>+x.amount||0)),mx=Math.max(1,...mv);
$('#pMonths').innerHTML=keys.length?keys.map((k,i)=>`<div class="month">${monthLabel(k)}</div>`+bars([{label:'Gasto',value:mv[i],text:money(mv[i])}],'exp',mx)).join(''):'<div class="empty">Sem gastos no período.</div>';
renderPersonalInsights(list,total,byC,v);
$('#pList').innerHTML=list.length?list.slice().sort((x,y)=>(y.date||'').localeCompare(x.date||'')).map(x=>`<div class="item sale"><div class="details"><b>${escapeHtml(x.description||x.category)}</b> — ${money(x.amount)} <span class="pill">${escapeHtml(x.category)}</span><div class="muted">${escapeHtml(fmtDate(x.date))}${Array.isArray(x.items)&&x.items.length?' • '+x.items.length+' produto(s)':''}</div>${Array.isArray(x.items)&&x.items.length?`<div class="muted" style="margin-top:2px">${escapeHtml(x.items.slice(0,6).map(i=>(+i.qty>1?i.qty+'× ':'')+i.name).join(', ')+(x.items.length>6?'…':''))}</div>`:''}</div><div class="row" style="flex:1 1 100%"><button class="secondary small" data-edit-personal="${x.id}">Editar</button><button class="danger small" data-del-personal="${x.id}">Excluir</button></div></div>`).join(''):'<div class="empty">Nenhuma despesa pessoal no período.</div>'}
$('#pPeriod').addEventListener('change',renderPersonal);

/* --- Resumo: onde mais gasta e o que mais compra --- */
const placeOf=x=>(x.description||x.store||x.category||'Sem nome').trim();
function topPlaces(list){const g={};list.forEach(x=>{const n=placeOf(x),k=normQ(n);(g[k]=g[k]||{label:n,value:0,n:0});g[k].value+=+x.amount||0;g[k].n++});return Object.values(g).sort((a,b)=>b.value-a.value)}
function topItems(list){const g={};list.forEach(x=>(Array.isArray(x.items)?x.items:[]).forEach(i=>{const n=String(i.name||'').trim();if(!n)return;const k=normQ(n);(g[k]=g[k]||{label:n,qty:0,value:0,times:0});g[k].qty+=+i.qty||1;g[k].value+=+i.total||0;g[k].times++}));return Object.values(g).sort((a,b)=>b.qty-a.qty||b.value-a.value)}
function renderPersonalInsights(list,total,byC,v){const per={mes:'neste mês',mesPassado:'no mês passado','30d':'nos últimos 30 dias',ano:'neste ano',tudo:'no total'}[v]||'no período';
const pl=topPlaces(list),it=topItems(list),pct=n=>total?Math.round(n/total*100):0;
if(!list.length){$('#pInsight').innerHTML=`<h2>Resumo</h2><div class="empty">Nenhum gasto ${per}. Tire foto de uma nota para começar.</div>`}
else{const L=[];L.push(`Você gastou <b class="mv">${money(total)}</b> ${per}, em ${list.length} lançamento(s).`);
if(byC.length)L.push(`O setor onde mais gastou foi <b>${escapeHtml(byC[0].label)}</b>: <span class="mv">${money(byC[0].value)}</span> (${pct(byC[0].value)}% do total).`);
if(pl.length)L.push(`O lugar onde mais gastou foi <b>${escapeHtml(pl[0].label)}</b>: <span class="mv">${money(pl[0].value)}</span> em ${pl[0].n} vez(es).`);
L.push(it.length?`O produto que mais comprou foi <b>${escapeHtml(it[0].label)}</b>: ${fmtQty(it[0].qty)} un. (<span class="mv">${money(it[0].value)}</span>).`:'Para saber os produtos que mais compra, lance as despesas pela foto da nota.');
$('#pInsight').innerHTML='<h2>Resumo</h2>'+L.map(t=>`<div class="brow" style="justify-content:flex-start;gap:10px;align-items:flex-start"><span style="color:var(--green)">●</span><span style="font-weight:400">${t}</span></div>`).join('')}
$('#pPlaces').innerHTML=bars(pl.slice(0,8).map(x=>({label:x.label,value:x.value,text:money(x.value)+' • '+x.n+'x'})),'exp');
$('#pProducts').innerHTML=it.length?bars(it.slice(0,10).map(x=>({label:x.label,value:x.qty,text:fmtQty(x.qty)+' un. • '+money(x.value)}))):'<div class="empty">Os produtos aparecem aqui quando você lança despesas pela foto da nota.</div>'}
const fmtQty=n=>(Math.round(n*1000)/1000).toLocaleString('pt-BR');

/* --- Ler nota fiscal pela foto (OCR no próprio celular) --- */
let tessP=null,ocrJob=0,ocrData=null;
function loadTess(){return tessP||(tessP=new Promise((ok,no)=>{if(window.Tesseract)return ok(window.Tesseract);const sc=document.createElement('script');sc.src='ocr/tesseract.min.js';sc.onload=()=>ok(window.Tesseract);sc.onerror=()=>{tessP=null;sc.remove();no(new Error('load'))};document.head.appendChild(sc)}))}
function ocrStatus(t,p){$('#ocrStatus').textContent=t;if(p!=null)$('#ocrProg').style.width=Math.max(2,Math.round(p*100))+'%'}
function closeOcr(){ocrJob++;ocrData=null;$('#ocrModal').classList.add('hidden')}
async function prepImage(file){const url=URL.createObjectURL(file);try{const img=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=url});
const sc=Math.min(1,2200/Math.max(img.naturalWidth,img.naturalHeight)),w=Math.round(img.naturalWidth*sc),h=Math.round(img.naturalHeight*sc),c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.drawImage(img,0,0,w,h);
const d=g.getImageData(0,0,w,h),a=d.data;let mn=255,mx=0;for(let i=0;i<a.length;i+=4){const y=.299*a[i]+.587*a[i+1]+.114*a[i+2];a[i]=y;if(y<mn)mn=y;if(y>mx)mx=y}const r=Math.max(1,mx-mn);for(let i=0;i<a.length;i+=4){const y=Math.max(0,Math.min(255,(a[i]-mn)*255/r));a[i]=a[i+1]=a[i+2]=y}g.putImageData(d,0,0);return c}finally{URL.revokeObjectURL(url)}}
async function scanReceipt(file){const job=++ocrJob;$('#ocrModal').classList.remove('hidden');$('#ocrBusy').classList.remove('hidden');$('#ocrForm').classList.add('hidden');ocrStatus('Preparando a foto…',.02);
let worker=null;try{const canvas=await prepImage(file);if(job!==ocrJob)return;ocrStatus('Carregando o leitor…',.05);
const T=await loadTess();const base=new URL('ocr/',location.href).href;
worker=await T.createWorker('por',1,{workerPath:base+'worker.min.js',corePath:base,langPath:base,gzip:true,workerBlobURL:false,logger:m=>{if(job!==ocrJob)return;if(m.status==='recognizing text')ocrStatus('Lendo a nota… '+Math.round(m.progress*100)+'%',.3+m.progress*.7);else if(/load|initializ/i.test(m.status||''))ocrStatus('Carregando o leitor…',.05+(m.progress||0)*.25)}});
if(job!==ocrJob)return;const {data}=await worker.recognize(canvas);if(job!==ocrJob)return;
openOcrForm(parseReceipt(data.text||''))}
catch(err){if(job!==ocrJob)return;closeOcr();alert(navigator.onLine?'Não consegui ler a foto. Tente de novo com a nota reta, bem iluminada e inteira na foto, ou lance a despesa à mão.':'Para ler a primeira nota o app precisa de internet (para baixar o leitor). Conecte e tente de novo.')}
finally{if(worker)worker.terminate().catch(()=>{})}}
['Cam','Gal'].forEach(k=>{$('#scan'+k).addEventListener('click',()=>$('#scanFile'+k).click());$('#scanFile'+k).addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f)scanReceipt(f)})});
document.addEventListener('click',e=>{if(e.target.closest('[data-ocr-cancel]'))closeOcr()});

const CAT_HINTS=[[/POSTO|COMBUST|GASOLINA|ETANOL|DIESEL|AUTO ?POSTO|SHELL|IPIRANGA|PETROBRAS|\bBR\b DISTRIB/,'Posto / Combustível'],[/PADARIA|PANIFIC|CONFEITAR/,'Padaria'],[/FARMAC|DROGARIA|DROGA ?RAIA|PAGUE ?MENOS|DROGASIL|PANVEL/,'Farmácia'],[/RESTAURANTE|LANCHONETE|PIZZAR|HAMBURG|BURGER|SORVETERIA|CHURRASC|BAR E|IFOOD|MC ?DONALD|SUBWAY|CAFETERIA/,'Alimentação fora'],[/SUPERMERC|MERCADO|ATACAD|HORTIFRUTI|SACOLAO|HIPER|ASSAI|CARREFOUR|ATACADAO|EXTRA|PAO DE ACUCAR|MERCEARIA|FEIRA|ACOUGUE/,'Feira / Mercado']];
const BADLINE=/SUB ?TOTAL|\bTOTAL\b|TROCO|DESCONTO|ACRESC|CNPJ|\bCPF\b|PAGAMENTO|CART[AÃ]O|CR[EÉ]DITO|D[EÉ]BITO|DINHEIRO|\bPIX\b|TRIBUT|ICMS|IMPOSTO|LEI ?12|VALOR ?A ?PAGAR|FORMA|QTD|QUANT|C[OÓ]DIGO|DESCRI[CÇ]|PROTOCOLO|CHAVE|CONSULT|SERIE|S[EÉ]RIE|EMISS|AUTORIZ|NFC|DANFE|EXTRATO|CUPOM|CONSUMIDOR|OPERADOR|CAIXA|VOLTE ?SEMPRE|OBRIGAD|IE:|I\.E|ENDERE|\bRUA\b|\bAV\b|AVENIDA|\bCEP\b|FONE|TEL[:. ]|SITE|WWW|HTTP|\bSAT\b|\bN[º°O]\.? ?\d/i;
/* --- Leitura genérica com tela de espera --- */
let waitJob=0;
function waitStatus(t,pr){$('#waitStatus').textContent=t;if(pr!=null)$('#waitProg').style.width=Math.max(2,Math.round(pr*100))+'%'}
$('#waitCancel').addEventListener('click',()=>{waitJob++;$('#waitModal').classList.add('hidden')});
async function ocrRead(file,title,multi){const job=++waitJob;$('#waitTitle').textContent=title||'Lendo a foto';$('#waitModal').classList.remove('hidden');waitStatus('Preparando a foto…',.02);let worker=null;
try{const canvas=await prepImage(file);if(job!==waitJob)return null;waitStatus('Carregando o leitor…',.05);const T=await loadTess(),base=new URL('ocr/',location.href).href;
worker=await T.createWorker('por',1,{workerPath:base+'worker.min.js',corePath:base,langPath:base,gzip:true,workerBlobURL:false,logger:m=>{if(job!==waitJob)return;if(m.status==='recognizing text')waitStatus('Lendo… '+Math.round(m.progress*100)+'%',.3+m.progress*.7);else if(/load|initializ/i.test(m.status||''))waitStatus('Carregando o leitor…',.05+(m.progress||0)*.25)}});
if(job!==waitJob)return null;const{data}=await worker.recognize(canvas);if(job!==waitJob)return null;
if(multi){for(const k of [.45,.22]){waitStatus('Procurando letras grandes…',.95);const c2=document.createElement('canvas');c2.width=Math.max(1,Math.round(canvas.width*k));c2.height=Math.max(1,Math.round(canvas.height*k));c2.getContext('2d').drawImage(canvas,0,0,c2.width,c2.height);const r2=(await worker.recognize(c2)).data;if(job!==waitJob)return null;
const have=new Set((data.lines||[]).map(l=>normQ(l.text)));(r2.lines||[]).forEach(l=>{const k2=normQ(l.text);if(k2&&!have.has(k2)){have.add(k2);data.lines=(data.lines||[]).concat([{text:l.text,confidence:l.confidence,bbox:{x0:l.bbox.x0/k,y0:l.bbox.y0/k,x1:l.bbox.x1/k,y1:l.bbox.y1/k}}]);data.text+='\n'+l.text}})}}
$('#waitModal').classList.add('hidden');return data}
catch(err){if(job===waitJob){$('#waitModal').classList.add('hidden');alert(navigator.onLine?'Não consegui ler a foto. Tente de novo com boa luz, a foto reta e o texto bem nítido.':'Para ler a primeira foto o app precisa de internet (para baixar o leitor). Conecte e tente de novo.')}return null}
finally{if(worker)worker.terminate().catch(()=>{})}}
const titleCase=t=>t.toLocaleLowerCase('pt-BR').replace(/(^|[\s\-\/])(\p{L})/gu,(m,a,b)=>a+b.toLocaleUpperCase('pt-BR')).replace(/\b(De|Da|Do|Das|Dos|E|Com|Para)\b/g,w=>w.toLowerCase()).replace(/^./,c=>c.toUpperCase());

/* --- Foto da embalagem: preenche o nome do produto --- */
const BADLABEL=/INGREDIENT|COMPOSI|FABRICAD|DISTRIBU|CNPJ|\bSAC\b|VALIDADE|\bLOTE\b|INDUSTRIA|MODO DE USO|PRECAU|ATENC|CONTEM|CONTEUDO|\bAQUA\b|PARFUM|ALCOHOL|WWW|HTTP|\.COM|MADE IN|USO EXTERNO|CONSERVE|EVITE|MANTENHA|CRIANCA|ANVISA|RESP\. ?TEC|FARMAC|\bCEP\b|\bRUA\b|\bAV\b|BRASIL$|PRODUTO DE|CODIGO|TEL[.: ]|0800/;
function labelGuess(data){const text=data.text||'';const raw=(data.lines||[]).map(l=>({t:String(l.text||'').replace(/\s+/g,' ').trim(),h:l.bbox?(l.bbox.y1-l.bbox.y0):0,c:l.confidence||0}));
const ok=raw.filter(l=>{const letters=(l.t.match(/\p{L}/gu)||[]).length;return letters>=3&&letters/l.t.replace(/\s/g,'').length>.6&&l.c>=45&&!BADLABEL.test(normQ(l.t).toUpperCase())});
const clean=t=>titleCase(t.replace(/[^\p{L}\p{N}%&'.\- ]/gu,' ').replace(/\s+/g,' ').trim()).slice(0,40);
const seen=new Set(),cand=[];ok.slice().sort((a,b)=>b.h-a.h).forEach(l=>{const c=clean(l.t),k=normQ(c);if(c.length>=3&&!seen.has(k)){seen.add(k);cand.push(c)}});
const vm=/(\d+(?:[.,]\d+)?)\s?(ml|g|kg|l|un)\b/i.exec(text),vol=vm?vm[1].replace('.',',')+' '+vm[2].toLowerCase().replace(/^l$/,'L'):'';
let name=cand.slice(0,2).join(' ');if(vol&&!normQ(name).includes(normQ(vol)))name=(name+' '+vol).trim();
const pm=/R\$\s*(\d{1,4}[.,]\d{2})/i.exec(text);return{name:name.slice(0,60),cand:cand.slice(0,8),vol,price:pm?parseMoney(pm[1]):null}}
function showChips(g){const el=$('#nameChips');if(!g.cand.length){el.classList.add('hidden');return}el.classList.remove('hidden');
el.innerHTML='<div class="muted" style="margin-bottom:6px">Outras opções lidas (toque para usar, segure para juntar):</div><div style="display:flex;flex-wrap:wrap;gap:6px">'+g.cand.map(c=>`<button type="button" class="secondary small" data-chip="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join('')+(g.vol?`<button type="button" class="secondary small" data-chip-add="${escapeHtml(g.vol)}">+ ${escapeHtml(g.vol)}</button>`:'')+'</div>'}
let chipTimer=null,chipLong=false;
document.addEventListener('pointerdown',e=>{const b=e.target.closest('[data-chip]');if(!b)return;chipLong=false;chipTimer=setTimeout(()=>{chipLong=true;const f=$('#productForm').elements.name;f.value=(f.value+' '+b.dataset.chip).trim()},550)});
document.addEventListener('pointerup',()=>clearTimeout(chipTimer));
document.addEventListener('click',e=>{const b=e.target.closest('[data-chip]');if(b){if(!chipLong)$('#productForm').elements.name.value=b.dataset.chip;chipLong=false;return}const a=e.target.closest('[data-chip-add]');if(a){const f=$('#productForm').elements.name;if(!normQ(f.value).includes(normQ(a.dataset.chipAdd)))f.value=(f.value+' '+a.dataset.chipAdd).trim()}});
$('#pfEmb').addEventListener('click',()=>$('#pfEmbFile').click());
$('#pfEmbFile').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const data=await ocrRead(f,'Lendo a embalagem',true);if(!data)return;const g=labelGuess(data),F=$('#productForm').elements;
if(!g.name){alert('Não consegui ler o nome nesta foto. Tente de novo mais perto, com boa luz, mostrando a frente do produto onde o nome está escrito grande.');return}
showNewProd(true);F.name.value=g.name;if(g.price&&!F.price.value)F.price.value=g.price.toFixed(2);showChips(g);$('#productForm').scrollIntoView({behavior:'smooth',block:'start'});
alert('Li: "'+g.name+'"'+(g.price?' • preço '+money(g.price):'')+'.\nConfira o nome (dá para tocar nas outras opções embaixo dele), coloque o preço e salve.')});
$('#productForm').addEventListener('reset',()=>{$('#nameChips').classList.add('hidden')});

/* --- Foto da nota de compra: cadastra vários produtos --- */
const findProduct=name=>{const k=normQ(name);if(k.length<3)return null;return data.products.find(p=>pkey(p.name)===pkey(name))||data.products.find(p=>{const n=normQ(p.name);return n.length>=6&&k.length>=6&&(n.includes(k)||k.includes(n))})||null};
function bRow(i){const p=i&&i.name?findProduct(i.name):null;const unit=i&&i.unit!=null?(+i.unit).toFixed(2):'';const price=i&&i.price!=null?(+i.price).toFixed(2):(p?(+p.price||0).toFixed(2):'');
return `<div class="brow-item" style="border-top:1px solid var(--line);padding:8px 0"><div class="row" style="gap:6px;flex-wrap:nowrap"><input class="bn" value="${escapeHtml(i?i.name:'')}" placeholder="Nome do produto" style="min-width:0"><button type="button" class="danger small" data-rm-b aria-label="Remover" style="flex:0 0 44px;min-width:44px">✕</button></div><div class="bm muted" style="margin:4px 2px">${p?'✔ Já cadastrado: '+escapeHtml(p.name)+' — soma ao estoque':'Produto novo'}</div><div class="row" style="gap:6px;flex-wrap:nowrap"><label style="flex:1;margin:0;min-width:0">Qtd.<input class="bq" type="number" min="1" step="1" inputmode="numeric" value="${escapeHtml(i&&i.qty?Math.max(1,Math.round(i.qty)):1)}"></label><label style="flex:1;margin:0;min-width:0">Paguei (un.)<input class="bc" type="number" min="0" step=".01" inputmode="decimal" value="${unit}" placeholder="0,00"></label><label style="flex:1;margin:0;min-width:0">Vendo por<input class="bp" type="number" min="0" step=".01" inputmode="decimal" value="${price}" placeholder="0,00"></label></div></div>`}
function bItems(){return $$('#bItems .brow-item').map(r=>({name:r.querySelector('.bn').value.trim(),qty:Math.max(0,Math.round(+r.querySelector('.bq').value||0)),unit:+r.querySelector('.bc').value||0,price:r.querySelector('.bp').value===''?null:+r.querySelector('.bp').value,row:r})).filter(i=>i.name)}
function bSum(){const it=bItems();$('#bSum').textContent=it.length?'• '+it.length+' • total pago '+money(sum(it,i=>i.unit*i.qty)):''}
$('#bItems').addEventListener('input',e=>{if(e.target.classList.contains('bn')){const r=e.target.closest('.brow-item'),p=findProduct(e.target.value);r.querySelector('.bm').textContent=p?'✔ Já cadastrado: '+p.name+' — soma ao estoque':'Produto novo'}bSum()});
$('#bAdd').addEventListener('click',()=>{$('#bItems').insertAdjacentHTML('beforeend',bRow(null));bSum()});
document.addEventListener('click',e=>{const b=e.target.closest('[data-rm-b]');if(b){b.closest('.brow-item').remove();bSum()}if(e.target.closest('[data-b-cancel]'))$('#buyModal').classList.add('hidden')});
$('#bApply').addEventListener('click',()=>{const m=(+$('#bMarkup').value||0)/100;let n=0;$$('#bItems .brow-item').forEach(r=>{const c=+r.querySelector('.bc').value||0,pe=r.querySelector('.bp');if(pe.value===''&&c>0){pe.value=(Math.round(c*(1+m)*100)/100).toFixed(2);n++}});if(!n)alert('Nenhum preço vazio com custo preenchido.')});
$('#pfNota').addEventListener('click',()=>$('#pfNotaFile').click());
$('#pfNotaFile').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const data=await ocrRead(f,'Lendo a nota de compra');if(!data)return;const r=parseReceipt(data.text||'');
const items=r.items.map(i=>({name:titleCase(i.name),qty:Math.max(1,Math.round(i.qty||1)),unit:(i.total||0)/Math.max(1,Math.round(i.qty||1))}));
$('#bItems').innerHTML=(items.length?items:[null]).map(bRow).join('');$('#bDate').value=r.date||today();$('#bDate').max=today();$('#bRaw').textContent=r.raw||'(nada lido)';
$$('#buyModal input[name=bOrigin]')[0].checked=true;bSum();$('#buyModal').classList.remove('hidden');
if(!items.length)alert('Não encontrei produtos nesta foto. Você pode digitar abaixo, ou tentar outra foto (reta, com boa luz e a lista de produtos inteira).')});
$('#bSave').addEventListener('click',()=>{if(!once('nota:'+JSON.stringify(bItems())))return;const it=bItems();if(!it.length){alert('Adicione pelo menos um produto.');return}
const bad=it.find(i=>i.qty<1);if(bad){alert('Confira a quantidade de "'+bad.name+'".');return}
const noPrice=it.filter(i=>!findProduct(i.name)&&!(i.price>0));if(noPrice.length){alert('Falta o preço de venda de: '+noPrice.map(i=>i.name).join(', ')+'.\nDigite o preço ou use "Preencher preços vazios".');return}
const buy=$$('#buyModal input[name=bOrigin]')[0].checked,date=$('#bDate').value||today();if(date>today()){alert('A data não pode ser no futuro.');return}
let novos=0,somados=0,gasto=0;it.forEach(i=>{let p=findProduct(i.name);if(!p){p={id:uid(),name:i.name,price:i.price,cost:i.unit,stock:0,minStock:2};data.products.push(p);novos++}else{somados++;if(i.price>0)p.price=i.price;if(p.stock===undefined)p.stock=0}
if(i.unit>0)p.cost=i.unit;if(buy&&i.unit>0){addPurchase(p,i.qty,i.unit,date);gasto+=i.unit*i.qty}else p.stock=(+p.stock||0)+i.qty});
$('#buyModal').classList.add('hidden');save();alert((novos?novos+' produto(s) novo(s) cadastrado(s)':'')+(novos&&somados?' e ':'')+(somados?somados+' produto(s) com estoque somado':'')+'.'+(gasto>0?'\nCompra de '+money(gasto)+' lançada em Despesas.':'\nNenhuma despesa lançada.'))});
$('#buyModal').addEventListener('click',e=>{if(e.target===$('#buyModal'))$('#buyModal').classList.add('hidden')});

function parseReceipt(text){const lines=text.split(/\r?\n/).map(l=>l.replace(/[|_~`´]/g,' ').replace(/\s+/g,' ').trim()).filter(l=>l.length>1),U=lines.map(l=>normQ(l).toUpperCase());
const amtRe=/(\d{1,3}(?:[.\s]\d{3})*,\s?\d{2}|\d+,\s?\d{2}|\d+\.\d{2})(?![\d,.])/g;
const amounts=l=>[...l.matchAll(amtRe)].map(m=>parseMoney(m[1].replace(/\s/g,''))).filter(n=>Number.isFinite(n)&&n>0&&n<100000);
// total
let total=null,totalIdx=-1;const pri=[/VALOR\s*(A|À)?\s*PAGAR/,/VALOR\s*TOTAL/,/^TOTAL\b/,/TOTAL\s*(R\$|GERAL)/,/(^|\s)TOTAL(\s|:|$)/];
outer:for(const re of pri)for(let i=0;i<lines.length;i++){if(!re.test(U[i])||/SUB\s*TOTAL|TOTAL\s*DE\s*ITENS|QTD|TRIBUT|ITENS/.test(U[i]))continue;let a=amounts(lines[i]);if(!a.length&&lines[i+1])a=amounts(lines[i+1]);if(a.length){total=a[a.length-1];totalIdx=i;break outer}}
if(total==null){const all=lines.flatMap(amounts);if(all.length)total=Math.max(...all)}
// data
let date='';const t=today();for(const l of lines){for(const m of l.matchAll(/(\d{2})[\/.-](\d{2})[\/.-](\d{4}|\d{2})(?!\d)/g)){let y=+m[3];if(y<100)y+=2000;const mo=+m[2],d=+m[1];if(y<2000||mo<1||mo>12||d<1||d>31)continue;const iso=y+'-'+String(mo).padStart(2,'0')+'-'+String(d).padStart(2,'0');if(iso<=t){date=iso;break}}if(date)break}
// loja
let store='';for(let i=0;i<Math.min(6,lines.length);i++){const l=lines[i];if((l.match(/[A-Za-zÀ-ú]/g)||[]).length<4)continue;if(/CNPJ|CPF|\bRUA\b|\bAV\b|AVENIDA|\bCEP\b|FONE|TEL|DOCUMENTO|NFC|DANFE|CONSUMIDOR|EXTRATO|CUPOM|ELETR|AUXILIAR|NOTA FISCAL/.test(U[i]))continue;store=l.replace(/[^\wÀ-ú&'.\- ]/g,'').replace(/\s+/g,' ').trim();break}
store=store.replace(/\b(LTDA|EIRELI|ME|EPP|S\.?A\.?)\b\.?/gi,'').replace(/\s+/g,' ').trim().toLocaleLowerCase('pt-BR').replace(/(^|\s)\S/g,c=>c.toLocaleUpperCase('pt-BR')).slice(0,50);
// setor
const UA=U.join(' ');let category='';for(const[re,c]of CAT_HINTS)if(re.test(UA)){category=c;break}
// produtos
const items=[],end=totalIdx>=0?totalIdx:lines.length;let prevName='';
for(let i=0;i<end;i++){const l=lines[i],u=U[i];if(BADLINE.test(u)){prevName='';continue}const a=amounts(l);
let name=l.replace(amtRe,' ').replace(/\b\d+(?:[.,]\d+)?\s*(UN|UND|UNID|KG|G|GR|LT|L|ML|PC|PCT|CX|FD|DZ|BD)\b\s*[xX*]?/gi,' ').replace(/\b(UN|UND|KG|LT|PC|PCT|CX|R\$)\b/gi,' ').replace(/(^|\s)[xX*](?=\s|$)/g,' ').replace(/\b[\dA-Z]*\d{4,}[\dA-Z]*\b/g,' ').replace(/^\s*\d{1,3}\s+/,'').replace(/[^\wÀ-ú%.,\/\- ]/g,' ').replace(/\s+/g,' ').trim().replace(/^[\d\s.,\-]+/,'').replace(/[\s.,\-]+$/,'');
const letters=(name.match(/[A-Za-zÀ-ú]/g)||[]).length;
if(!a.length){prevName=letters>=3?name:'';continue}
if(letters<3){if(!prevName)continue;name=prevName}prevName='';
const val=a[a.length-1];if(total!=null&&val>total*1.01)continue;
let qty=1;const qm=/(\d+(?:[.,]\d+)?)\s*(UN|UND|UNID|PC|PCT|CX|FD|DZ)\b/i.exec(l);if(qm){const q=parseMoney(qm[1]);if(q>0&&q<1000)qty=q}else{const qm2=/(^|\s)(\d{1,3})\s*[xX*]\s*\d/.exec(l);if(qm2)qty=+qm2[2]}
items.push({name:name.slice(0,45),qty,total:val})}
return{store,category,date:date||t,total,items,raw:text}}

function oItemRow(i){return `<div class="row prow oirow" style="gap:6px;border-top:1px solid var(--line);padding-top:8px"><input class="oin" value="${escapeHtml(i?i.name:'')}" placeholder="Nome do produto" style="flex:1 1 100%;min-width:0"><input class="oiq" type="number" min="0" step="any" inputmode="decimal" value="${escapeHtml(i?i.qty:1)}" aria-label="Quantidade" style="flex:1 1 0;min-width:0"><input class="oiv" type="number" min="0" step=".01" inputmode="decimal" value="${i&&i.total!=null?(+i.total).toFixed(2):''}" placeholder="Valor R$" aria-label="Valor" style="flex:1 1 0;min-width:0"><button type="button" class="danger small" data-rm-oi aria-label="Remover" style="flex:0 0 44px;min-width:44px">✕</button></div>`}
function oItems(){return $$('#oItems .oirow').map(r=>({name:r.querySelector('.oin').value.trim(),qty:+r.querySelector('.oiq').value||1,total:+r.querySelector('.oiv').value||0})).filter(i=>i.name)}
function oSum(){const it=oItems(),s=sum(it,i=>i.total),tot=+$('#oTotal').value||0;$('#oSum').textContent=it.length?'• '+it.length+' • soma '+money(s)+(tot&&Math.abs(s-tot)>0.05?' (total da nota: '+money(tot)+')':''):''}
function openOcrForm(r){ocrData=r;$('#ocrBusy').classList.add('hidden');$('#ocrForm').classList.remove('hidden');
const cats=allPCats();$('#oCat').innerHTML=cats.map(c=>`<option>${escapeHtml(c)}</option>`).join('');$('#oCat').value=r.category&&cats.includes(r.category)?r.category:($('#pCategory').value&&$('#pCategory').value!=='__new'?$('#pCategory').value:cats[0]);
$('#oStore').value=r.store;$('#oTotal').value=r.total!=null?r.total.toFixed(2):'';$('#oDate').value=r.date;$('#oDate').max=today();
$('#oItems').innerHTML=(r.items.length?r.items:[null]).map(oItemRow).join('');$('#oRaw').textContent=r.raw||'(nada lido)';oSum();
if(!r.total&&!r.items.length)alert('Li pouca coisa nesta foto. Confira os campos ou tente outra foto (reta, com boa luz e a nota inteira).')}
$('#oAddItem').addEventListener('click',()=>{$('#oItems').insertAdjacentHTML('beforeend',oItemRow(null));oSum()});
$('#oItems').addEventListener('input',oSum);$('#oTotal').addEventListener('input',oSum);
document.addEventListener('click',e=>{const b=e.target.closest('[data-rm-oi]');if(b){b.closest('.oirow').remove();oSum()}});
$('#oSave').addEventListener('click',()=>{const items=oItems();let amount=+$('#oTotal').value||0;if(!(amount>0))amount=+sum(items,i=>i.total).toFixed(2);if(!(amount>0)){alert('Digite o total da nota.');return}
const date=$('#oDate').value||today();if(date>today()){alert('A data não pode ser no futuro.');return}
const store=$('#oStore').value.trim();data.personal=data.personal||[];data.personal.push({id:uid(),description:store,store,category:$('#oCat').value,amount,date,items,fromPhoto:true});
closeOcr();save();alert('Despesa pessoal salva'+(items.length?' com '+items.length+' produto(s)':'')+'.')});
if('serviceWorker' in navigator && location.protocol!=='file:')window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
/* ===== Saudação falada ao abrir ===== */
const NAMEKEY='minhaLojaLocal_name',GREETKEY='minhaLojaLocal_greet';
const userName=()=>{try{const v=localStorage.getItem(NAMEKEY);return v===null?'Andréa':v}catch(e){return 'Andréa'}};
const greetOn=()=>{try{return localStorage.getItem(GREETKEY)!=='off'}catch(e){return true}};
const PHRASEKEY='minhaLojaLocal_greetText',STYLEKEY='minhaLojaLocal_voiceStyle',VNAMEKEY='minhaLojaLocal_voiceName',PITCHKEY='minhaLojaLocal_pitch',RATEKEY='minhaLojaLocal_rate',VOLKEY='minhaLojaLocal_volume';const voiceVol=()=>Math.min(1,Math.max(.1,+lsGet(VOLKEY,'1')||1));
const lsGet=(k,d)=>{try{const v=localStorage.getItem(k);return v===null?d:v}catch(e){return d}},lsSet=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const DEF_PHRASE='Oi, {nome}! Vamos trabalhar!';
function greetText(){const n=userName().trim(),f=(lsGet(PHRASEKEY,'')||'').trim()||DEF_PHRASE;let t=f.replace(/\{\s*nome\s*\}/gi,n);if(!n)t=t.replace(/,\s*([!?.])/g,'$1').replace(/\s{2,}/g,' ');return t.trim()}
const STYLES={fem:{pitch:1.1,rate:1},fsoft:{pitch:.95,rate:.88},masc:{pitch:.55,rate:.85},msoft:{pitch:.72,rate:.92}};
function voiceParams(){const st=lsGet(STYLEKEY,'fem');if(st==='custom')return{st,pitch:+lsGet(PITCHKEY,'1')||1,rate:+lsGet(RATEKEY,'1')||1};return{st,...(STYLES[st]||STYLES.fem)}}
const MALE_RE=/male(?!.*female)|mascul|homem|\bptd\b|-ptd|daniel|ricardo|ant[oô]nio|felipe|fabio|f[áa]bio|thiago|bruno|paulo|jo[aã]o/i;
function setHello(){const n=userName().trim();TITLES.inicio=['Oi'+(n?', '+n:'')+'! 👋','Vamos trabalhar? 💜'];if(page==='inicio'){$('#pageTitle').textContent=TITLES.inicio[0];$('#pageSub').textContent=TITLES.inicio[1]}}
const HAS_TTS='speechSynthesis' in window&&'SpeechSynthesisUtterance' in window;
function ptVoices(){return HAS_TTS?speechSynthesis.getVoices().filter(v=>/^pt/i.test(v.lang)):[]}
function ptVoice(){const vs=ptVoices(),want=lsGet(VNAMEKEY,'');if(want){const w=vs.find(v=>v.name===want);if(w)return w}const br=vs.filter(v=>/pt[-_]BR/i.test(v.lang));
if(/^m/.test(voiceParams().st)){const m=br.find(v=>MALE_RE.test(v.name))||vs.find(v=>MALE_RE.test(v.name));if(m)return m}
return br.find(v=>v.localService&&!MALE_RE.test(v.name))||br.find(v=>!MALE_RE.test(v.name))||br[0]||vs.find(v=>v.localService)||vs[0]||null}
function speak(t,cb){if(!HAS_TTS){cb&&cb('sem-voz');return null}try{if(speechSynthesis.speaking||speechSynthesis.pending)speechSynthesis.cancel();speechSynthesis.resume();const u=new SpeechSynthesisUtterance(t);u.lang='pt-BR';const v=ptVoice();if(v){try{u.voice=v;u.lang=v.lang}catch(e){}}const vp=voiceParams();u.rate=vp.rate;u.pitch=vp.pitch;u.volume=voiceVol();
let st=false;u.onstart=()=>{st=true;cb&&cb('ok')};u.onerror=e=>{if(!st)cb&&cb(e.error||'erro')};setTimeout(()=>{if(!st)cb&&cb('nao-comecou')},2500);speechSynthesis.speak(u);return u}catch(e){cb&&cb('erro');return null}}
function whenVoices(fn){if(!HAS_TTS)return fn();if(speechSynthesis.getVoices().length)return fn();let ok=false;const go=()=>{if(!ok){ok=true;fn()}};try{speechSynthesis.addEventListener('voiceschanged',go,{once:true})}catch(e){}setTimeout(go,1200)}
let greeted=false;
function greet(){if(!greetOn()||!HAS_TTS)return;greeted=false;
const onTap=()=>{if(greeted)return;cleanup();speak(greetText(),r=>{if(r==='ok')greeted=true})};
const cleanup=()=>{['click','touchend','keydown'].forEach(ev=>document.removeEventListener(ev,onTap,true))};
['click','touchend','keydown'].forEach(ev=>document.addEventListener(ev,onTap,true));
whenVoices(()=>speak(greetText(),r=>{if(r==='ok'){greeted=true;cleanup()}}))}
function voiceInfo(){const el=$('#greetInfo');if(!el)return;if(!HAS_TTS){el.innerHTML='⚠️ Este navegador não tem a função de voz. Abra o app pelo <b>Chrome</b>.';return}
whenVoices(()=>{fillVoiceList();const v=ptVoice(),n=ptVoices().length,all=speechSynthesis.getVoices().length,masc=/^m/.test(voiceParams().st)&&!ptVoices().some(x=>MALE_RE.test(x.name));el.innerHTML=v?'✅ Voz em uso: <b>'+escapeHtml(v.name)+'</b>'+(n>1?' • '+n+' vozes em português no celular':'')+(masc?'<br>ℹ️ Não achei uma voz masculina instalada, então o app deixa a voz <b>mais grave e lenta</b>. Para uma voz masculina de verdade: Configurações do celular → <b>Converter texto em voz</b> → engrenagem ⚙️ do mecanismo → <b>Instalar dados de voz</b> → Português (Brasil) → escolha uma <b>voz masculina</b>. Depois volte aqui e escolha ela em “Voz do celular”.':''):(all?'⚠️ O celular tem voz, mas não em português. ':'⚠️ Nenhuma voz instalada no celular. ')+'Instale ou atualize na Play Store o app <b>“Serviços de fala do Google”</b> (Speech Services by Google) e, nas configurações dele, baixe a voz <b>Português (Brasil)</b>. Depois feche e abra o app.'})}
function fillVoiceUI(){const vp=voiceParams();$('#voiceVol').value=voiceVol();$('#volVal').textContent=Math.round(voiceVol()*100)+'%';$('#voiceStyle').value=vp.st;$('#voiceCustom').classList.toggle('hidden',vp.st!=='custom');$('#voicePitch').value=lsGet(PITCHKEY,'1');$('#voiceRate').value=lsGet(RATEKEY,'1');$('#pitchVal').textContent=(+$('#voicePitch').value).toFixed(2).replace('.',',')+(+$('#voicePitch').value<.9?' (grave)':+$('#voicePitch').value>1.15?' (agudo)':'');$('#rateVal').textContent=(+$('#voiceRate').value).toFixed(2).replace('.',',')+(+$('#voiceRate').value<.95?' (devagar)':+$('#voiceRate').value>1.1?' (rápido)':'')}
function fillVoiceList(){const sel=$('#voiceName');if(!sel)return;whenVoices(()=>{const vs=ptVoices(),cur=lsGet(VNAMEKEY,'');sel.innerHTML='<option value="">Automática</option>'+vs.map(v=>`<option value="${escapeHtml(v.name)}">${escapeHtml(v.name)}${MALE_RE.test(v.name)?' (masculina)':''}${v.localService?'':' • precisa de internet'}</option>`).join('');sel.value=vs.some(v=>v.name===cur)?cur:''})}
$('#greetPhrase').value=lsGet(PHRASEKEY,'');$('#greetPhrase').placeholder=DEF_PHRASE;
$('#greetPhrase').addEventListener('input',e=>lsSet(PHRASEKEY,e.target.value));
$('#voiceStyle').addEventListener('change',e=>{lsSet(STYLEKEY,e.target.value);if(e.target.value==='custom'&&lsGet(PITCHKEY,null)===null){lsSet(PITCHKEY,'1');lsSet(RATEKEY,'1')}fillVoiceUI();voiceInfo()});
$('#voiceVol').addEventListener('input',e=>{lsSet(VOLKEY,e.target.value);fillVoiceUI()});$('#voiceVol').addEventListener('change',()=>{try{$('#greetTest').click()}catch(e){}});
['#voicePitch','#voiceRate'].forEach((k,i)=>$(k).addEventListener('input',e=>{lsSet(i?RATEKEY:PITCHKEY,e.target.value);fillVoiceUI()}));
$('#voiceName').addEventListener('change',e=>{lsSet(VNAMEKEY,e.target.value);voiceInfo()});
fillVoiceUI();fillVoiceList();
$('#userName').value=userName();
$('#userName').addEventListener('input',e=>{try{localStorage.setItem(NAMEKEY,e.target.value)}catch(err){}setHello()});
$('#greetSelect').value=greetOn()?'on':'off';
$('#greetSelect').addEventListener('change',e=>{try{localStorage.setItem(GREETKEY,e.target.value)}catch(err){}});
$('#greetTest').addEventListener('click',()=>{const st=$('#greetStatus');st.textContent='Tentando falar…';speak(greetText(),r=>{st.textContent=r==='ok'?'🔊 Falando! Se não ouviu, aumente o volume de mídia (aperte o botão de volume com o app aberto).':r==='sem-voz'?'⚠️ Este navegador não tem a função de voz.':r==='not-allowed'?'⚠️ O celular bloqueou o som. Toque de novo em Ouvir agora.':'⚠️ O celular não conseguiu falar ('+r+'). Veja o aviso acima sobre a voz em português.';voiceInfo()})});

/* ===== Juntar produtos repetidos ===== */
let mergeKey=null;
function openMerge(id){const p0=data.products.find(x=>x.id===id);if(!p0)return;mergeKey=pkey(p0.name);const a=data.products.filter(x=>pkey(x.name)===mergeKey);
const best=a.slice().sort((x,y)=>soldOf(y.id)-soldOf(x.id)||(+y.price||0)-(+x.price||0))[0];
$('#mergeList').innerHTML=a.map((p,i)=>`<label class="item" style="display:flex;gap:10px;align-items:flex-start;cursor:pointer"><input type="radio" name="mKeep" value="${p.id}" ${p===best?'checked':''} style="width:auto;margin-top:4px"><div class="details"><b>Cadastro ${i+1}</b> — vendo por ${money(p.price)} • paguei ${money(p.cost)}<div class="muted">Estoque: ${p.stock===undefined?'não controlado':p.stock+' un.'} • vendidas: ${soldOf(p.id)} un.</div></div></label>`).join('');
const tot=a.reduce((s,p)=>s+Math.max(0,+p.stock||0),0);$('#mergeName').textContent=p0.name;$('#mergeQty').value='';$('#mergeQty').placeholder='Ex.: 3';$('#mergeSum').textContent='Somando todos os cadastros daria '+tot+' un. Conte na prateleira e digite o número certo.';$('#mergeModal').classList.remove('hidden')}
$('#mergeCancel').addEventListener('click',()=>{$('#mergeModal').classList.add('hidden')});
$('#mergeSave').addEventListener('click',()=>{const keepId=($('#mergeModal input[name=mKeep]:checked')||{}).value;const q=String($('#mergeQty').value).trim();const n=Math.floor(Number(q.replace(',','.')));
if(!keepId){alert('Escolha qual preço manter.');return}if(q===''||!Number.isFinite(n)||n<0){alert('Digite quantas unidades você tem de verdade (pode ser 0).');return}
const keep=data.products.find(x=>x.id===keepId);const others=data.products.filter(x=>x!==keep&&pkey(x.name)===mergeKey);const ids=new Set(others.map(x=>x.id));
data.sales.forEach(s=>{(s.items||[]).forEach(i=>{if(ids.has(i.product))i.product=keep.id});if(ids.has(s.product))s.product=keep.id});
data.expenses.forEach(x=>{if(ids.has(x.productId))x.productId=keep.id});
try{cart.forEach(i=>{if(ids.has(i.product))i.product=keep.id})}catch(e){}
data.products=data.products.filter(x=>!ids.has(x.id));keep.stock=n;
$('#mergeModal').classList.add('hidden');save();alert('Pronto! Agora existe um só "'+keep.name+'" com '+n+' un. em estoque. As vendas antigas foram mantidas.')});
/* ===== Venda pela foto do produto ===== */
function prodScore(p,txt,words){const tk=pkey(p.name).split(' ').filter(t=>t.length>=3||/\d/.test(t));if(!tk.length)return 0;let m=0;tk.forEach(t=>{if(words.has(t)||(t.length>=5&&txt.includes(t)))m++});return m/tk.length+m*.01}
function pickSaleProd(id){const p=data.products.find(x=>x.id===id);if(!p)return;$('#saleProductSearch').value='';$('#saleProductSearch').dispatchEvent(new Event('input'));const sel=$('#saleProduct');sel.value=id;sel.dispatchEvent(new Event('change'));$('#saleChips').innerHTML='';$('#saleChips').classList.add('hidden');$('#saleForm').elements.qty.focus()}
$('#saleFoto').addEventListener('click',()=>$('#saleFotoFile').click());
$('#saleFotoFile').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;if(!data.products.length){alert('Cadastre os produtos antes, em Produtos.');return}
const r=await ocrRead(f,'Procurando o produto',true);if(!r)return;const txt=' '+pkey(r.text||'')+' ',words=new Set(txt.trim().split(' '));
const rank=data.products.map(p=>({p,sc:prodScore(p,txt,words)})).filter(x=>x.sc>=.34).sort((a,b)=>b.sc-a.sc);
if(!rank.length){const g=labelGuess(r);alert('Não achei esse produto nos seus cadastros.'+(g.name?'\nLi na foto: "'+g.name+'".':'')+'\nTente de novo mais perto, com boa luz, ou busque pelo nome.');return}
const best=rank[0],close=rank.filter(x=>x.sc>=best.sc-.15).slice(0,4);
if(close.length===1&&best.sc>=.5){pickSaleProd(best.p.id);alert('Achei: "'+best.p.name+'" ('+money(best.p.price)+').\nConfira a quantidade e salve a venda.');return}
$('#saleChips').innerHTML='<div class="muted" style="margin:6px 2px">Qual destes é o produto da foto?</div>'+close.map(x=>`<button type="button" class="secondary small" data-sale-pick="${x.p.id}" style="margin:3px">${escapeHtml(x.p.name)} • ${money(x.p.price)}</button>`).join('');$('#saleChips').classList.remove('hidden')});
document.addEventListener('click',e=>{const b=e.target.closest('[data-sale-pick]');if(b)pickSaleProd(b.dataset.salePick)});
setHello();voiceInfo();
load();showApp();greet();
})();