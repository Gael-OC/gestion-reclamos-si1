from collections.abc import Iterator
from contextlib import contextmanager

from sqlalchemy.orm import Session, sessionmaker


@contextmanager
def get_db(crear_sesion: sessionmaker[Session]) -> Iterator[Session]:
    """Confirma al terminar sin errores y revierte si falla la operación."""
    with crear_sesion.begin() as sesion:
        yield sesion
