# Frontend Turnero Médico

Frontend React + Vite para probar la API del turnero.

## Requisitos
- Node.js 18+
- Backend corriendo en `http://localhost:3000`

## Instalación

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

## Configuración

- `VITE_API_URL`: URL del backend. En desarrollo podés dejar `http://localhost:3000` o usar el proxy de Vite con rutas relativas.
- El backend debe permitir el origen del frontend con `CORS_ORIGIN=http://localhost:5173`.
- La autenticación usa cookie HTTPOnly; las peticiones incluyen `credentials: "include"`.

## Funcionalidades incluidas

- Registro de paciente
- Login / logout
- Consulta de disponibilidad por médico y fecha
- Reserva de turno (rol paciente)
- Listado y cancelación de turnos según rol autenticado
