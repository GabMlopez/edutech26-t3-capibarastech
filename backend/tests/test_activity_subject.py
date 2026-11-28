"""Persisted subjects across legacy migration and activity API operations."""
import sqlite3

from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.planning import init_db, router


def test_legacy_activity_migrates_without_losing_data(tmp_path):
    path = str(tmp_path / "legacy.db")
    with sqlite3.connect(path) as conn:
        conn.executescript("""
            CREATE TABLE parciales (id INTEGER PRIMARY KEY, nombre TEXT, fecha_inicio TEXT, fecha_fin TEXT);
            CREATE TABLE semanas (id INTEGER PRIMARY KEY, parcial_id INTEGER, numero INTEGER, fecha_inicio TEXT, fecha_fin TEXT);
            CREATE TABLE actividades (id INTEGER PRIMARY KEY, semana_id INTEGER, titulo TEXT, descripcion TEXT,
                tipo TEXT, fecha TEXT, hora_inicio TEXT, hora_fin TEXT, aula TEXT, estado TEXT);
            INSERT INTO parciales VALUES (1, 'P', '2026-03-02', '2026-03-08');
            INSERT INTO semanas VALUES (1, 1, 1, '2026-03-02', '2026-03-08');
            INSERT INTO actividades VALUES (1, 1, 'Legado', '', 'clase', '2026-03-03', NULL, NULL, '', 'planificada');
        """)
    init_db(path)
    init_db(path)  # safe on repeated startup
    with sqlite3.connect(path) as conn:
        assert conn.execute("SELECT titulo, asignatura FROM actividades WHERE id=1").fetchone() == ("Legado", "")
    app = FastAPI()
    app.state.db_path = path
    app.include_router(router)
    with TestClient(app) as client:
        assert client.get('/api/v1/actividades/1').json()['asignatura'] == ''


def test_subject_roundtrips_create_update_list_and_import(tmp_path):
    path = str(tmp_path / 'new.db')
    init_db(path)
    app = FastAPI()
    app.state.db_path = path
    app.include_router(router)
    with TestClient(app) as client:
        partial = client.post('/api/v1/parciales', json={
            'nombre': 'P', 'fecha_inicio': '2026-03-02', 'fecha_fin': '2026-03-08'}).json()
        week = client.get(f"/api/v1/parciales/{partial['id']}/semanas").json()[0]
        base = {'semana_id': week['id'], 'titulo': 'Clase', 'tipo': 'clase', 'fecha': '2026-03-03'}
        created = client.post('/api/v1/actividades', json={**base, 'asignatura': 'Física'})
        assert created.status_code == 201, created.text
        ident = created.json()['id']
        assert created.json()['asignatura'] == 'Física'
        assert client.get(f'/api/v1/actividades/{ident}').json()['asignatura'] == 'Física'
        assert client.get('/api/v1/actividades').json()['items'][0]['asignatura'] == 'Física'
        assert client.put(f'/api/v1/actividades/{ident}', json={'titulo': 'Renombrada'}).json()['asignatura'] == 'Física'
        assert client.put(f'/api/v1/actividades/{ident}', json={'asignatura': 'Matemáticas'}).json()['asignatura'] == 'Matemáticas'
        imported = client.post('/api/v1/actividades/importar', json={
            'confirmar': True, 'actividades': [{**base, 'asignatura': 'Química'}, base]})
        assert imported.status_code == 201, imported.text
        assert [client.get(f'/api/v1/actividades/{i}').json()['asignatura'] for i in imported.json()['ids']] == ['Química', '']
        assert client.put(f'/api/v1/actividades/{ident}', json={'asignatura': ''}).json()['asignatura'] == ''
