# Diagramas de flujo de datos

Diagramas de **diseño objetivo**. Algunas ramas aún no están implementadas; para
el estado real consulta `docs/arquitectura.md` y `docs/pantallas.md`.

## 1. Contexto (nivel 0)

```mermaid
flowchart LR
    P[Profesor] -->|planifica y reporta evidencias| S[Pladin]
    SUP[Supervisor de area] -->|define cronograma y supervisa| S
    ADM[Administrador] -->|gestiona institucion| S

    S -->|solicita generacion y reorganizacion| IA[Servicio de IA]
    IA -->|plan propuesto| S

    S -->|guarda y lee evidencias| ALM[(Almacenamiento)]
    S -->|programa recordatorios y alertas| N8N[n8n]
    N8N -->|notificaciones| P
    N8N -->|alertas de cumplimiento| SUP
```

## 2. Planificacion (nivel 1)

```mermaid
flowchart TD
    A[Actividad individual] --> C[Registro de actividad]
    B[Documento Word/Excel] --> D[Parser y extraccion]
    D --> E{Formato valido}
    E -->|No| F[Reporte de errores]
    F --> B
    E -->|Si| G[Vista previa]
    G --> H{Usuario confirma}
    H -->|No| G
    H -->|Si| C

    C --> I[(Base de datos)]
    I --> J[Calendario semanal]
    J --> K[Recordatorios]
    J --> L[Reportes de cumplimiento]
```

## 3. Generacion de plan con IA

```mermaid
flowchart TD
    A[Tema o material cargado] --> B[Preprocesamiento]
    B --> C[Servicio de IA]
    C --> D[Propuesta de actividades y secuencia]
    D --> E{Revision del docente}
    E -->|Ajustar| C
    E -->|Aprobar| F[Guardar en calendario]
    F --> G[Recordatorios]
```

## 4. Replanificacion por atraso o feriado

```mermaid
flowchart TD
    A[Evento: atraso, clase perdida o feriado] --> B{Deteccion}
    B -->|Manual: docente justifica| C[Motor de replanificacion]
    B -->|Automatica: alerta preventiva| C
    C --> D[Propuesta de nueva distribucion]
    D --> E{Decision}
    E -->|Aceptar| F[Actualizar calendario]
    E -->|Ajustar manualmente| G[Edicion manual]
    G --> F
    F --> H[Notificar a profesor y supervisor]
    F --> I[Registrar justificacion]
    I --> J[Reporte de atrasos]
```

## 5. Evidencia de clase

```mermaid
flowchart TD
    A[Docente sube archivo] --> B[Describe el insumo]
    B --> C[Validacion de formato y tamano]
    C -->|Error| D[Corregir carga]
    D --> A
    C -->|Ok| E[(Almacenamiento)]
    E --> F[Estado: pendiente]
    F --> G{Revision}
    G -->|Valida| H[Estado: valida]
    G -->|Observada| I[Estado: observada]
    H --> J[Reporte]
    I --> A
```
