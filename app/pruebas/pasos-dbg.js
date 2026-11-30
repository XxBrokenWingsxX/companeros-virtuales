module.exports = async ({ ventanas, js, espera }) => {
  const { panel } = ventanas(); const P = (c) => js(panel, c);
  await espera(1500); for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(200); }
  console.log('DBG', await P(`(() => { const l = document.querySelector('.tarjeta .switch'); const inp = l.querySelector('input'); window.__ev = []; inp.addEventListener('change', () => __ev.push('change ' + inp.checked)); l.addEventListener('click', (e) => __ev.push('click ' + e.target.tagName)); return l.outerHTML; })()`));
  const r = await P(`(() => { const b = document.querySelector('.tarjeta .switch i').getBoundingClientRect(); return {x: b.x + b.width/2, y: b.y + b.height/2}; })()`);
  panel.webContents.sendInputEvent({ type: 'mouseDown', x: r.x, y: r.y, button: 'left', clickCount: 1 });
  panel.webContents.sendInputEvent({ type: 'mouseUp', x: r.x, y: r.y, button: 'left', clickCount: 1 });
  await espera(800);
  console.log('DBG', await P(`JSON.stringify(__ev)`), await P(`document.querySelector('#modal').className`));
};
