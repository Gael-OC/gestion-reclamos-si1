import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from utilidades import CONTRASENA_PRUEBA, FUNCIONARIO_1, SUPERVISOR, PruebaAPI

from app.core.config import Settings
from app.main import create_app


class AuthTest(PruebaAPI):
    @patch.dict("os.environ", clear=True)
    def test_clave_jwt_aleatoria_sin_configuracion(self) -> None:
        primera = Settings(_env_file=None).jwt_secret.get_secret_value()
        segunda = Settings(_env_file=None).jwt_secret.get_secret_value()
        self.assertGreaterEqual(len(primera), 32)
        self.assertTrue(primera != segunda, "La clave JWT no debe repetirse")

    @patch.dict("os.environ", clear=True)
    def test_demo_requiere_activacion_y_contrasena_propia(self) -> None:
        with TestClient(create_app(Settings(_env_file=None))) as cliente:
            respuesta = cliente.post(
                "/api/v1/auth/login",
                json={"correo": SUPERVISOR, "contrasena": CONTRASENA_PRUEBA},
            )
            self.assertEqual(respuesta.status_code, 401)
        with self.assertRaisesRegex(ValueError, "CONTRASENA_DEMO"):
            create_app(Settings(_env_file=None, cargar_datos_demo=True))

    def test_login_entrega_token_y_usuario(self) -> None:
        respuesta = self.client.post(
            "/api/v1/auth/login",
            json={"correo": "SUPERVISOR@reclamos.test", "contrasena": CONTRASENA_PRUEBA},
        )
        self.assertEqual(respuesta.status_code, 200)
        cuerpo = respuesta.json()
        self.assertEqual(cuerpo["token_type"], "bearer")
        self.assertEqual(cuerpo["usuario"]["rol"], "supervisor")
        self.assertNotIn("hash_contrasena", cuerpo["usuario"])

    def test_credenciales_incorrectas(self) -> None:
        for correo, contrasena in (
            (SUPERVISOR, "incorrecta"),
            ("nadie@reclamos.test", CONTRASENA_PRUEBA),
        ):
            respuesta = self.client.post(
                "/api/v1/auth/login", json={"correo": correo, "contrasena": contrasena}
            )
            self.assertEqual(respuesta.status_code, 401)
            self.assertEqual(respuesta.json()["codigo"], "no_autenticado")

    def test_endpoints_protegidos(self) -> None:
        self.assertEqual(self.client.get("/api/v1/reclamos").status_code, 401)
        malo = {"Authorization": "Bearer no-es-un-token"}
        self.assertEqual(self.client.get("/api/v1/auth/me", headers=malo).status_code, 401)

    def test_me(self) -> None:
        respuesta = self.client.get("/api/v1/auth/me", headers=self.token(FUNCIONARIO_1))
        self.assertEqual(respuesta.json()["correo"], FUNCIONARIO_1)

    def test_usuario_desactivado_pierde_acceso(self) -> None:
        correo = "funcionario-sin-casos@reclamos.test"
        creado = self.client.post(
            "/api/v1/usuarios",
            json={
                "nombre": "Funcionario sin casos",
                "correo": correo,
                "rol": "funcionario",
                "contrasena": CONTRASENA_PRUEBA,
            },
            headers=self.token(SUPERVISOR),
        )
        self.assertEqual(creado.status_code, 201, creado.text)
        encabezados_func = self.token(correo)
        funcionario_id = creado.json()["id"]
        respuesta = self.client.patch(
            f"/api/v1/usuarios/{funcionario_id}",
            json={"activo": False},
            headers=self.token(SUPERVISOR),
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(
            self.client.get("/api/v1/auth/me", headers=encabezados_func).status_code, 401
        )


class UsuariosTest(PruebaAPI):
    NUEVO = {
        "nombre": "Nueva Funcionaria",
        "correo": "nueva@reclamos.test",
        "rol": "funcionario",
        "contrasena": "contrasena-segura",
    }

    def test_supervisor_crea_usuario_que_puede_iniciar_sesion(self) -> None:
        respuesta = self.client.post(
            "/api/v1/usuarios", json=self.NUEVO, headers=self.token(SUPERVISOR)
        )
        self.assertEqual(respuesta.status_code, 201, respuesta.text)
        self.token("nueva@reclamos.test", "contrasena-segura")

    def test_correo_duplicado(self) -> None:
        datos = {**self.NUEVO, "correo": SUPERVISOR}
        respuesta = self.client.post("/api/v1/usuarios", json=datos, headers=self.token(SUPERVISOR))
        self.assertEqual(respuesta.status_code, 409)

    def test_solo_supervisor_crea_usuarios(self) -> None:
        respuesta = self.client.post(
            "/api/v1/usuarios", json=self.NUEVO, headers=self.token(FUNCIONARIO_1)
        )
        self.assertEqual(respuesta.status_code, 403)

    def test_no_existe_perfil_administrador(self) -> None:
        datos = {**self.NUEVO, "rol": "administrador"}
        respuesta = self.client.post("/api/v1/usuarios", json=datos, headers=self.token(SUPERVISOR))
        self.assertEqual(respuesta.status_code, 422)

    def test_supervisor_lista_funcionarios_asignables(self) -> None:
        respuesta = self.client.get(
            "/api/v1/usuarios?rol=funcionario&activo=true", headers=self.token(SUPERVISOR)
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual({u["rol"] for u in respuesta.json()}, {"funcionario"})
        self.assertEqual(
            self.client.get("/api/v1/usuarios", headers=self.token(FUNCIONARIO_1)).status_code,
            403,
        )

    def test_supervisor_no_se_desactiva_a_si_mismo(self) -> None:
        propio_id = self.usuario_id(SUPERVISOR)
        respuesta = self.client.patch(
            f"/api/v1/usuarios/{propio_id}", json={"activo": False}, headers=self.token(SUPERVISOR)
        )
        self.assertEqual(respuesta.status_code, 422)

    def test_funcionario_con_casos_activos_debe_reasignarlos(self) -> None:
        funcionario_id = self.usuario_id(FUNCIONARIO_1)
        encabezados = self.token(SUPERVISOR)
        for cambio in ({"activo": False}, {"rol": "supervisor"}):
            respuesta = self.client.patch(
                f"/api/v1/usuarios/{funcionario_id}", json=cambio, headers=encabezados
            )
            self.assertEqual(respuesta.status_code, 422, respuesta.text)
        self.token(FUNCIONARIO_1)


if __name__ == "__main__":
    unittest.main()
