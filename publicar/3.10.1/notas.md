Versión 3.10.1 (arreglo: no se podían arrastrar los compas después de esconderlos y volver a mostrarlos):
- Al volver a mostrar a los compas, la app ahora vuelve a armar el ratón varias veces mientras Windows termina de asentar la ventana, y cada vez que el cursor entra a un compa obliga a Windows a quitar el "transparente al clic".
- El arrastre es más tolerante: ya no se cancela por un solo movimiento que diga "botón sin apretar".
- El app.log anota los arrastres cancelados y los clics que no encontraron compa, para poder seguirle la pista si algo falla.
