import assert from 'node:assert/strict'
import { createServer } from 'vite'

/*
 * Pruebas de la lógica de la interfaz que no depende de la API: traducción
 * de respuestas, filtros del listado, validación del formulario y el paso
 * que sigue en el BPMN. Las reglas de negocio se prueban en el backend.
 */
const server = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
})

try {
  const cargar = (ruta) => server.ssrLoadModule(ruta)
  const auth = await cargar('/src/features/auth/model.ts')
  const mapeo = await cargar('/src/features/datos/mapeo.ts')
  const listado = await cargar('/src/features/reclamos/listado/model.ts')
  const paginacion = await cargar(
    '/src/features/reclamos/listado/paginacion.ts',
  )
  const registro = await cargar('/src/features/reclamos/registro/validacion.ts')
  const pasos = await cargar('/src/features/funcionario/pasos.ts')

  assert.equal(auth.inicioPorRol('cliente'), '/portal')
  assert.equal(auth.inicioPorRol('supervisor'), '/supervisor')
  assert.equal(auth.inicioPorRol('administrador'), '/supervisor')
  assert.equal(auth.inicioPorRol('funcionario'), '/funcionario')
  assert.ok(auth.emailValido('persona@correo.cl'))
  assert.ok(!auth.emailValido('persona@correo'))

  const api = (cambios) => ({
    id: 7,
    folio: 'R-2026-000007',
    asunto: 'Cobro duplicado',
    origen: 'portal',
    antecedentes_recibidos: false,
    estado: 'en_gestion',
    consumidor_nombre: 'Consumidor de prueba',
    empresa_nombre: 'Empresa de prueba',
    categoria: 'Retail',
    canal: 'web',
    // 23:30 del 1 de diciembre en Chile (UTC-3): la fecha civil es el 1.
    fecha_ingreso: '2026-12-02T02:30:00Z',
    funcionario: { id: 3, nombre: 'Funcionario de prueba', rol: 'funcionario' },
    plazo: {
      fecha_limite: '2026-12-21',
      dias_transcurridos: 6,
      dias_restantes: 13,
      situacion: 'en_plazo',
    },
    ...cambios,
  })
  const fila = mapeo.aListado(api(), null)
  assert.equal(fila.id, 'R-2026-000007')
  assert.equal(fila.apiId, 7)
  assert.equal(fila.fechaIngreso, '2026-12-01')
  assert.equal(fila.responsableId, '3')
  assert.equal(fila.atencion, 'en_plazo')
  assert.equal(fila.diasRestantes, 13)
  const cerrado = mapeo.aListado(
    api({
      estado: 'cerrado',
      plazo: {
        fecha_limite: '2026-12-21',
        dias_transcurridos: 9,
        dias_restantes: null,
        situacion: 'cerrado_en_plazo',
      },
    }),
    null,
  )
  assert.equal(cerrado.fechaCierre, '2026-12-10')
  assert.equal(cerrado.cierreEnPlazo, true)
  assert.equal(cerrado.atencion, 'no_aplica')
  assert.equal(mapeo.fechaVista('2026-12-09'), '09-12-2026')
  assert.equal(
    mapeo.resultadoEmpresa([
      { tipo: 'solicitud_empresa' },
      { tipo: 'respuesta_empresa' },
    ]),
    'respuesta',
  )
  assert.equal(
    mapeo.resultadoEmpresa([
      { tipo: 'respuesta_empresa' },
      { tipo: 'solicitud_empresa' },
    ]),
    null,
  )
  console.log('Traducción de la API: folio, fechas de Chile, plazo y cierre.')

  const filas = [
    fila,
    {
      ...fila,
      id: 'R-2026-000008',
      apiId: 8,
      responsableId: null,
      responsable: undefined,
      atencion: 'vencido',
      diasRestantes: -2,
      mercado: 'Educación',
    },
    {
      ...fila,
      id: 'R-2026-000009',
      apiId: 9,
      atencion: 'por_vencer',
      diasRestantes: 1,
    },
  ]
  const responsables = [{ id: '3', nombre: 'Funcionario de prueba' }]
  const filtros = {
    buscar: '',
    estado: '',
    mercado: '',
    responsable: '',
    alcance: 'todos',
    atencion: 'todos',
    orden: 'urgentes',
  }
  const filtrar = (cambios) =>
    listado.filtrarReclamos(
      filas,
      { ...filtros, ...cambios },
      '3',
      responsables,
    )
  assert.deepEqual(
    filtrar({}).map((row) => row.apiId),
    [8, 9, 7],
  )
  assert.equal(filtrar({ atencion: 'sin_asignar' }).length, 1)
  assert.equal(filtrar({ atencion: 'vencidos' }).length, 1)
  assert.equal(filtrar({ atencion: 'por_vencer' }).length, 1)
  assert.equal(filtrar({ alcance: 'mios' }).length, 2)
  assert.equal(filtrar({ buscar: 'educacion' }).length, 1)
  assert.equal(filtrar({ buscar: 'R-2026-000009' }).length, 1)
  for (let pagina = 1; pagina <= 20; pagina += 1) {
    const visibles = paginacion.paginasVisibles(pagina, 20)
    assert.ok(visibles.length <= 7)
    assert.ok(
      visibles.includes(pagina) &&
        visibles.includes(1) &&
        visibles.includes(20),
    )
  }
  console.log(
    'Listado: orden por plazo, filtros, búsqueda sin tildes y paginación.',
  )

  const vacio = {
    asunto: ' ',
    empresa: '',
    mercado: '',
    comuna: '',
    descripcion: '\n',
  }
  assert.equal(Object.keys(registro.validarNuevoReclamo(vacio)).length, 5)
  assert.deepEqual(
    registro.validarNuevoReclamo({
      asunto: 'Cobro duplicado',
      empresa: 'Empresa de prueba',
      mercado: 'Retail',
      comuna: 'Coquimbo',
      descripcion: 'Solicito revisar un cobro.',
    }),
    {},
  )
  console.log(
    'Formulario de reclamo: campos obligatorios y espacios en blanco.',
  )

  const paso = (estado, empresa = null) =>
    pasos.proximoPaso(estado, empresa, 'Empresa').accion
  assert.equal(paso('asignado'), 'analizar')
  assert.equal(paso('en_gestion'), 'solicitar')
  assert.equal(paso('esperando_empresa'), 'respuesta')
  assert.equal(paso('en_gestion', 'respuesta'), 'resultado')
  assert.equal(paso('en_gestion', 'sin_respuesta'), 'resultado')
  assert.equal(paso('cerrado'), null)
  console.log('Pasos del funcionario según el BPMN (actividades 7 a 11).')
} finally {
  await server.close()
}
