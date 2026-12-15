# Finanzas Personales PWA

Aplicación web progresiva (PWA) full-stack para el control de cuentas (efectivo, banco y ahorro), registro de ingresos/gastos y traspasos atómicos entre carteras. Diseñada con arquitectura desacoplada, seguridad stateless y soporte para instalación nativa en dispositivos móviles.

## Características Principales

* **Gestión Multi-Cuenta:** Creación y seguimiento en tiempo real de carteras de efectivo (`CASH`), cuentas bancarias (`BANK`) y fondos de ahorro (`SAVINGS`).
* **Movimientos y Traspasos Atómicos:** Registro de ingresos (`INCOME`), gastos (`EXPENSE`) y transferencias entre cuentas propias (`TRANSFER`) con actualización transaccional de saldos.
* **Seguridad Stateless:** Autenticación mediante filtro personalizado con token Bearer en Spring Security, sin sesiones en servidor ni popups nativos del navegador.
* **Progressive Web App (PWA):** Instalable en pantalla de inicio (iOS/Android/Desktop) mediante Service Workers y manifiesto web configurado con Vite.

## Stack Tecnológico

* **Backend:** Java 21, Spring Boot 3, Spring Security, Spring Data JPA / Hibernate.
* **Base de Datos:** PostgreSQL 16.
* **Frontend:** React, TypeScript, Vite, `vite-plugin-pwa`, Lucide Icons.
* **Infraestructura:** Docker & Docker Compose.

## Estructura del Proyecto

```text
finanzas-app/
├── backend/                  # API REST en Java 21 + Spring Boot
│   ├── src/main/java/com/thedan/finanzas/backend/
│   │   ├── config/           # Seguridad Bearer y configuración CORS
│   │   ├── controller/       # Endpoints REST (/api/accounts, /api/transactions)
│   │   ├── dto/              # Objetos de transferencia de datos
│   │   ├── model/            # Entidades JPA y enums
│   │   ├── repository/       # Repositorios Spring Data JPA
│   │   └── service/          # Lógica de negocio transaccional
│   ├── Dockerfile            # Build multi-etapa para despliegue en la nube
│   └── pom.xml
├── frontend/                 # Cliente PWA en React + TypeScript
│   ├── src/
│   │   ├── api/              # Cliente HTTP tipado y gestión de credenciales
│   │   ├── App.tsx           # Interfaz principal y pantalla de acceso
│   │   └── App.css           # Estilos responsive (modo oscuro)
│   └── vite.config.ts        # Configuración Vite, proxy dev y plugin PWA
├── docker-compose.yml        # Contenedor PostgreSQL para entorno local
├── .gitignore
└── README.md
```

## Variables de Entorno

La aplicación externaliza todas las credenciales y URLs mediante variables de entorno para garantizar la seguridad entre entornos de desarrollo y producción:

| Variable | Descripción | Valor por defecto (local) |
| :--- | :--- | :--- |
| `PORT` | Puerto del servidor Spring Boot | `8081` |
| `DB_URL` | URL JDBC de conexión a PostgreSQL | `jdbc:postgresql://localhost:5433/finanzas_db` |
| `DB_USER` | Usuario de la base de datos | `admin_finanzas` |
| `DB_PASSWORD` | Contraseña de la base de datos | `050205` |
| `APP_USER` | Usuario autorizado para acceder a la API | `thedan` |
| `APP_PASSWORD` | Contraseña de acceso a la API | `cambia_esta_clave_segura` |
| `CORS_ALLOWED_ORIGINS` | Orígenes permitidos por CORS (separados por comas) | `http://localhost:5173` |
| `VITE_API_URL` | URL base del backend en producción (Frontend) | *(vacío; usa proxy local en dev)* |

## Ejecución en Local

1. **Levantar la base de datos PostgreSQL:**
   ```bash
   docker-compose up -d
   ```

2. **Arrancar el Backend (Spring Boot):**
   ```bash
   cd backend
   ./mvnw spring-boot:run
   ```

3. **Arrancar el Frontend (Vite + React):**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

4. Abrir `http://localhost:5173` en el navegador e iniciar sesión con las credenciales configuradas.

## Despliegue en Producción

* **Base de Datos:** Instancia gestionada de PostgreSQL (Neon / Supabase).
* **Backend:** Contenedor Docker desplegado mediante `backend/Dockerfile` (Render / Koyeb) con las variables de entorno de producción inyectadas.
* **Frontend:** Build estático desplegado en Vercel / Netlify apuntando a `VITE_API_URL`.