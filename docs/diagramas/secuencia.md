# Diagramas de secuencia

Diagramas de **diseño objetivo** de los flujos principales. El estado
implementado se describe en `docs/arquitectura.md`.

## 1. Carga de actividades desde Word/Excel

```mermaid
sequenceDiagram
    actor P as Profesor
    participant UI as Interfaz
    participant API as API
    participant PAR as Parser
    participant DB as Base de datos

    P->>UI: Selecciona archivo Word/Excel
    UI->>API: Envia archivo
    API->>PAR: Extrae actividades
    PAR-->>API: Actividades y errores de formato
    API-->>UI: Vista previa y validacion
    UI-->>P: Muestra actividades detectadas
    alt Formato invalido
        P->>UI: Corrige archivo
        UI->>API: Reenvia archivo
    else Formato valido
        P->>UI: Confirma importacion
        UI->>API: Guardar actividades
        API->>DB: Inserta actividades en semanas
        DB-->>API: Confirmacion
        API-->>UI: Plan actualizado
        UI-->>P: Calendario y recordatorios
    end
```

## 2. Supervisor define parcial y asigna profesor

```mermaid
sequenceDiagram
    actor S as Supervisor
    participant UI as Interfaz
    participant API as API
    participant DB as Base de datos

    S->>UI: Crea parcial (numero y fechas)
    UI->>API: POST parcial
    API->>DB: Guarda parcial y semanas
    DB-->>API: OK
    S->>UI: Define temas del parcial
    UI->>API: POST temas
    API->>DB: Guarda temas de la materia
    S->>UI: Asigna profesor a clase
    UI->>API: PUT asignacion
    API->>DB: Actualiza profesor y supervisor
    DB-->>API: OK
    API-->>UI: Asignacion confirmada
    UI-->>S: Cronograma visible
```

## 3. Atraso y reorganizacion del cronograma

```mermaid
sequenceDiagram
    actor P as Profesor
    participant UI as Interfaz
    participant API as API
    participant IA as Servicio de IA
    participant DB as Base de datos
    participant N as n8n

    P->>UI: Registra atraso y justificacion
    UI->>API: POST replanificacion
    API->>DB: Guarda motivo y estado
    API->>IA: Solicita redistribucion de actividades
    IA-->>API: Propuesta de nuevo calendario
    API-->>UI: Muestra propuesta
    alt Aceptar propuesta
        P->>UI: Acepta
        UI->>API: Aplicar reorganizacion
    else Ajuste manual
        P->>UI: Edita actividades
        UI->>API: Guardar cambios manuales
    end
    API->>DB: Actualiza fechas y estado
    API->>N: Notifica cambio
    N-->>P: Recordatorio actualizado
    N-->>S: Alerta al supervisor
```

## 4. Alerta preventiva por feriado

```mermaid
sequenceDiagram
    participant N as n8n
    participant API as API
    actor P as Profesor
    participant IA as Servicio de IA

    N->>API: Consulta feriados proximos
    API-->>N: Feriados en 7 dias y en 3 dias
    N->>API: Solicita propuesta de reorganizacion
    API->>IA: Analiza calendario afectado
    IA-->>API: Propuesta de ajuste
    API-->>N: Propuesta lista
    N-->>P: Alerta preventiva con opcion de reorganizar
    P->>API: Aprueba reorganizacion
    API-->>P: Calendario actualizado
```

## 5. Generacion de plan con IA desde material

```mermaid
sequenceDiagram
    actor P as Profesor
    participant UI as Interfaz
    participant API as API
    participant IA as Servicio de IA
    participant DB as Base de datos

    P->>UI: Carga material y define tema
    UI->>API: POST generacion
    API->>IA: Envia tema y material
    IA-->>API: Plan propuesto
    API-->>UI: Plan para revision
    P->>UI: Ajusta o aprueba
    UI->>API: Confirma plan
    API->>DB: Guarda actividades
    API-->>UI: Calendario generado
```

## 6. Evidencia de clase

```mermaid
sequenceDiagram
    actor P as Profesor
    participant UI as Interfaz
    participant API as API
    participant ALM as Almacenamiento
    participant DB as Base de datos

    P->>UI: Sube archivo y describe insumo
    UI->>API: POST evidencia
    API->>ALM: Guarda archivo
    ALM-->>API: URL del archivo
    API->>DB: Registra evidencia (pendiente)
    DB-->>API: OK
    API-->>UI: Evidencia registrada
    UI-->>P: Estado pendiente de validacion
```

## 7. Generacion de reporte de cumplimiento

```mermaid
sequenceDiagram
    actor S as Supervisor
    participant UI as Interfaz
    participant API as API
    participant DB as Base de datos
    participant IA as Servicio de IA

    S->>UI: Selecciona filtros (profesor, paralelo, grado)
    UI->>API: GET reporte
    API->>DB: Consulta avance y atrasos
    DB-->>API: Datos agregados
    API->>IA: Aplica formato institucional
    IA-->>API: Documento estructurado
    API-->>UI: Reporte con porcentajes
    UI-->>S: Visualizacion y descarga
```
