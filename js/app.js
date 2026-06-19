import { Store } from './store.js';

const $ = s => document.querySelector(s);
let state = { cat:'all', age:null, q:'' };

init();

async function init(){
  await Store.load();
  const cfg = Store.data.config || {};
  $('#t1').textContent = cfg.titulo_1 ? cfg.titulo_1.toLowerCase().replace(/^\w/,c=>c.toUpperCase()) : 'Todo el';
  $('#t2').textContent = (cfg.titulo_2 || 'arsenal').toLowerCase();
  $('#kicker').textContent = `Catálogo ${cfg.anio || '2026'}`;
  $('#foot-tiendas').innerHTML = (cfg.tiendas||[]).map(mapsLink).join('');
  $('#foot-cats').innerHTML = (Store.data.categorias||[]).slice(0,7).map(c=>`<li>${esc(c)}</li>`).join('');
  buildFilters();
  render();
  $('#search').oninput = e=>{ state.q=e.target.value.trim(); render(); };
}

function buildFilters(){
  const activos = (Store.data.productos||[]).filter(p=>p.activo!==false);
  const presentes = new Set(activos.map(p=>p.categoria));
  const cats = (Store.data.categorias || []).filter(c=>presentes.has(c));

  const c = $('#filters');
  c.innerHTML = '';
  c.appendChild(filter('Todo', 'cat', 'all', state.cat==='all'));
  cats.forEach(cat=> c.appendChild(filter(cat, 'cat', cat, state.cat===cat)));

  const a = $('#age-filters');
  a.innerHTML = '';
  a.appendChild(filter('Todas edades', 'age', '', state.age===null));
  ['+12','+16','+18'].forEach(e=> a.appendChild(filter(e, 'age', e, state.age===e)));

  const onClick = ev=>{
    const b = ev.target.closest('.filter'); if(!b) return;
    if(b.dataset.kind==='cat'){ state.cat=b.dataset.v; }
    else { state.age = b.dataset.v || null; }
    buildFilters(); render();
  };
  c.onclick = onClick;
  a.onclick = onClick;
}
function filter(label, kind, v, active){
  const b=document.createElement('button');
  b.className='filter'+(active?' active':'');
  b.textContent=label; b.dataset.v=v; b.dataset.kind=kind;
  return b;
}

function filtered(){
  return (Store.data.productos||[]).filter(p=>{
    if(p.activo===false) return false;          // no está en el catálogo
    if(state.cat!=='all' && p.categoria!==state.cat) return false;
    if(state.age && p.edad!==state.age) return false;
    if(state.q){
      const q=state.q.toLowerCase();
      if(!(p.nombre.toLowerCase().includes(q) || (p.categoria||'').toLowerCase().includes(q) || (p.descripcion||'').toLowerCase().includes(q))) return false;
    }
    return true;
  });
}

function render(){
  const list = filtered();
  $('#count-line').textContent = `${list.length} producto${list.length!==1?'s':''}`;
  const grid = $('#grid');
  if(!list.length){ grid.innerHTML='<div class="no-res">Sin resultados. Prueba a cambiar los filtros.</div>'; return; }
  grid.innerHTML = list.map(card).join('');
}

const TAG = { 'TOP':'top', 'OFERTA':'sale', 'NUEVO':'new' };
const TAGLABEL = { 'top':'TOP', 'sale':'Oferta', 'new':'Nuevo' };
function media(p){
  return p.imagen ? `<img src="${p.imagen}" alt="${esc(p.nombre)}" class="product-photo" loading="lazy">`
                  : `<div class="noimg">SIN FOTO<br>(añádela en el panel)</div>`;
}
function priceHTML(p){
  if(p.precio==null) return `<span class="ask">Consultar</span>`;
  const old = p.precio_antes!=null ? `<span class="old">${Store.euro(p.precio_antes)}</span>` : '';
  const promo = p.oferta ? `<span class="promo">${esc(p.oferta)}</span>` : '';
  return `${old}${Store.euro(p.precio)}${promo}`;
}
function card(p){
  const tcls = TAG[p.badge];
  const tag = tcls ? `<span class="product-tag ${tcls}">${TAGLABEL[tcls]}</span>` : '';
  const age = p.edad ? `<span class="product-age">${esc(p.edad)}</span>` : '';
  return `<a class="product" href="producto.html?id=${encodeURIComponent(p.id)}">
    <div class="product-img">
      ${media(p)}${tag}${age}
    </div>
    <div class="product-body">
      <h3 class="product-name">${esc(p.nombre)}</h3>
      <span class="product-meta">Cat: ${esc(p.categoria||'—')}</span>
      <div class="product-footer">
        <div class="price">${priceHTML(p)}</div>
        <span class="add-btn go" aria-label="Ver producto"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" x2="19" y1="12" y2="12"/><polyline points="12 5 19 12 12 19"/></svg></span>
      </div>
    </div>
  </a>`;
}

function mapsLink(t){
  return `<li><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(t)}" target="_blank" rel="noopener">${esc(t)}</a></li>`;
}
function esc(s){ return String(s??'').replace(/[&<>"]/g, m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m])); }
