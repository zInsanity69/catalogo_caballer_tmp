import { Store } from './store.js';

const $ = s => document.querySelector(s);
const esc = s => String(s??'').replace(/[&<>"]/g, m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));
const TAG = { 'TOP':'top', 'OFERTA':'sale', 'NUEVO':'new' };
const TAGLABEL = { 'top':'TOP', 'sale':'Oferta', 'new':'Nuevo' };

init();

async function init(){
  await Store.load();
  const cfg = Store.data.config || {};
  $('#foot-tiendas').innerHTML = (cfg.tiendas||[]).map(t=>`<li><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(t)}" target="_blank" rel="noopener">${esc(t)}</a></li>`).join('');
  const id = new URLSearchParams(location.search).get('id');
  const p = (Store.data.productos||[]).find(x=>String(x.id)===String(id));
  if(!p){ $('#page').innerHTML = `<section class="section"><div class="no-res">Producto no encontrado. <a href="index.html" style="color:var(--pink)">Volver al catálogo</a></div></section>`; return; }
  document.title = `${p.nombre} · La Petardería`;
  render(p, cfg);
}

function media(p, cls){
  return p.imagen ? `<img src="${p.imagen}" alt="${esc(p.nombre)}" class="${cls}">`
                  : `<div class="noimg">SIN FOTO<br>(añádela en el panel de admin)</div>`;
}
function priceHTML(p){
  if(p.precio==null) return `<span class="ask">Consultar</span>`;
  const old = p.precio_antes!=null ? `<span style="font-size:22px;text-decoration:line-through;opacity:.4;margin-right:10px;color:var(--ink)">${Store.euro(p.precio_antes)}</span>` : '';
  return `${old}${Store.euro(p.precio)}`;
}
function smallCard(r){
  const tcls=TAG[r.badge]; const tag=tcls?`<span class="product-tag ${tcls}">${TAGLABEL[tcls]}</span>`:'';
  const age=r.edad?`<span class="product-age">${esc(r.edad)}</span>`:'';
  const price = r.precio!=null ? (r.precio_antes!=null?`<span class="old">${Store.euro(r.precio_antes)}</span>`:'')+Store.euro(r.precio) : '<span class="ask">Consultar</span>';
  return `<a class="product" href="producto.html?id=${encodeURIComponent(r.id)}">
    <div class="product-img">${media(r,'product-photo')}${tag}${age}</div>
    <div class="product-body">
      <h3 class="product-name">${esc(r.nombre)}</h3>
      <span class="product-meta">Cat: ${esc(r.categoria||'—')}</span>
      <div class="product-footer"><div class="price">${price}</div>
      <span class="add-btn go"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" x2="19" y1="12" y2="12"/><polyline points="12 5 19 12 12 19"/></svg></span></div>
    </div>
  </a>`;
}

function render(p, cfg){
  const f = p.ficha||{};
  const catName = p.categoria || 'Catálogo';
  const tags = [ f.categoria_ce?`Cat. ${f.categoria_ce}`:null, 'Homologado CE', p.imagen?'Stock disponible':null ]
    .filter(Boolean).map(t=>`<span class="tag">${esc(t)}</span>`).join('');
  const specs = [ ['Piezas',f.piezas], ['Edad',p.edad], ['Ahorro',f.ahorro], ['Ideal',f.ideal] ]
    .filter(r=>r[1]).map(r=>`<div class="pd-spec-row"><span>${r[0]}</span><span>${esc(String(r[1]))}</span></div>`).join('');
  const related = (Store.data.productos||[]).filter(x=>x.categoria===p.categoria && x.id!==p.id).slice(0,4);

  $('#page').innerHTML = `
  <div class="pd">
    <div class="pd-gallery">
      ${media(p,'pd-photo')}
      ${p.edad?`<span class="pd-age">${esc(p.edad)}</span>`:''}
    </div>
    <div class="pd-info">
      <div class="breadcrumb"><a href="index.html">Catálogo</a> · ${esc(catName)}</div>
      <div class="tag-row">${tags}</div>
      <h1>${esc(p.nombre)}</h1>
      <div class="pd-price">${priceHTML(p)}</div>
      ${p.oferta?`<div class="pd-promo">Oferta: ${esc(p.oferta)}</div>`:''}
      ${p.descripcion?`<p class="pd-desc">${esc(p.descripcion)}</p>`:''}
      ${specs?`<div class="pd-specs"><h4>Ficha técnica</h4>${specs}</div>`:''}
      <div class="pd-actions">
        <a class="btn btn-ghost" href="index.html">← Volver al catálogo</a>
      </div>
    </div>
  </div>

  ${related.length?`
  <section class="section" style="padding-top:0">
    <div class="section-head"><h2 class="section-title">También te <span class="accent">molarán</span></h2></div>
    <div class="products-grid">${related.map(smallCard).join('')}</div>
  </section>`:''}
  `;
}
