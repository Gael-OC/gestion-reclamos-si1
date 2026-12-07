from uuid import uuid4

from utilidades import FUNCIONARIO_1, SUPERVISOR, PruebaAPI


class PortalTest(PruebaAPI):
    API = "/api/v1"
    DATOS = {
        "asunto": "Cobro duplicado",
        "empresa": "Comercio académico",
        "mercado": "Retail",
        "comuna": "Coquimbo",
        "descripcion": "Solicito que se revise un cobro repetido de prueba.",
    }

    def registrar(self, correo: str) -> dict[str, str]:
        r = self.client.post(
            self.API + "/auth/registro",
            json={
                "nombre": "Usuario ficticio",
                "correo": correo,
                "contrasena": "clave-demo-segura",
                "rol": "administrador",
            },
        )
        self.assertEqual(r.status_code, 201, r.text)
        self.assertEqual(r.json()["usuario"]["rol"], "cliente")
        return {"Authorization": f"Bearer {r.json()['access_token']}"}

    def ingresar(self, encabezados: dict[str, str], **extra) -> dict:
        r = self.client.post(
            self.API + "/reclamos/portal", headers=encabezados, json={**self.DATOS, **extra}
        )
        self.assertEqual(r.status_code, 201, r.text)
        return r.json()

    def test_registro_idempotente_y_permisos_del_portal(self) -> None:
        consumidor = self.registrar("cliente1@reclamos.test")
        otro = self.registrar("cliente2@reclamos.test")
        operacion = str(uuid4())
        caso = self.ingresar(consumidor, operacion=operacion)
        self.assertEqual(caso["id"], self.ingresar(consumidor, operacion=operacion)["id"])
        self.assertEqual(caso["origen"], "portal")
        self.assertEqual(caso["plazo"]["dias_restantes"], 20)
        self.assertEqual(
            self.client.get(self.API + "/reclamos", headers=consumidor).json()["total"], 1
        )
        self.assertEqual(self.client.get(self.API + "/reclamos", headers=otro).json()["total"], 0)
        ruta = f"{self.API}/reclamos/{caso['id']}"
        self.assertEqual(self.client.get(ruta, headers=otro).status_code, 404)
        self.assertEqual(self.client.get(ruta + "/seguimiento", headers=otro).status_code, 404)
        self.assertEqual(
            self.client.post(
                ruta + "/estado", headers=consumidor, json={"estado": "pendiente_antecedentes"}
            ).status_code,
            403,
        )

    def test_antecedentes_gestion_cierre_e_historial_publico(self) -> None:
        consumidor = self.registrar("consumidor@reclamos.test")
        supervisor = self.token(SUPERVISOR)
        funcionario = self.token(FUNCIONARIO_1)
        caso = self.ingresar(consumidor)
        ruta = f"{self.API}/reclamos/{caso['id']}"

        def post(sufijo, datos, actor, esperado=200):
            r = self.client.post(ruta + sufijo, headers=actor, json=datos)
            self.assertEqual(r.status_code, esperado, r.text)
            return r.json()

        contenido = {"contenido": "Identificador ficticio del comprobante 1234."}
        post("/antecedentes", contenido, consumidor, 409)
        post(
            "/estado",
            {"estado": "pendiente_antecedentes", "comentario": "Indica el comprobante."},
            supervisor,
        )
        devuelto = post("/antecedentes", contenido, consumidor, 201)
        self.assertEqual(devuelto["estado"], "ingresado")
        self.assertTrue(devuelto["antecedentes_recibidos"])
        post("/antecedentes", contenido, consumidor, 409)
        lista = self.client.get(
            self.API + "/reclamos?antecedentes_recibidos=true", headers=supervisor
        )
        self.assertEqual([item["id"] for item in lista.json()["items"]], [caso["id"]])
        asignado = post(
            "/asignacion",
            {
                "funcionario_id": self.usuario_id(FUNCIONARIO_1),
                "motivo": "Razón interna de asignación.",
            },
            supervisor,
        )
        self.assertFalse(asignado["antecedentes_recibidos"])
        post("/gestiones", {"accion": "analizar", "descripcion": "Nota privada."}, funcionario, 201)
        solicitud = {"accion": "solicitar_empresa", "descripcion": "Confirme la devolución."}
        post("/gestiones", {**solicitud, "responder_antes_de": "2026-10-25"}, funcionario, 422)
        post("/gestiones", {**solicitud, "responder_antes_de": "2026-10-27"}, funcionario, 201)
        respuesta = {"accion": "registrar_respuesta", "descripcion": "Devuelve el importe."}
        casos = (
            ({"respondio": False, "otra_gestion": True}, "otra_gestion_sin_respuesta_empresa"),
            ({"respondio": True, "otra_gestion": True}, "otra_gestion_empresa"),
            ({"descripcion": "La empresa no respondió a tiempo."}, "sin_respuesta_empresa"),
            ({"respondio": False}, "sin_respuesta_empresa"),
            ({}, "respuesta_empresa"),
        )
        for indice, (campos, tipo) in enumerate(casos):
            if indice:
                post(
                    "/gestiones",
                    {**solicitud, "responder_antes_de": "2026-10-27"},
                    funcionario,
                    201,
                )
            evento = post("/gestiones", {**respuesta, **campos}, funcionario, 201)
            self.assertEqual(evento["tipo"], tipo)
            self.assertEqual(evento["estado_nuevo"], "en_gestion")
        cerrado = post(
            "/estado",
            {"estado": "cerrado", "comentario": "La empresa devolverá el importe."},
            funcionario,
        )
        self.assertEqual(cerrado["plazo"]["situacion"], "cerrado_en_plazo")
        vista = self.client.get(ruta, headers=consumidor).json()
        self.assertEqual(vista["resultado"], cerrado["resultado"])
        self.assertIsNone(vista["funcionario"])
        self.assertIsNone(vista["registrado_por"])
        eventos = self.client.get(ruta + "/seguimiento", headers=consumidor).json()
        self.assertNotIn("Nota privada.", str(eventos))
        self.assertNotIn("Razón interna de asignación.", str(eventos))
        self.assertTrue(
            all(e["usuario"] is None and e["funcionario_nuevo"] is None for e in eventos)
        )
        self.assertEqual(eventos[-1]["detalle"], cerrado["resultado"])
