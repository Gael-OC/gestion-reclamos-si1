-- Se incluye desde 02_datos_academicos.sql. Marcas reales, situaciones inventadas.
WITH personas(n, nombre) AS (
    VALUES (1, 'Paula Herrera'), (2, 'Mateo Cortés'), (3, 'Fernanda Pizarro'),
           (4, 'Sebastián Fuentes'), (5, 'Natalia González'), (6, 'Felipe Vega'),
           (7, 'Daniela Araya'), (8, 'Martín Morales'), (9, 'Constanza Silva'),
           (10, 'Nicolás Castillo'), (11, 'Josefina Reyes'), (12, 'Tomás Navarro')
), renombradas AS (
    UPDATE usuario u SET nombre = p.nombre
    FROM personas p, perfil rol
    WHERE u.correo = CASE p.n WHEN 1 THEN 'cliente@demo.local'
        ELSE 'consumidor' || p.n || '@reclamos.test' END
      AND u.nombre = 'Consumidor académico ' || p.n
      AND u.id_perfil = rol.id_perfil AND rol.nombre = 'cliente'
    RETURNING u.id_usuario, u.nombre, 'Consumidor académico ' || p.n AS nombre_anterior
)
UPDATE reclamo r SET consumidor_nombre = u.nombre
FROM renombradas u
WHERE r.folio_anterior IS NOT NULL AND r.id_consumidor = u.id_usuario
  AND r.consumidor_nombre = u.nombre_anterior;

CREATE TEMP TABLE casos_muestra_si1 ON COMMIT DROP AS
WITH casos(n, empresa, mercado, asunto, descripcion) AS (
    VALUES
    (1, 'Entel', 'Telecomunicaciones', 'Cambio de plan pendiente',
        'Solicité pasar mi línea a un plan más básico antes del próximo ciclo. La app aún muestra el plan anterior. Quiero confirmar qué fecha se aplicará el cambio.'),
    (2, 'Entel', 'Telecomunicaciones', 'Reposición de SIM con el mismo número',
        'Perdí el teléfono y pedí el bloqueo de la SIM. Ya tengo un equipo de reemplazo y necesito que la nueva SIM quede con mi número anterior.'),
    (3, 'Entel', 'Telecomunicaciones', 'Detalle de consumo de datos',
        'Recibí un aviso de que me queda poca navegación. Quiero revisar el detalle del período para identificar qué días concentraron el consumo.'),
    (4, 'Movistar', 'Telecomunicaciones', 'Reagendar instalación de fibra',
        'Solicité la instalación de fibra para un departamento al que me acabo de mudar. Ya no podré estar en la franja reservada y necesito mover la visita.'),
    (5, 'Movistar', 'Telecomunicaciones', 'Devolución de equipo de internet',
        'Pedí terminar el servicio por cambio de domicilio. Necesito saber dónde puedo devolver el router y cómo obtener un comprobante de entrega.'),
    (6, 'Movistar', 'Telecomunicaciones', 'Confirmar facturación tras cambio de plan',
        'El precio que figura para el próximo mes es distinto del total de la última boleta. Pido el desglose para entender si ambos corresponden al mismo plan.'),
    (7, 'WOM', 'Telecomunicaciones', 'Seguimiento de portabilidad',
        'Pedí portar la línea y recibí un número de solicitud. La consulta en línea sigue indicando que está en revisión. Necesito saber cuándo puedo activar la SIM.'),
    (8, 'WOM', 'Telecomunicaciones', 'Activación de eSIM en equipo nuevo',
        'Cambié de teléfono y quiero trasladar mi línea al equipo nuevo. El QR anterior ya lo había usado. Solicito que me indiquen cómo emitir el de reemplazo.'),
    (9, 'WOM', 'Telecomunicaciones', 'Consulta por bolsa de roaming',
        'Voy a viajar a Argentina por unos días. Antes de activar la bolsa de roaming quiero confirmar desde cuándo se cuentan las horas de vigencia.'),
    (10, 'Falabella', 'Retail', 'Cambio de talla de chaqueta comprada en línea',
        'La chaqueta llegó a tiempo, pero me queda grande. Está sin uso y tengo la boleta digital. Quiero cambiarla por una talla menos en una sucursal.'),
    (11, 'Falabella', 'Retail', 'Retiro de pedido por otra persona',
        'Compré un escritorio con retiro en tienda y estaré fuera de la ciudad. Necesito autorizar a otra persona y saber qué debe llevar para retirar el pedido.'),
    (12, 'Falabella', 'Retail', 'Pieza de repuesto para silla de escritorio',
        'Al armar la silla encontré una rueda con un pasador distinto al resto. Quisiera pedir esa pieza por separado porque el resto del producto está en buen estado.'),
    (13, 'Paris', 'Retail', 'Coordinar retiro de un colchón para cambio',
        'Recibí el colchón y al revisar la etiqueta vi que el ancho no coincide con la medida del marco. Quiero consultar el cambio y coordinar el retiro.'),
    (14, 'Paris', 'Retail', 'Recuperar comprobante de compra en tienda',
        'Quiero solicitar un cambio de un regalo. El correo con la boleta ya no está disponible, pero conservo la fecha de compra y el comprobante de pago.'),
    (15, 'Paris', 'Retail', 'Confirmar entrega en conserjería',
        'El seguimiento indica entrega en mi edificio. La conserjería tiene varios paquetes del mismo día y necesito el nombre que quedó en el comprobante de recepción.'),
    (16, 'Lider', 'Retail', 'Revisión de sustitución en el pedido',
        'El pedido de supermercado incluye un producto de reemplazo de distinto tamaño. Quiero confirmar cómo se calculó su precio en la boleta final.'),
    (17, 'Lider', 'Retail', 'Cambiar la franja de retiro del supermercado',
        'Reservé el retiro para la tarde, pero saldré del trabajo después del horario elegido. Pido saber si puedo moverlo a la primera franja del día siguiente.'),
    (18, 'Lider', 'Retail', 'Consulta por promoción aplicada en caja',
        'Compré dos paquetes del mismo café. La boleta muestra un descuento, pero no logro reconocer la promoción que corresponde a esos productos.'),
    (19, 'Jumbo', 'Retail', 'Detalle del peso facturado en frutas',
        'La boleta del pedido muestra un peso distinto al que estimé al comprar. Quisiera recibir el detalle del pesaje antes de confirmar el total.'),
    (20, 'Jumbo', 'Retail', 'Separar productos refrigerados para el retiro',
        'Agregué productos refrigerados a un pedido para retiro. Necesito confirmar si puedo pasar por ellos al final de la ventana que elegí.'),
    (21, 'Jumbo', 'Retail', 'Solicitar copia de la boleta del despacho',
        'Recibí el pedido en el domicilio indicado. Todavía no encuentro el documento en el correo y necesito una copia para rendir la compra.'),
    (22, 'LATAM Airlines', 'Transporte', 'Cambio de fecha del tramo de regreso',
        'Tengo un viaje de ida y vuelta entre La Serena y Santiago. Quisiera mantener la ida y cotizar el cambio de regreso al día siguiente.'),
    (23, 'LATAM Airlines', 'Transporte', 'Verificar equipaje de una reserva',
        'La compra se hizo desde otra cuenta y solo tengo el código de reserva. Necesito confirmar qué equipaje incluye el pasaje antes de ir al aeropuerto.'),
    (24, 'LATAM Airlines', 'Transporte', 'Corregir segundo apellido de pasajero',
        'Detecté un error de escritura en el segundo apellido al revisar el itinerario. Solicito orientación para que el nombre coincida con el documento de viaje.'),
    (25, 'Starken', 'Transporte', 'Recibir encomienda en sucursal',
        'No estaré en el domicilio indicado cuando llegue el envío. Quiero saber si es posible pedir el retiro en sucursal con el código de seguimiento.'),
    (26, 'Starken', 'Transporte', 'Actualizar número de contacto de un envío',
        'El contacto que figura en la orden corresponde a un número antiguo. Solicito actualizarlo para recibir los avisos mientras la encomienda está en tránsito.'),
    (27, 'Starken', 'Transporte', 'Confirmar plazo de retiro de encomienda',
        'El envío llegó a sucursal, pero estaré fuera de la comuna unos días. Quisiera confirmar hasta qué día puedo retirarlo o si puede ir un tercero.'),
    (28, 'Aguas del Valle', 'Servicios básicos', 'Revisión de lectura del medidor',
        'La boleta de este mes muestra una lectura estimada. Tengo una foto del medidor y quiero enviarla para que puedan revisar el consumo del período.'),
    (29, 'Aguas del Valle', 'Servicios básicos', 'Cambio de nombre en la boleta de agua',
        'La boleta sigue a nombre de quien ocupaba antes la vivienda. Tengo el contrato de arriendo y necesito saber cómo actualizar el nombre de contacto.'),
    (30, 'Aguas del Valle', 'Servicios básicos', 'Confirmar saldo después de un pago',
        'Pagué la última boleta por internet. El comprobante está emitido, pero la consulta de saldo aún muestra el período. Quisiera confirmar la imputación.'),
    (31, 'CGE', 'Servicios básicos', 'Desglose de consumo tras cambio de medidor',
        'Se reemplazó el medidor a mitad del período. Quiero entender cómo aparecen las lecturas del equipo anterior y del nuevo en la misma boleta.'),
    (32, 'CGE', 'Servicios básicos', 'Actualizar correo de la boleta eléctrica',
        'Perdí el acceso al correo que usaba para recibir la boleta. Necesito ingresar una dirección nueva con el mismo número de cliente.'),
    (33, 'CGE', 'Servicios básicos', 'Consulta por boleta de un inmueble desocupado',
        'El departamento estuvo vacío y la boleta incluye conceptos además del consumo. Pido ayuda para distinguir los cargos fijos y el consumo registrado.'),
    (34, 'BancoEstado', 'Mercado financiero', 'Obtener comprobante de transferencia anterior',
        'Necesito respaldar un pago de arriendo de hace varios meses. Veo el movimiento en la cartola, pero quisiera descargar un comprobante individual.'),
    (35, 'BancoEstado', 'Mercado financiero', 'Consultar estado de tarjeta de reemplazo',
        'Pedí reponer mi tarjeta y la app indica que la solicitud se recibió. Quiero confirmar dónde y en qué horario puedo retirar la nueva.'),
    (36, 'BancoEstado', 'Mercado financiero', 'Identificar abono recibido en la cartola',
        'Apareció un abono que coincide con el monto que estaba esperando, pero la glosa es abreviada. Solicito confirmar el detalle disponible de la operación.')
)
SELECT r.id_reclamo, c.empresa, c.mercado, c.asunto, c.descripcion
FROM generate_series(1, 120) s(n)
JOIN casos c ON c.n = 1 + ((s.n - 1 + ((s.n - 1) / 36) * 7) % 36)
JOIN reclamo r ON r.folio_anterior = 'SI1-' || LPAD(s.n::text, 4, '0')
WHERE r.origen = 'portal' AND r.asunto = 'Reclamo académico ' || s.n
  AND r.descripcion = 'Descripción ficticia para pruebas del proceso.';

INSERT INTO empresa (nombre)
SELECT DISTINCT c.empresa FROM casos_muestra_si1 c
WHERE NOT EXISTS (SELECT FROM empresa e WHERE LOWER(e.nombre) = LOWER(c.empresa));

WITH empresas AS (
    SELECT LOWER(nombre) AS nombre, MIN(id_empresa) AS id_empresa FROM empresa GROUP BY 1
), mercados AS (
    SELECT mercado, MIN(id_clasificacion) AS id_clasificacion FROM clasificacion
    WHERE categoria = 'General' AND producto = 'Sin especificar' AND motivo = 'Sin clasificar'
    GROUP BY mercado
)
UPDATE reclamo r
SET asunto = c.asunto, descripcion = c.descripcion, empresa_nombre = c.empresa,
    id_empresa = e.id_empresa, categoria = c.mercado, id_clasificacion = m.id_clasificacion,
    resultado = CASE r.resultado
        WHEN 'Resultado ficticio de la carga académica.'
            THEN 'Se informó por correo el resultado de la revisión y se confirmó el cierre de la solicitud.'
        WHEN 'Caso duplicado en la muestra académica.'
            THEN 'La solicitud continúa en el expediente que ya estaba abierto para la misma operación.'
        ELSE r.resultado
    END
FROM casos_muestra_si1 c
JOIN empresas e ON e.nombre = LOWER(c.empresa)
JOIN mercados m ON m.mercado = c.mercado
WHERE r.id_reclamo = c.id_reclamo;

UPDATE gestion g SET detalle = CASE g.detalle
    WHEN 'Reclamo de la carga académica.' THEN 'Reclamo ingresado por el portal.'
    WHEN 'Estado inicial de la carga académica.' THEN 'El expediente avanzó en la revisión.'
    ELSE r.resultado
END
FROM casos_muestra_si1 c JOIN reclamo r USING (id_reclamo)
WHERE g.id_reclamo = r.id_reclamo AND (
    (g.accion = 'creacion' AND g.detalle = 'Reclamo de la carga académica.')
    OR (g.accion = 'cambio_estado' AND g.detalle IN ('Estado inicial de la carga académica.',
        'Resultado ficticio de la carga académica.', 'Caso duplicado en la muestra académica.'))
);

UPDATE antecedente a SET contenido = 'Entregué el comprobante de la operación y el número de la solicitud.'
FROM casos_muestra_si1 c
WHERE a.id_reclamo = c.id_reclamo AND a.contenido = 'Descripción ficticia del comprobante original.';
