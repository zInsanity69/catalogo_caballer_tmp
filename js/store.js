/* Store compartido entre catálogo y admin.
   Fuente de verdad desplegada: data/products.json
   Cambios del admin se guardan en localStorage y se PUBLICAN exportando el JSON. */
const LS_KEY = 'petarderia_data_v1';

export const Store = {
  data: null,

  async load(){
    // 1) cambios locales del admin (si existen) tienen prioridad para previsualizar
    const local = localStorage.getItem(LS_KEY);
    if (local){
      try { this.data = JSON.parse(local); return this.data; } catch(e){}
    }
    // 2) datos publicados
    const res = await fetch('data/products.json', {cache:'no-store'});
    this.data = await res.json();
    return this.data;
  },

  async loadImages(){
    try{ const r = await fetch('data/images.json',{cache:'no-store'}); return await r.json(); }
    catch(e){ return []; }
  },

  hasLocalChanges(){ return !!localStorage.getItem(LS_KEY); },

  save(){ localStorage.setItem(LS_KEY, JSON.stringify(this.data)); },

  discardLocal(){ localStorage.removeItem(LS_KEY); },

  export(){
    const blob = new Blob([JSON.stringify(this.data, null, 2)], {type:'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'products.json'; a.click();
    URL.revokeObjectURL(url);
  },

  // helpers
  euro(n){
    if (n === null || n === undefined || n === '') return null;
    return Number(n).toLocaleString('es-ES',{minimumFractionDigits:2, maximumFractionDigits:2}) + '€';
  },
  badgeClass(b){ return ({'TOP':'top','OFERTA':'oferta','NUEVO':'nuevo'})[b] || ''; }
};
