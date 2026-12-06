# Sistema de Gestión y Seguimiento de Reclamos

Informe de implementación y resultados del Grupo 03, Sistemas de Información,
Universidad Católica del Norte. Caso académico ficticio inspirado en Coquimbo,
sin relación institucional con SERNAC.

## Problema y alcance

La dispersión de antecedentes, fechas y responsables dificulta conocer qué
reclamos necesitan atención y qué ocurrió durante su gestión. El prototipo
centraliza esos datos en un expediente con folio. El consumidor ingresa y
consulta sus casos. El supervisor revisa y asigna. El funcionario registra la
gestión y comunica el resultado. El administrador gestiona cuentas internas.
La empresa participa por canales externos.

El contexto organizacional y de mercado está desarrollado en las secciones
2–3 del Entregable 1. El diseño de roles y los diagramas de referencia están en
las secciones 3–4 del Entregable 2. Este informe agrega el estado implementado,
las evidencias de prueba y las conclusiones sobre la muestra sintética.

## Implementación

El proceso del BPMN de la figura 6 del Entregable 2 comienza con ingreso,
confirmación de plazo y revisión. Si falta información, la solicitud y el aporte
se guardan en el expediente. El aporte vuelve a revisión. Supervisión puede
asignar o anular con motivo. El funcionario registra el análisis, el contacto
externo y la respuesta o su ausencia. El cierre guarda el resultado público y su
fecha en la misma transacción. El consumidor puede leer ese resultado después de
una recarga.

React consume FastAPI por REST. El servidor valida campos, roles y propiedad
y escribe PostgreSQL a través de repositorios. Power BI importa vistas de
lectura. El modelo incluye perfil, usuario, estado, reclamo, gestión,
antecedente, empresa, comuna y clasificación. La carga académica produjo 120
reclamos, 220 gestiones, 18 usuarios, 12 antecedentes, 12 empresas, 15 comunas y
10 clasificaciones. Los catálogos de perfil y estado contienen 4 y 7 valores.
[Arquitectura](architecture.md) · [Contrato](api/README.md) · [Ejecución](defensa.md)

## Prueba del proceso

El folio ficticio `R-2026-000241` se registró en el navegador en el entorno
aislado, recibió un antecedente, se asignó al funcionario y cerró con resultado.
El portal recuperó el resultado después de recargar y omitió la nota privada. La
misma fila apareció en la vista de lectura de PostgreSQL como cerrada en plazo,
con cero días corridos de duración. La segunda ejecución del DML agregó cero
filas. El DDL también inicializó una segunda base vacía.

Las verificaciones cubren campos obligatorios, correo, RUT, fecha no anterior al
corte, acceso por perfil, pertenencia del caso y transición de estado. Los
repositorios SQL conservaron reclamos e historial tras reinicio y revirtieron
una asignación si falló el registro de su evento.

## Resultados del escenario académico

Con la muestra base al corte del **5 de diciembre de 2026**, 90 reclamos estaban
activos. Había 30 vencidos, 20 por vencer entre ese día y tres días después, y
40 con margen. Esos tres grupos suman los 90 activos. Las cuatro cuentas de
funcionario tenían 15 casos activos cada una y 30 casos seguían sin asignar. Para
gestionar ese corte, la primera revisión debe cruzar atrasos con falta de
responsable y abrir los folios que pertenezcan a ambos grupos.

En diciembre, al incorporar el folio del primer ensayo, el denominador mensual
pasó de 2 a 3 cierres. El cumplimiento pasó de 1 de 2 a 2 de 3, de **50,0 % a
66,7 %**. El tiempo medio bajó de **22,5 a 15,0 días**. Un solo cierre modifica
mucho este período por su baja cantidad de casos. La comparación entre meses
debe mostrar el denominador y tratar los períodos sin cierres como **Sin datos**.
Los resultados usan la carga sintética, separada de la fuente histórica de 2011.
[Definiciones y contraste](../analytics/README.md)

## Entrega y verificación en sala

El proyecto editable de Power BI contiene consultas PostgreSQL, seis KPI y dos
páginas de análisis. El acceso de solo lectura y las cifras se comprobaron en
PostgreSQL. La verificación del refresco y de la apariencia en Power BI Desktop
queda para el equipo de la defensa. El guion indica cómo reconciliar en vivo un
folio recién cerrado, manteniendo el mismo corte y población de referencia.
