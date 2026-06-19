import { Store } from './store.js';

const $ = s => document.querySelector(s);
let IMAGES = [];
let current = null;          // id del producto en edición, o '__config__', o null
let listState = { q:'', cat:'__all__' };

gate();

function gate(){
  const ok = sessionStorage.getItem('pet_auth') === '1';
  if(ok){ start(); return; }
  const form = $('#login-form'), err = $('#login-err');
  form.onsubmit = e=>{
    e.preventDefault();
    if($('#login-pass').value === (window.PANEL_PASSWORD||'')){
      sessionStorage.setItem('pet_auth','1');
      $('#login-gate').style.display='none';
      start();
    } else {
      err.textContent = 'Contraseña incorrecta.';
      $('#login-pass').value=''; $('#login-pass').focus();
    }
  };
}

async function start(){
  $('#login-gate').style.display='none';
  $('#admin-app').style.display='block';
  await init();
}

async function init(){
  await Store.load();
  IMAGES = await Store.loadImages();
  fillCatFilter();
  renderList();
  refreshStatus();
  wireTop();
}

/* ============ estado / persistencia ============ */
function touch(){ Store.save(); refreshStatus(); }
function refreshStatus(){ $('#statusbar').classList.toggle('show', Store.hasLocalChanges()); }

function wireTop(){
  $('#search').oninput = e=>{ listState.q=e.target.value.trim().toLowerCase(); renderList(); };
  $('#filter-cat').onchange = e=>{ listState.cat=e.target.value; renderList(); };
  $('#btn-new').onclick = newProduct;
  $('#btn-config').onclick = ()=> openConfig();
  $('#btn-export').onclick = exportJSON;
  $('#btn-export-2').onclick = exportJSON;
  $('#btn-discard').onclick = ()=>{ if(confirm('¿Descartar todos los cambios locales y volver a los datos publicados?')){ Store.discardLocal(); location.reload(); } };
  $('#import-file').onchange = importJSON;
  const lo = $('#btn-logout'); if(lo) lo.onclick = ()=>{ sessionStorage.removeItem('pet_auth'); location.reload(); };
}

function exportJSON(){ Store.export(); }
function importJSON(e){
  const f=e.target.files[0]; if(!f) return;
  const r=new FileReader();
  r.onload=()=>{ try{ Store.data=JSON.parse(r.result); Store.save(); location.reload(); }catch(err){ alert('JSON no válido: '+err.message); } };
  r.readAsText(f);
}

/* ============ listado ============ */
function fillCatFilter(){
  const sel=$('#filter-cat');
  (Store.data.categorias||[]).forEach(c=>{
    const o=document.createElement('option'); o.value=c; o.textContent=c; sel.appendChild(o);
  });
}
function listProducts(){
  return (Store.data.productos||[]).filter(p=>{
    if(listState.cat!=='__all__' && p.categoria!==listState.cat) return false;
    if(listState.q && !p.nombre.toLowerCase().includes(listState.q)) return false;
    return true;
  });
}
function renderList(){
  const items=listProducts();
  $('#list-count').textContent=`${items.length} de ${Store.data.productos.length} productos`;
  const el=$('#list');
  el.innerHTML=items.map(p=>{
    const img = p.imagen ? `<img src="${p.imagen}">` : `<div class="li-noimg">SIN<br>FOTO</div>`;
    const badge = p.badge ? `<span class="li-badge ${Store.badgeClass(p.badge)}" style="background:${badgeColor(p.badge)};color:${p.badge==='TOP'?'#141210':'#fff'}">${p.badge}</span>` : '';
    const off = p.activo===false ? ' inactivo' : '';
    const offtag = p.activo===false ? '<span class="li-off">oculto</span>' : '';
    return `<div class="li ${String(p.id)===String(current)?'active':''}${off}" data-id="${p.id}">
      ${img}
      <div><div class="li-name">${esc(p.nombre)}</div>
      <div class="li-meta">${esc(p.categoria||'sin categoría')}${p.precio!=null?' · '+Store.euro(p.precio):''}</div></div>
      ${offtag||badge}
    </div>`;
  }).join('') || '<div style="padding:30px;text-align:center;color:var(--muted);font-family:var(--font-mono);font-size:12px">Sin resultados</div>';
  el.querySelectorAll('.li').forEach(li=> li.onclick=()=> openEditor(li.dataset.id));
}
function badgeColor(b){ return {TOP:'#FFD21E',OFERTA:'#FF7A1A',NUEVO:'#FF2E92'}[b]||'#ccc'; }

/* ============ editor de producto ============ */
function openEditor(id){
  current=id; renderList();
  const p=Store.data.productos.find(x=>String(x.id)===String(id));
  if(!p) return;
  const f=p.ficha||{};
  const cats=(Store.data.categorias||[]);
  $('#pane').innerHTML=`
  <div class="editor">
    <h2>Editar producto</h2>
    <div class="hint">ID ${p.id} · slug ${esc(p.slug||'')} ${p.url_origen?`· <a href="${p.url_origen}" target="_blank" style="color:var(--pink)">origen ↗</a>`:''}</div>

    <div class="field"><label>Nombre</label><input id="e-nombre" value="${esc(p.nombre)}"></div>

    <div class="row2">
      <div class="field"><label>Categoría</label><select id="e-cat">
        ${cats.map(c=>`<option ${c===p.categoria?'selected':''}>${esc(c)}</option>`).join('')}
        ${cats.includes(p.categoria)?'':`<option selected>${esc(p.categoria||'')}</option>`}
      </select></div>
      <div class="field"><label>Edad mínima</label><select id="e-edad">
        ${opt(['','+12','+16','+18'], p.edad||'')}
      </select></div>
    </div>

    <div class="field"><label>Descripción</label><textarea id="e-desc" placeholder="Descripción del producto...">${esc(p.descripcion||'')}</textarea></div>

    <div class="row3">
      <div class="field"><label>Precio (€)</label><input id="e-precio" type="number" step="0.01" value="${p.precio??''}" placeholder="vacío = Consultar"></div>
      <div class="field"><label>Precio antes (€)</label><input id="e-antes" type="number" step="0.01" value="${p.precio_antes??''}" placeholder="opcional (tachado)"></div>
      <div class="field"><label>Etiqueta</label><select id="e-badge">${opt(['','TOP','OFERTA','NUEVO'], p.badge||'')}</select></div>
    </div>

    <label class="check" style="margin:6px 0 4px"><input type="checkbox" id="e-destacado" ${p.destacado?'checked':''}> Destacado (Packs y Lotes / portada)</label>
    <label class="check" style="margin:6px 0 4px"><input type="checkbox" id="e-activo" ${p.activo!==false?'checked':''}> Activo (visible en el catálogo)</label>

    <fieldset class="fieldset"><legend>Imagen</legend>
      <div class="img-pick">
        <div class="img-prev" id="img-prev">${p.imagen?`<img src="${p.imagen}">`:'<span class="ph">SIN FOTO</span>'}</div>
        <div style="flex:1">
          <div class="field" style="margin-bottom:8px"><label>Ruta de la imagen</label><input id="e-img" value="${esc(p.imagen||'')}" placeholder="images/archivo.jpg"></div>
          <button class="abtn ghost" id="btn-gallery" style="border-color:var(--cream-line);color:var(--ink)">📁 Elegir de la galería (${IMAGES.length})</button>
          <div class="hint" style="margin-top:8px">Para una imagen nueva, copia el archivo a la carpeta <b>images/</b> y escribe aquí su ruta.</div>
          <div class="gallery" id="gallery"></div>
        </div>
      </div>
    </fieldset>

    <fieldset class="fieldset"><legend>Ficha técnica</legend>
      <div class="row2">
        <div class="field"><label>Categoría CE (ej. F2-F3)</label><input id="e-ce" value="${esc(f.categoria_ce||'')}"></div>
        <div class="field"><label>Piezas / referencias</label><input id="e-piezas" value="${esc(f.piezas||'')}"></div>
        <div class="field"><label>Ahorro (ej. 22%)</label><input id="e-ahorro" value="${esc(f.ahorro||'')}"></div>
        <div class="field"><label>Ideal para</label><input id="e-ideal" value="${esc(f.ideal||'')}"></div>
      </div>
    </fieldset>

    <div class="editor-actions">
      <button class="abtn pink" id="btn-save">Guardar cambios</button>
      <button class="abtn danger" id="btn-del">Eliminar producto</button>
      <span class="saved" id="saved">✓ Guardado</span>
    </div>
  </div>`;

  $('#e-img').oninput=()=>{ const v=$('#e-img').value.trim(); $('#img-prev').innerHTML = v?`<img src="${v}">`:'<span class="ph">SIN FOTO</span>'; };
  $('#btn-gallery').onclick=()=>{ const g=$('#gallery'); if(!g.classList.contains('open')){ g.innerHTML=IMAGES.map(i=>`<img src="${i}" title="${i}" data-i="${i}">`).join(''); g.querySelectorAll('img').forEach(im=>im.onclick=()=>{ $('#e-img').value=im.dataset.i; $('#e-img').dispatchEvent(new Event('input')); }); } g.classList.toggle('open'); };
  $('#btn-save').onclick=()=> saveProduct(p);
  $('#btn-del').onclick=()=> delProduct(p);
}

function saveProduct(p){
  p.nombre=$('#e-nombre').value.trim();
  p.categoria=$('#e-cat').value;
  p.edad=$('#e-edad').value||null;
  p.descripcion=$('#e-desc').value.trim();
  p.precio=numOrNull($('#e-precio').value);
  p.precio_antes=numOrNull($('#e-antes').value);
  p.badge=$('#e-badge').value||null;
  p.destacado=$('#e-destacado').checked;
  p.activo=$('#e-activo').checked;
  p.imagen=$('#e-img').value.trim();
  p.placeholder=!p.imagen;
  p.ficha={ categoria_ce:$('#e-ce').value.trim(), piezas:$('#e-piezas').value.trim(), ahorro:$('#e-ahorro').value.trim(), ideal:$('#e-ideal').value.trim() };
  touch(); renderList();
  const s=$('#saved'); s.classList.add('show'); setTimeout(()=>s.classList.remove('show'),1600);
}
function delProduct(p){
  if(!confirm(`¿Eliminar "${p.nombre}"? Esto solo afecta al catálogo, no borra la imagen del disco.`)) return;
  Store.data.productos=Store.data.productos.filter(x=>x!==p);
  current=null; touch(); renderList();
  $('#pane').innerHTML='<div class="placeholder-pane">Producto eliminado.<br>Selecciona otro.</div>';
}
function newProduct(){
  const id='new-'+Date.now();
  const p={ id, slug:id, nombre:'Nuevo producto', categoria:(Store.data.categorias||[])[0]||'Otros Articulos',
    imagen:'', placeholder:true, descripcion:'', precio:null, precio_antes:null, badge:null, edad:null,
    destacado:false, activo:true, ficha:{categoria_ce:'',piezas:'',ahorro:'',ideal:''}, url_origen:'' };
  Store.data.productos.unshift(p); touch(); renderList(); openEditor(id);
}

/* ============ ajustes globales ============ */
function openConfig(){
  current='__config__'; renderList();
  const c=Store.data.config||{};
  $('#pane').innerHTML=`
  <div class="editor">
    <h2>Ajustes del catálogo</h2>
    <div class="hint">Textos de la portada y datos de tiendas.</div>
    <div class="row2">
      <div class="field"><label>Título línea 1</label><input id="c-t1" value="${esc(c.titulo_1||'')}"></div>
      <div class="field"><label>Título línea 2 (rosa)</label><input id="c-t2" value="${esc(c.titulo_2||'')}"></div>
    </div>
    <div class="field" style="max-width:200px"><label>Año</label><input id="c-anio" value="${esc(c.anio||'')}"></div>
    <div class="field"><label>Aviso de recogida en tienda</label><textarea id="c-aviso">${esc(c.aviso||'')}</textarea></div>
    <div class="field"><label>Tiendas (una por línea)</label><textarea id="c-tiendas">${esc((c.tiendas||[]).join('\n'))}</textarea></div>
    <div class="editor-actions">
      <button class="abtn pink" id="c-save">Guardar ajustes</button>
      <span class="saved" id="saved">✓ Guardado</span>
    </div>
  </div>`;
  $('#c-save').onclick=()=>{
    Store.data.config={ ...c,
      titulo_1:$('#c-t1').value, titulo_2:$('#c-t2').value, anio:$('#c-anio').value,
      aviso:$('#c-aviso').value, tiendas:$('#c-tiendas').value.split('\n').map(s=>s.trim()).filter(Boolean) };
    touch(); const s=$('#saved'); s.classList.add('show'); setTimeout(()=>s.classList.remove('show'),1600);
  };
}

/* ============ utils ============ */
function opt(arr, sel){ return arr.map(v=>`<option value="${v}" ${v===sel?'selected':''}>${v||'— ninguna —'}</option>`).join(''); }
function numOrNull(v){ v=String(v).trim(); return v===''?null:Number(v); }
function esc(s){ return String(s??'').replace(/[&<>"]/g, m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m])); }
