// Contact sheet of every 3D-rendered icon (for checking item models). Optional: window.__only = ['id', …]
const ids = window.__only || Object.keys(G.icons);
const d = document.createElement('div');
d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#fff8e6;display:flex;flex-wrap:wrap;align-content:flex-start;gap:6px;padding:10px;overflow:hidden;font:600 13px Fredoka,sans-serif;color:#5b3a1e';
d.innerHTML = ids.map((id) => `<div style="width:118px;text-align:center;background:#fff;border-radius:12px;padding:4px 0 6px"><img src="${G.icons[id]}" style="width:104px;height:104px;display:block;margin:auto"><span>${id}</span></div>`).join('');
document.body.appendChild(d);
