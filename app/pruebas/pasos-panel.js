module.exports = async ({ ventanas, foto, js, espera }) => {
  await espera(3000);
  const { overlay, panel } = ventanas();
  console.log('PANEL', await js(panel, `JSON.stringify({tarjetas: document.querySelectorAll('.tarjeta').length, modal: !document.querySelector('#modal').classList.contains('oculto'), app: typeof window.app})`));
  await foto(panel, 'p1');
};
