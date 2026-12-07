"""Pruebas optativas en PostgreSQL, con un esquema aislado por prueba."""

import os
import subprocess
import sys
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from secrets import token_urlsafe
from unittest.mock import patch
from uuid import uuid4

from fastapi.testclient import TestClient
from pydantic import SecretStr
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.schema import CreateSchema, DropSchema
from utilidades import (
    ADMIN,
    AHORA,
    CONTRASENA_PRUEBA,
    FUNCIONARIO_1,
    FUNCIONARIO_2,
    SUPERVISOR,
    PruebaAPI,
)

from app.core.config import Settings
from app.core.errores import Conflicto
from app.core.reloj import RelojFijo
from app.main import create_app
from app.repositories.postgres import EventoRepositorySQL


@unittest.skipUnless(
    os.getenv("TEST_DATABASE_URL"), "Define TEST_DATABASE_URL para probar PostgreSQL"
)
class PruebaPostgreSQL(PruebaAPI):
    def setUp(self) -> None:
        url = make_url(os.environ["TEST_DATABASE_URL"])
        esquema = f"prueba_reclamos_{uuid4().hex}"
        motor = create_engine(url)
        self.addCleanup(motor.dispose)
        with motor.begin() as conexion:
            conexion.execute(CreateSchema(esquema))

        def eliminar_esquema() -> None:
            with motor.begin() as conexion:
                conexion.execute(DropSchema(esquema, cascade=True))

        self.addCleanup(eliminar_esquema)
        url_prueba = url.update_query_dict(
            {"options": f"-csearch_path={esquema}"}
        ).render_as_string(hide_password=False)
        subprocess.run(
            [sys.executable, "-m", "alembic", "upgrade", "head"],
            cwd=Path(__file__).resolve().parents[1],
            env={**os.environ, "DATABASE_URL": url_prueba},
            check=True,
        )
        self.config = Settings(
            _env_file=None,
            database_url=SecretStr(url_prueba),
            almacenamiento="sql",
            cargar_datos_demo=True,
            contrasena_demo=SecretStr(CONTRASENA_PRUEBA),
            jwt_secret=SecretStr(token_urlsafe(32)),
        )
        self.reloj = RelojFijo(AHORA)

    def test_reclamo_usuarios_historial_y_sesion_sobreviven_al_reinicio(self) -> None:
        texto = "La empresa confirmó la devolución y el consumidor recibió la respuesta."
        with TestClient(create_app(self.config, reloj=self.reloj)) as self.client:
            admin = self.token(ADMIN)
            supervisor = self.token(SUPERVISOR)
            correo = "persona.sql@reclamos.test"
            alta = self.client.post(
                "/api/v1/usuarios",
                headers=admin,
                json={
                    "nombre": "Persona de prueba",
                    "correo": correo,
                    "rol": "funcionario",
                    "contrasena": CONTRASENA_PRUEBA,
                },
            )
            self.assertEqual(alta.status_code, 201, alta.text)
            usuario_id = alta.json()["id"]
            duplicado = self.client.post(
                "/api/v1/usuarios",
                headers=admin,
                json={
                    "nombre": "Persona duplicada",
                    "correo": correo.upper(),
                    "rol": "funcionario",
                    "contrasena": CONTRASENA_PRUEBA,
                },
            )
            self.assertEqual(duplicado.status_code, 409, duplicado.text)
            self.assertEqual(
                self.client.patch(
                    f"/api/v1/usuarios/{usuario_id}", headers=admin, json={"activo": False}
                ).status_code,
                200,
            )

            creado = self.crear_reclamo(
                supervisor,
                empresa_nombre="Servicios 100%_directos",
                consumidor_telefono="+12345678901234567890",
            )
            ruta = f"/api/v1/reclamos/{creado['id']}"
            primero, segundo = self.usuario_id(FUNCIONARIO_1), self.usuario_id(FUNCIONARIO_2)
            for destino in (primero, segundo):
                respuesta = self.client.post(
                    f"{ruta}/asignacion", headers=supervisor, json={"funcionario_id": destino}
                )
                self.assertEqual(respuesta.status_code, 200, respuesta.text)
            encargado = self.token(FUNCIONARIO_2)
            for estado in ("en_gestion", "cerrado"):
                respuesta = self.client.post(
                    f"{ruta}/estado",
                    headers=encargado,
                    json={"estado": estado, "comentario": texto},
                )
                self.assertEqual(respuesta.status_code, 200, respuesta.text)

        with TestClient(create_app(self.config, reloj=self.reloj)) as self.client:
            respuesta = self.client.get(ruta, headers=encargado)
            self.assertEqual(respuesta.status_code, 200, respuesta.text)
            self.assertEqual(respuesta.json()["estado"], "cerrado")
            self.assertEqual(respuesta.json()["folio"], creado["folio"])
            self.assertEqual(respuesta.json()["resultado"], texto)
            eventos = self.client.get(f"{ruta}/seguimiento", headers=encargado).json()
            self.assertEqual(
                [evento["tipo"] for evento in eventos],
                ["creacion", "asignacion", "reasignacion", "cambio_estado", "cambio_estado"],
            )
            self.assertEqual(eventos[2]["funcionario_anterior"]["id"], primero)
            self.assertEqual(eventos[2]["funcionario_nuevo"]["id"], segundo)
            self.assertEqual(
                self.client.get(ruta, headers=self.token(FUNCIONARIO_1)).status_code, 404
            )
            self.assertEqual(
                self.client.post(
                    "/api/v1/auth/login", json={"correo": correo, "contrasena": CONTRASENA_PRUEBA}
                ).status_code,
                401,
            )
            listado = self.client.get("/api/v1/reclamos", headers=supervisor).json()
            self.assertEqual(listado["total"], 14)
            filtro = self.client.get(
                "/api/v1/reclamos", headers=supervisor, params={"q": "100%_", "por_pagina": 1}
            ).json()
            self.assertEqual(filtro["total"], 1)
            self.assertEqual(filtro["items"][0]["folio"], creado["folio"])

    def test_busqueda_por_folio_anterior_respeta_el_acceso_al_reclamo(self) -> None:
        with TestClient(create_app(self.config, reloj=self.reloj)) as self.client:
            supervisor = self.token(SUPERVISOR)
            caso = self.crear_reclamo(supervisor)
            motor = create_engine(self.config.url_postgresql())
            self.addCleanup(motor.dispose)
            with motor.begin() as conexion:
                conexion.execute(
                    text("UPDATE reclamo SET folio_anterior = 'SI1-0001' WHERE id_reclamo = :id"),
                    {"id": caso["id"]},
                )

            ruta = "/api/v1/reclamos"
            for folio in (caso["folio"], "si1-0001"):
                resultado = self.client.get(ruta, headers=supervisor, params={"q": folio})
                self.assertEqual(resultado.status_code, 200)
                self.assertEqual(resultado.json()["total"], 1)
                self.assertEqual(resultado.json()["items"][0]["folio"], caso["folio"])

            no_asignado = self.client.get(
                ruta, headers=self.token(FUNCIONARIO_1), params={"q": "SI1-0001"}
            )
            self.assertEqual(no_asignado.status_code, 200)
            self.assertEqual(no_asignado.json()["total"], 0)

    def test_una_gestion_fallida_revierte_la_asignacion(self) -> None:
        app = create_app(self.config, reloj=self.reloj)
        with TestClient(app) as self.client:
            supervisor = self.token(SUPERVISOR)
            destino = self.usuario_id(FUNCIONARIO_1)
            caso = self.crear_reclamo(supervisor)
            ruta = f"/api/v1/reclamos/{caso['id']}"
            with patch.object(
                EventoRepositorySQL, "agregar", side_effect=Conflicto("No se guardó el evento.")
            ):
                error = self.client.post(
                    f"{ruta}/asignacion", headers=supervisor, json={"funcionario_id": destino}
                )
            self.assertEqual(error.status_code, 409)
            reclamo = self.client.get(ruta, headers=supervisor).json()
            self.assertEqual(reclamo["estado"], "ingresado")
            self.assertIsNone(reclamo["funcionario"])

            def asignar() -> int:
                # Cada cliente realiza la solicitud en una sesión SQL independiente.
                return (
                    TestClient(app)
                    .post(
                        f"{ruta}/asignacion", headers=supervisor, json={"funcionario_id": destino}
                    )
                    .status_code
                )

            with ThreadPoolExecutor(max_workers=2) as grupo:
                primera, segunda = grupo.submit(asignar), grupo.submit(asignar)
                self.assertEqual(sorted([primera.result(), segunda.result()]), [200, 409])
            historial = self.client.get(f"{ruta}/seguimiento", headers=supervisor).json()
            self.assertEqual([evento["tipo"] for evento in historial], ["creacion", "asignacion"])
