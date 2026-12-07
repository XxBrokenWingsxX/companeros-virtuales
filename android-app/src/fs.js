// casa.js solo lee catalogo.json al cargar; en Android viene embebido en el paquete.
import catalogo from '../../app/cuarto/catalogo.json';
export const readFileSync = () => catalogo;
export default { readFileSync };
