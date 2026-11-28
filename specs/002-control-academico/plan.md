# Implementation Plan: Control académico
## Summary
Persistir identidad y asignaciones en SQLite, validar acceso y catálogo en FastAPI y conectar React a la sesión. Añadir supervisión curricular y borradores, corregir formularios y errores.
## Technical Context
Python/FastAPI/SQLite; React/TypeScript/Vite; n8n existente para generación. Pruebas pytest y node:test, build TypeScript.
## Constitution Check
Backend dueño de persistencia; claves solo servidor; propuestas sin escritura hasta confirmar; sin publicación ni avisos externos. Pruebas con bases temporales.
## Project Structure
backend/institution.py: identidad y catálogo; backend/planning.py: validación curricular y permisos; frontend auth/services/components/pages: conexión e interfaz.
## Phases
1. Identidad y asignaciones persistentes.
2. Temas, horarios y aislamiento de actividades/evidencias/reportes.
3. Interfaz docente y supervisor, dictado y propuestas.
4. Regresiones, documentación y validación.
