import { env } from '../config/env.js';

const respuestaError = (descripcion) => ({
  description: descripcion,
  content: {
    'application/json': {
      schema: { $ref: '#/components/schemas/Error' },
    },
  },
});

const respuesta = (descripcion, esquema, ejemplo) => ({
  description: descripcion,
  content: {
    'application/json': {
      schema: { $ref: `#/components/schemas/${esquema}` },
      ...(ejemplo ? { example: ejemplo } : {}),
    },
  },
});

const respuestas = Object.freeze({
  validacion: respuestaError('Datos de entrada inválidos.'),
  autenticacion: respuestaError('Credencial de sesión ausente, inválida o vencida.'),
  autorizacion: respuestaError('El rol autenticado no puede ejecutar esta operación.'),
  noEncontrado: respuestaError('Recurso no encontrado.'),
  conflicto: respuestaError('Conflicto con el estado actual del recurso.'),
  limite: respuestaError('Límite de solicitudes excedido.'),
  interno: respuestaError('Error interno del servidor.'),
});

const conRespuestasGlobales = (respuestasOperacion) => ({
  ...respuestasOperacion,
  429: respuestas.limite,
  500: respuestas.interno,
});

const parametroEntero = (nombre, descripcion) => ({
  in: 'path',
  name: nombre,
  required: true,
  description: descripcion,
  schema: { type: 'integer', minimum: 1 },
});

const parametrosPaginacion = [
  {
    in: 'query',
    name: 'page',
    required: false,
    description: 'Número de página, empezando en 1.',
    schema: { type: 'integer', minimum: 1, default: 1 },
  },
  {
    in: 'query',
    name: 'limit',
    required: false,
    description: 'Cantidad máxima de resultados por página.',
    schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
  },
];

const cuerpo = (esquema, ejemplo) => ({
  required: true,
  content: {
    'application/json': {
      schema: { $ref: `#/components/schemas/${esquema}` },
      example: ejemplo,
    },
  },
});

const protegida = [{ cookieAuth: [] }];

export const especificacionOpenApi = {
  openapi: '3.0.3',
  info: {
    title: 'Turnero Médico API',
    version: '1.0.0',
    description: 'API REST del turnero médico. La sesión se transporta en una cookie HTTPOnly; la identidad, el rol y la propiedad se resuelven siempre en el backend.',
  },
  servers: [{ url: '/' }],
  tags: [
    { name: 'Autenticación', description: 'Registro, inicio y cierre de sesión.' },
    { name: 'Usuarios', description: 'Administración de cuentas según rol.' },
    { name: 'Médicos', description: 'Perfiles profesionales de los médicos.' },
    { name: 'Lugares', description: 'Lugares de atención de los médicos.' },
    { name: 'Disponibilidad', description: 'Bloques horarios semanales y slots calculados.' },
    { name: 'Turnos', description: 'Reserva, consulta y cancelación de turnos.' },
    { name: 'Documentación', description: 'Interfaz interactiva del contrato REST.' },
  ],
  paths: {
    '/api/auth/register': {
      post: {
        tags: ['Autenticación'],
        summary: 'Registrar paciente',
        description: 'Operación pública. Crea un usuario con rol `paciente`; cualquier rol enviado por el cliente se ignora y la contraseña se almacena con hash.',
        requestBody: cuerpo('RegistroPaciente', {
          nombre: 'Paciente Ejemplo',
          email: 'paciente@example.com',
          password: 'Clave123',
        }),
        responses: conRespuestasGlobales({
          201: respuesta('Paciente creado', 'RespuestaUsuario', {
            success: true,
            data: { id: 23, nombre: 'Paciente Ejemplo', email: 'paciente@example.com', rol: 'paciente' },
          }),
          400: respuestas.validacion,
          409: respuestas.conflicto,
        }),
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Autenticación'],
        summary: 'Iniciar sesión',
        description: `Operación pública. Verifica credenciales y emite una cookie de sesión HTTPOnly llamada \`${env.cookie.name}\` con SameSite, Path, Max-Age y Secure según entorno. La credencial no se devuelve en el cuerpo.`,
        requestBody: cuerpo('Credenciales', {
          email: 'paciente@example.com',
          password: 'Clave123',
        }),
        responses: conRespuestasGlobales({
          200: {
            description: 'Sesión iniciada y cookie emitida',
            headers: {
              'Set-Cookie': {
                description: 'Cookie de sesión HTTPOnly con los atributos configurados.',
                schema: { type: 'string' },
              },
            },
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/RespuestaSesion' },
                example: {
                  success: true,
                  data: { id: 23, nombre: 'Paciente Ejemplo', email: 'paciente@example.com', rol: 'paciente' },
                },
              },
            },
          },
          400: respuestas.validacion,
          401: respuestas.autenticacion,
        }),
      },
    },
    '/api/auth/logout': {
      post: {
        tags: ['Autenticación'],
        summary: 'Cerrar sesión',
        description: `Operación pública. Elimina la cookie \`${env.cookie.name}\` usando los mismos atributos con que se creó. No revoca criptográficamente una credencial emitida antes de su vencimiento.`,
        responses: conRespuestasGlobales({
          200: respuesta('Cookie eliminada', 'RespuestaMensaje', {
            success: true,
            message: 'Sesión cerrada.',
          }),
        }),
      },
    },
    '/api/usuarios/medicos': {
      post: {
        tags: ['Usuarios'],
        summary: 'Crear médico',
        description: 'Solo administradores. Crea el usuario con rol `medico` y su perfil profesional en una sola transacción.',
        security: protegida,
        requestBody: cuerpo('AltaMedico', {
          nombre: 'Dra. Ana Pérez',
          email: 'ana@example.com',
          password: 'Clave123',
          especialidad: 'Clínica General',
          matricula: 'MAT-1234',
        }),
        responses: conRespuestasGlobales({
          201: respuesta('Médico creado', 'RespuestaMedico', {
            success: true,
            data: { id: 12, nombre: 'Dra. Ana Pérez', email: 'ana@example.com', rol: 'medico', medicoId: 4 },
          }),
          400: respuestas.validacion,
          401: respuestas.autenticacion,
          403: respuestas.autorizacion,
          409: respuestas.conflicto,
        }),
      },
    },
    '/api/usuarios': {
      get: {
        tags: ['Usuarios'],
        summary: 'Listar usuarios',
        description: 'Solo administradores. Devuelve cuentas activas e inactivas, con su perfil médico cuando corresponde. Orden estable por `id`.',
        security: protegida,
        parameters: [
          {
            in: 'query',
            name: 'rol',
            required: false,
            description: 'Filtrar por rol.',
            schema: { type: 'string', enum: ['paciente', 'medico', 'admin'] },
          },
          {
            in: 'query',
            name: 'activo',
            required: false,
            description: 'Filtrar por estado lógico.',
            schema: { type: 'boolean' },
          },
          ...parametrosPaginacion,
        ],
        responses: conRespuestasGlobales({
          200: respuesta('Listado paginado de usuarios', 'RespuestaListaUsuarios', {
            success: true,
            data: {
              items: [{
                id: 11,
                nombre: 'Ana María Pérez',
                email: 'ana.perez@turnero.test',
                rol: 'medico',
                activo: true,
                medicoId: 1,
              }],
              pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
            },
          }),
          400: respuestas.validacion,
          401: respuestas.autenticacion,
          403: respuestas.autorizacion,
        }),
      },
      post: {
        tags: ['Usuarios'],
        summary: 'Crear usuario',
        description: 'Solo administradores. Permite crear cuentas con rol `paciente`, `medico` o `admin`. Si el rol es `medico`, exige `especialidad` y `matricula` y crea el perfil profesional en la misma transacción.',
        security: protegida,
        requestBody: cuerpo('CrearUsuario', {
          nombre: 'Paciente Nuevo',
          email: 'paciente.nuevo@turnero.test',
          password: 'Paciente123',
          rol: 'paciente',
        }),
        responses: conRespuestasGlobales({
          201: respuesta('Usuario creado', 'RespuestaUsuarioAdmin', {
            success: true,
            data: {
              id: 21,
              nombre: 'Paciente Nuevo',
              email: 'paciente.nuevo@turnero.test',
              rol: 'paciente',
              activo: true,
              medicoId: null,
            },
          }),
          400: respuestas.validacion,
          401: respuestas.autenticacion,
          403: respuestas.autorizacion,
          409: respuestas.conflicto,
        }),
      },
    },
    '/api/usuarios/{id}': {
      parameters: [parametroEntero('id', 'Identificador del usuario.')],
      get: {
        tags: ['Usuarios'],
        summary: 'Detalle de usuario',
        description: 'Solo administradores. Incluye el perfil médico si la cuenta tiene rol `medico`.',
        security: protegida,
        responses: conRespuestasGlobales({
          200: respuesta('Usuario encontrado', 'RespuestaUsuarioAdmin', {
            success: true,
            data: {
              id: 11,
              nombre: 'Ana María Pérez',
              email: 'ana.perez@turnero.test',
              rol: 'medico',
              activo: true,
              medicoId: 1,
            },
          }),
          401: respuestas.autenticacion,
          403: respuestas.autorizacion,
          404: respuestas.noEncontrado,
        }),
      },
      patch: {
        tags: ['Usuarios'],
        summary: 'Editar usuario',
        description: 'Solo administradores. Permite actualizar nombre, email, contraseña o estado `activo`. Si se desactiva una cuenta médica, también se desactivan su perfil y sus recursos operativos.',
        security: protegida,
        requestBody: cuerpo('EditarUsuario', {
          nombre: 'Ana María Pérez Actualizada',
          activo: true,
        }),
        responses: conRespuestasGlobales({
          200: respuesta('Usuario actualizado', 'RespuestaUsuarioAdmin', {
            success: true,
            data: {
              id: 11,
              nombre: 'Ana María Pérez Actualizada',
              email: 'ana.perez@turnero.test',
              rol: 'medico',
              activo: true,
              medicoId: 1,
            },
          }),
          400: respuestas.validacion,
          401: respuestas.autenticacion,
          403: respuestas.autorizacion,
          404: respuestas.noEncontrado,
          409: respuestas.conflicto,
        }),
      },
      delete: {
        tags: ['Usuarios'],
        summary: 'Dar de baja usuario',
        description: 'Solo administradores. Aplica baja lógica (`activo = false`) sin eliminar la fila ni el historial. Si es médico, también desactiva su perfil, lugares y bloques.',
        security: protegida,
        responses: conRespuestasGlobales({
          200: respuesta('Usuario dado de baja', 'RespuestaUsuarioAdmin', {
            success: true,
            data: {
              id: 21,
              nombre: 'Paciente Nuevo',
              email: 'paciente.nuevo@turnero.test',
              rol: 'paciente',
              activo: false,
              medicoId: null,
            },
          }),
          401: respuestas.autenticacion,
          403: respuestas.autorizacion,
          404: respuestas.noEncontrado,
        }),
      },
    },
    '/api/medicos': {
      post: {
        tags: ['Médicos'],
        summary: 'Crear médico',
        description: 'Solo administradores. Alias de `POST /api/usuarios/medicos`: crea el usuario con rol `medico` y su perfil profesional en una sola transacción.',
        security: protegida,
        requestBody: cuerpo('AltaMedico', {
          nombre: 'Dra. Ana Pérez',
          email: 'ana.perez@turnero.test',
          password: 'Medico123',
          especialidad: 'Clínica Médica',
          matricula: 'MP-1001',
        }),
        responses: conRespuestasGlobales({
          201: respuesta('Médico creado', 'RespuestaMedico', {
            success: true,
            data: { id: 11, nombre: 'Dra. Ana Pérez', email: 'ana.perez@turnero.test', rol: 'medico', medicoId: 1 },
          }),
          400: respuestas.validacion,
          401: respuestas.autenticacion,
          403: respuestas.autorizacion,
          409: respuestas.conflicto,
        }),
      },
      get: {
        tags: ['Médicos'],
        summary: 'Listar médicos',
        description: 'Paciente, médico o administrador autenticados. Por defecto devuelve perfiles activos; un administrador puede consultar inactivos con `activo=false`. Orden estable por `id`.',
        security: protegida,
        parameters: [
          {
            in: 'query',
            name: 'especialidad',
            required: false,
            description: 'Búsqueda parcial por especialidad.',
            schema: { type: 'string', maxLength: 150 },
          },
          {
            in: 'query',
            name: 'activo',
            required: false,
            description: 'Filtrar por estado lógico. Por defecto se muestran solo activos.',
            schema: { type: 'boolean', default: true },
          },
          ...parametrosPaginacion,
        ],
        responses: conRespuestasGlobales({
          200: respuesta('Listado paginado de médicos', 'RespuestaListaMedicos', {
            success: true,
            data: {
              items: [{
                id: 1,
                usuarioId: 11,
                especialidad: 'Clínica Médica',
                matricula: 'MP-1001',
                activo: true,
                usuario: {
                  id: 11,
                  nombre: 'Ana María Pérez',
                  email: 'ana.perez@turnero.test',
                  rol: 'medico',
                  activo: true,
                },
              }],
              pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
            },
          }),
          400: respuestas.validacion,
          401: respuestas.autenticacion,
          403: respuestas.autorizacion,
        }),
      },
    },
    '/api/medicos/{id}': {
      parameters: [parametroEntero('id', 'Identificador del perfil médico.')],
      get: {
        tags: ['Médicos'],
        summary: 'Detalle de médico',
        description: 'Paciente, médico o administrador autenticados. Un perfil inactivo solo es visible para un administrador.',
        security: protegida,
        responses: conRespuestasGlobales({
          200: respuesta('Médico encontrado', 'RespuestaMedicoPerfil', {
            success: true,
            data: {
              id: 1,
              usuarioId: 11,
              especialidad: 'Clínica Médica',
              matricula: 'MP-1001',
              activo: true,
              usuario: {
                id: 11,
                nombre: 'Ana María Pérez',
                email: 'ana.perez@turnero.test',
                rol: 'medico',
                activo: true,
              },
            },
          }),
          401: respuestas.autenticacion,
          403: respuestas.autorizacion,
          404: respuestas.noEncontrado,
        }),
      },
      patch: {
        tags: ['Médicos'],
        summary: 'Editar médico',
        description: 'Médico propietario o administrador. El médico solo puede editar `especialidad` y `matricula`; el administrador también puede cambiar `activo`.',
        security: protegida,
        requestBody: cuerpo('EditarMedico', {
          especialidad: 'Medicina General',
          matricula: 'MP-1001',
        }),
        responses: conRespuestasGlobales({
          200: respuesta('Médico actualizado', 'RespuestaMedicoPerfil', {
            success: true,
            data: {
              id: 1,
              usuarioId: 11,
              especialidad: 'Medicina General',
              matricula: 'MP-1001',
              activo: true,
            },
          }),
          400: respuestas.validacion,
          401: respuestas.autenticacion,
          403: respuestas.autorizacion,
          404: respuestas.noEncontrado,
          409: respuestas.conflicto,
        }),
      },
      delete: {
        tags: ['Médicos'],
        summary: 'Dar de baja médico',
        description: 'Solo administradores. Aplica baja lógica al perfil, a su cuenta de usuario, a sus lugares y a sus bloques. El historial de turnos se conserva.',
        security: protegida,
        responses: conRespuestasGlobales({
          200: respuesta('Médico dado de baja', 'RespuestaMedicoPerfil', {
            success: true,
            data: {
              id: 1,
              usuarioId: 11,
              especialidad: 'Clínica Médica',
              matricula: 'MP-1001',
              activo: false,
            },
          }),
          401: respuestas.autenticacion,
          403: respuestas.autorizacion,
          404: respuestas.noEncontrado,
        }),
      },
    },
    '/api/lugares': {
      post: {
        tags: ['Lugares'],
        summary: 'Crear lugar de atención',
        description: 'Médico o administrador. El médico usa su propio perfil; el administrador puede indicar `medicoId`. Un `medicoId` enviado por un médico se ignora.',
        security: protegida,
        requestBody: cuerpo('CrearLugar', {
          nombre: 'Consultorio Centro',
          direccion: 'Calle 1',
        }),
        responses: conRespuestasGlobales({
          201: respuesta('Lugar creado', 'RespuestaLugar', {
            success: true,
            data: { id: 8, medicoId: 4, nombre: 'Consultorio Centro', direccion: 'Calle 1' },
          }),
          400: respuestas.validacion,
          401: respuestas.autenticacion,
          403: respuestas.autorizacion,
          404: respuestas.noEncontrado,
        }),
      },
      get: {
        tags: ['Lugares'],
        summary: 'Listar lugares',
        description: 'Médico o administrador. El médico ve solo sus lugares activos; el administrador puede filtrar por médico y estado. Orden estable por `id`.',
        security: protegida,
        parameters: [
          {
            in: 'query',
            name: 'medicoId',
            required: false,
            description: 'Filtrar por médico. Un médico solo puede usar su propio identificador.',
            schema: { type: 'integer', minimum: 1 },
          },
          {
            in: 'query',
            name: 'activo',
            required: false,
            description: 'Filtrar por estado lógico. Por defecto se muestran solo activos.',
            schema: { type: 'boolean', default: true },
          },
          ...parametrosPaginacion,
        ],
        responses: conRespuestasGlobales({
          200: respuesta('Listado paginado', 'RespuestaListaLugares', {
            success: true,
            data: {
              items: [{ id: 8, medicoId: 4, nombre: 'Consultorio Centro', direccion: 'Calle 1', activo: true }],
              pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
            },
          }),
          400: respuestas.validacion,
          401: respuestas.autenticacion,
          403: respuestas.autorizacion,
        }),
      },
    },
    '/api/lugares/{id}': {
      parameters: [parametroEntero('id', 'Identificador del lugar de atención.')],
      get: {
        tags: ['Lugares'],
        summary: 'Detalle de lugar',
        description: 'Solo el médico propietario o un administrador pueden consultarlo.',
        security: protegida,
        responses: conRespuestasGlobales({
          200: respuesta('Lugar encontrado', 'RespuestaLugar', {
            success: true,
            data: { id: 8, medicoId: 4, nombre: 'Consultorio Centro', direccion: 'Calle 1', activo: true },
          }),
          401: respuestas.autenticacion,
          403: respuestas.autorizacion,
          404: respuestas.noEncontrado,
        }),
      },
      patch: {
        tags: ['Lugares'],
        summary: 'Editar lugar',
        description: 'Médico propietario o administrador. Modifica nombre y dirección sin alterar los datos históricos de turnos reservados.',
        security: protegida,
        requestBody: cuerpo('EditarLugar', {
          nombre: 'Consultorio Centro Actualizado',
          direccion: 'Calle 2',
        }),
        responses: conRespuestasGlobales({
          200: respuesta('Lugar actualizado', 'RespuestaLugar', {
            success: true,
            data: { id: 8, medicoId: 4, nombre: 'Consultorio Centro Actualizado', direccion: 'Calle 2', activo: true },
          }),
          400: respuestas.validacion,
          401: respuestas.autenticacion,
          403: respuestas.autorizacion,
          404: respuestas.noEncontrado,
        }),
      },
      delete: {
        tags: ['Lugares'],
        summary: 'Dar de baja lugar',
        description: 'Médico propietario o administrador. Aplica baja lógica (`activo = false`) y desactiva los bloques del lugar. No elimina el registro ni altera los turnos históricos.',
        security: protegida,
        responses: conRespuestasGlobales({
          200: respuesta('Lugar dado de baja', 'RespuestaLugar', {
            success: true,
            data: { id: 8, medicoId: 4, nombre: 'Consultorio Centro', direccion: 'Calle 1', activo: false },
          }),
          401: respuestas.autenticacion,
          403: respuestas.autorizacion,
          404: respuestas.noEncontrado,
        }),
      },
    },
    '/api/disponibilidad/bloques': {
      post: {
        tags: ['Disponibilidad'],
        summary: 'Crear bloque horario',
        description: 'Médico o administrador. Crea una regla semanal recurrente: `horaFin` debe ser posterior a `horaInicio`, `duracionMinutos` debe dividir exactamente el bloque y no se permiten solapamientos del mismo médico y día, incluso en otro lugar.',
        security: protegida,
        requestBody: cuerpo('CrearBloque', {
          lugarId: 8,
          diaSemana: 1,
          horaInicio: '09:00',
          horaFin: '10:00',
          duracionMinutos: 30,
        }),
        responses: conRespuestasGlobales({
          201: respuesta('Bloque creado', 'RespuestaBloque', {
            success: true,
            data: {
              id: 15,
              medicoId: 4,
              lugarId: 8,
              diaSemana: 1,
              horaInicio: '09:00',
              horaFin: '10:00',
              duracionMinutos: 30,
              activo: true,
            },
          }),
          400: respuestas.validacion,
          401: respuestas.autenticacion,
          403: respuestas.autorizacion,
          404: respuestas.noEncontrado,
          409: respuestas.conflicto,
        }),
      },
      get: {
        tags: ['Disponibilidad'],
        summary: 'Listar bloques horarios',
        description: 'Médico o administrador. El médico ve solo sus bloques; el administrador puede filtrar por médico, lugar, día y estado. Por defecto se muestran solo bloques activos.',
        security: protegida,
        parameters: [
          {
            in: 'query',
            name: 'medicoId',
            required: false,
            description: 'Filtrar por médico. Un médico solo puede usar su propio identificador.',
            schema: { type: 'integer', minimum: 1 },
          },
          {
            in: 'query',
            name: 'lugarId',
            required: false,
            description: 'Filtrar por lugar de atención.',
            schema: { type: 'integer', minimum: 1 },
          },
          {
            in: 'query',
            name: 'diaSemana',
            required: false,
            description: 'Filtrar por día semanal (0 = domingo, 6 = sábado).',
            schema: { type: 'integer', minimum: 0, maximum: 6 },
          },
          {
            in: 'query',
            name: 'activo',
            required: false,
            description: 'Filtrar por estado lógico. Por defecto se muestran solo activos.',
            schema: { type: 'boolean', default: true },
          },
          ...parametrosPaginacion,
        ],
        responses: conRespuestasGlobales({
          200: respuesta('Listado paginado de bloques', 'RespuestaListaBloques', {
            success: true,
            data: {
              items: [{
                id: 15,
                medicoId: 4,
                lugarId: 8,
                diaSemana: 1,
                horaInicio: '09:00',
                horaFin: '10:00',
                duracionMinutos: 30,
                activo: true,
              }],
              pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
            },
          }),
          400: respuestas.validacion,
          401: respuestas.autenticacion,
          403: respuestas.autorizacion,
        }),
      },
    },
    '/api/disponibilidad/medicos/{medicoId}': {
      parameters: [
        parametroEntero('medicoId', 'Identificador del perfil médico.'),
        {
          in: 'query',
          name: 'fecha',
          required: false,
          description: 'Fecha concreta en formato `YYYY-MM-DD`. Si se envía, filtra por `diaSemana` y calcula slots libres u ocupados.',
          schema: { type: 'string', format: 'date' },
        },
      ],
      get: {
        tags: ['Disponibilidad'],
        summary: 'Consultar disponibilidad de un médico',
        description: 'Paciente, médico o administrador autenticados. Devuelve lugares y bloques activos; con `fecha`, agrega slots calculados y marca `disponible` en `true` o `false`. La zona horaria de referencia es `America/Argentina/Buenos_Aires`.',
        security: protegida,
        responses: conRespuestasGlobales({
          200: respuesta('Disponibilidad del médico', 'RespuestaDisponibilidad', {
            success: true,
            data: {
              medicoId: 4,
              fecha: '2030-06-03',
              lugares: [{ id: 8, medicoId: 4, nombre: 'Consultorio Centro', direccion: 'Calle 1' }],
              bloques: [{
                id: 15,
                medicoId: 4,
                lugarId: 8,
                diaSemana: 1,
                horaInicio: '09:00',
                horaFin: '10:00',
                duracionMinutos: 30,
                activo: true,
                slots: [
                  { horaInicio: '09:00', horaFin: '09:30', disponible: false },
                  { horaInicio: '09:30', horaFin: '10:00', disponible: true },
                ],
              }],
            },
          }),
          400: respuestas.validacion,
          401: respuestas.autenticacion,
          403: respuestas.autorizacion,
          404: respuestas.noEncontrado,
        }),
      },
    },
    '/api/disponibilidad/bloques/{bloqueId}': {
      parameters: [parametroEntero('bloqueId', 'Identificador del bloque de disponibilidad.')],
      get: {
        tags: ['Disponibilidad'],
        summary: 'Detalle de bloque',
        description: 'Médico propietario o administrador. Un bloque inactivo solo es visible para un administrador.',
        security: protegida,
        responses: conRespuestasGlobales({
          200: respuesta('Bloque encontrado', 'RespuestaBloque', {
            success: true,
            data: {
              id: 15,
              medicoId: 4,
              lugarId: 8,
              diaSemana: 1,
              horaInicio: '09:00',
              horaFin: '10:00',
              duracionMinutos: 30,
              activo: true,
            },
          }),
          401: respuestas.autenticacion,
          403: respuestas.autorizacion,
          404: respuestas.noEncontrado,
        }),
      },
      patch: {
        tags: ['Disponibilidad'],
        summary: 'Editar bloque',
        description: 'Solo el médico propietario o un administrador. Se rechaza con `409` si el bloque tiene turnos en estado `reservado`.',
        security: protegida,
        requestBody: cuerpo('EditarBloque', {
          lugarId: 8,
          diaSemana: 1,
          horaInicio: '09:30',
          horaFin: '11:00',
          duracionMinutos: 30,
        }),
        responses: conRespuestasGlobales({
          200: respuesta('Bloque actualizado', 'RespuestaBloque', {
            success: true,
            data: {
              id: 15,
              medicoId: 4,
              lugarId: 8,
              diaSemana: 1,
              horaInicio: '09:30',
              horaFin: '11:00',
              duracionMinutos: 30,
              activo: true,
            },
          }),
          400: respuestas.validacion,
          401: respuestas.autenticacion,
          403: respuestas.autorizacion,
          404: respuestas.noEncontrado,
          409: respuestas.conflicto,
        }),
      },
      delete: {
        tags: ['Disponibilidad'],
        summary: 'Desactivar bloque',
        description: 'Médico propietario o administrador. Hace desactivación lógica con `activo = false` para conservar el historial. Se rechaza con `409` si existen turnos reservados vinculados.',
        security: protegida,
        responses: conRespuestasGlobales({
          200: respuesta('Bloque desactivado', 'RespuestaBloque', {
            success: true,
            data: {
              id: 15,
              medicoId: 4,
              lugarId: 8,
              diaSemana: 1,
              horaInicio: '09:30',
              horaFin: '11:00',
              duracionMinutos: 30,
              activo: false,
            },
          }),
          401: respuestas.autenticacion,
          403: respuestas.autorizacion,
          404: respuestas.noEncontrado,
          409: respuestas.conflicto,
        }),
      },
    },
    '/api/turnos': {
      post: {
        tags: ['Turnos'],
        summary: 'Reservar turno',
        description: 'Solo pacientes. Valida dentro de una transacción que el bloque esté activo, que la fecha corresponda a su día, que la hora sea un slot generado por su duración y que el lugar pertenezca al médico y al bloque. `pacienteId` enviado por el cliente se ignora. La reserva bloquea la fila del médico para serializar solicitudes simultáneas; una colisión del mismo horario responde `409`.',
        security: protegida,
        requestBody: cuerpo('CrearTurno', {
          medicoId: 4,
          bloqueId: 15,
          lugarId: 8,
          fecha: '2030-06-03',
          horaInicio: '09:30',
        }),
        responses: conRespuestasGlobales({
          201: respuesta('Turno reservado', 'RespuestaTurno', {
            success: true,
            data: {
              id: 101,
              medicoId: 4,
              pacienteId: 23,
              bloqueId: 15,
              lugarId: 8,
              fecha: '2030-06-03',
              horaInicio: '09:30',
              horaFin: '10:00',
              estado: 'reservado',
              canceladoPorRol: null,
              canceladoEn: null,
              deletedAt: null,
            },
          }),
          400: respuestas.validacion,
          401: respuestas.autenticacion,
          403: respuestas.autorizacion,
          404: respuestas.noEncontrado,
          409: respuestas.conflicto,
        }),
      },
      get: {
        tags: ['Turnos'],
        summary: 'Listar turnos',
        description: 'Paciente, médico o administrador autenticados. El paciente ve solo sus turnos, el médico solo los asignados a su perfil y el administrador ve todos. Los filtros nunca amplían el alcance del rol; intentar hacerlo responde `403`. Orden estable por `fecha`, `horaInicio` e `id`.',
        security: protegida,
        parameters: [
          {
            in: 'query',
            name: 'fecha',
            required: false,
            description: 'Filtrar por fecha concreta en formato `YYYY-MM-DD`.',
            schema: { type: 'string', format: 'date' },
          },
          {
            in: 'query',
            name: 'estado',
            required: false,
            description: 'Filtrar por estado del turno.',
            schema: { type: 'string', enum: ['reservado', 'cancelado'] },
          },
          {
            in: 'query',
            name: 'medicoId',
            required: false,
            description: 'Filtrar por médico; los roles no administradores solo pueden usar su propio identificador.',
            schema: { type: 'integer', minimum: 1 },
          },
          {
            in: 'query',
            name: 'pacienteId',
            required: false,
            description: 'Filtrar por paciente; los pacientes solo pueden usar su propio identificador.',
            schema: { type: 'integer', minimum: 1 },
          },
          ...parametrosPaginacion,
        ],
        responses: conRespuestasGlobales({
          200: respuesta('Listado paginado según rol', 'RespuestaListaTurnos', {
            success: true,
            data: {
              items: [{
                id: 101,
                medicoId: 4,
                pacienteId: 23,
                fecha: '2030-06-03',
                horaInicio: '09:30',
                estado: 'reservado',
              }],
              pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
            },
          }),
          400: respuestas.validacion,
          401: respuestas.autenticacion,
          403: respuestas.autorizacion,
        }),
      },
    },
    '/api/turnos/{id}': {
      parameters: [parametroEntero('id', 'Identificador del turno.')],
      get: {
        tags: ['Turnos'],
        summary: 'Detalle de turno',
        description: 'Solo el paciente propietario, el médico asignado o un administrador. Un turno ajeno responde `403` sin datos; uno inexistente responde `404`. La respuesta no incluye hashes, credenciales ni secretos.',
        security: protegida,
        responses: conRespuestasGlobales({
          200: respuesta('Turno encontrado', 'RespuestaTurno', {
            success: true,
            data: {
              id: 101,
              medicoId: 4,
              pacienteId: 23,
              bloqueId: 15,
              lugarId: 8,
              fecha: '2030-06-03',
              horaInicio: '09:30',
              horaFin: '10:00',
              estado: 'reservado',
              deletedAt: null,
            },
          }),
          401: respuestas.autenticacion,
          403: respuestas.autorizacion,
          404: respuestas.noEncontrado,
        }),
      },
      delete: {
        tags: ['Turnos'],
        summary: 'Dar de baja turno (cancelación)',
        description: 'Paciente propietario, médico asignado o administrador. Alias de `PATCH /api/turnos/{id}/cancelar`: no elimina la fila, la marca como `cancelado`, registra `deletedAt` y conserva el historial.',
        security: protegida,
        responses: conRespuestasGlobales({
          200: respuesta('Turno cancelado y slot liberado', 'RespuestaTurno', {
            success: true,
            data: {
              id: 101,
              estado: 'cancelado',
              canceladoPorRol: 'paciente',
              canceladoEn: '2030-05-20T14:35:00.000Z',
              deletedAt: '2030-05-20T14:35:00.000Z',
            },
          }),
          401: respuestas.autenticacion,
          403: respuestas.autorizacion,
          404: respuestas.noEncontrado,
          409: respuestas.conflicto,
        }),
      },
    },
    '/api/turnos/{id}/cancelar': {
      parameters: [parametroEntero('id', 'Identificador del turno a cancelar.')],
      patch: {
        tags: ['Turnos'],
        summary: 'Cancelar turno',
        description: 'Paciente propietario, médico asignado o administrador. Solo opera sobre turnos `reservado`: en una transacción fija `cancelado` y registra `canceladoPorRol`, `canceladoEn` y `deletedAt`. El horario queda libre de inmediato y la fila histórica se conserva.',
        security: protegida,
        responses: conRespuestasGlobales({
          200: respuesta('Turno cancelado y slot liberado', 'RespuestaTurno', {
            success: true,
            data: {
              id: 101,
              estado: 'cancelado',
              canceladoPorRol: 'paciente',
              canceladoEn: '2030-05-20T14:35:00.000Z',
              deletedAt: '2030-05-20T14:35:00.000Z',
            },
          }),
          401: respuestas.autenticacion,
          403: respuestas.autorizacion,
          404: respuestas.noEncontrado,
          409: respuestas.conflicto,
        }),
      },
    },
    '/api-docs': {
      get: {
        tags: ['Documentación'],
        summary: 'Documentación interactiva',
        description: 'Operación pública que sirve la interfaz Swagger UI con el contrato completo de la API. No exige cookie de sesión.',
        responses: conRespuestasGlobales({
          200: {
            description: 'Interfaz HTML de documentación',
            content: {
              'text/html': {
                schema: { type: 'string' },
              },
            },
          },
        }),
      },
    },
  },
  components: {
    securitySchemes: {
      cookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: env.cookie.name,
        description: 'Cookie de sesión HTTPOnly configurada en el entorno. La identidad y el rol se obtienen del servidor, no del cliente.',
      },
    },
    schemas: {
      RegistroPaciente: {
        type: 'object',
        required: ['nombre', 'email', 'password'],
        properties: {
          nombre: { type: 'string', maxLength: 120 },
          email: { type: 'string', format: 'email' },
          password: { type: 'string', minLength: 8, maxLength: 72, description: 'Valor ficticio de ejemplo; reemplazar por una contraseña real.' },
        },
      },
      Credenciales: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email' },
          password: { type: 'string', description: 'Valor ficticio de ejemplo; reemplazar por una contraseña real.' },
        },
      },
      UsuarioPublico: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          nombre: { type: 'string' },
          email: { type: 'string', format: 'email' },
          rol: { type: 'string', enum: ['paciente', 'medico', 'admin'] },
          medicoId: { type: 'integer', nullable: true },
        },
      },
      RespuestaUsuario: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          data: { $ref: '#/components/schemas/UsuarioPublico' },
        },
      },
      RespuestaSesion: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          data: { $ref: '#/components/schemas/UsuarioPublico' },
        },
      },
      AltaMedico: {
        type: 'object',
        required: ['nombre', 'email', 'password', 'especialidad', 'matricula'],
        properties: {
          nombre: { type: 'string', maxLength: 120 },
          email: { type: 'string', format: 'email' },
          password: { type: 'string', minLength: 8, maxLength: 72, description: 'Valor ficticio de ejemplo; reemplazar por una contraseña real.' },
          especialidad: { type: 'string', maxLength: 150 },
          matricula: { type: 'string', maxLength: 60 },
        },
      },
      RespuestaMedico: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          data: {
            allOf: [
              { $ref: '#/components/schemas/UsuarioPublico' },
              {
                type: 'object',
                properties: {
                  medicoId: { type: 'integer' },
                },
              },
            ],
          },
        },
      },
      UsuarioAdmin: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          nombre: { type: 'string' },
          email: { type: 'string', format: 'email' },
          rol: { type: 'string', enum: ['paciente', 'medico', 'admin'] },
          activo: { type: 'boolean' },
          deletedAt: { type: 'string', format: 'date-time', nullable: true, description: 'Fecha y hora de baja lógica; `NULL` mientras la cuenta está vigente.' },
          medicoId: { type: 'integer', nullable: true },
          createdAt: { type: 'string', format: 'date-time', nullable: true },
          updatedAt: { type: 'string', format: 'date-time', nullable: true },
        },
      },
      RespuestaUsuarioAdmin: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          data: { $ref: '#/components/schemas/UsuarioAdmin' },
        },
      },
      RespuestaListaUsuarios: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          data: {
            type: 'object',
            properties: {
              items: {
                type: 'array',
                items: { $ref: '#/components/schemas/UsuarioAdmin' },
              },
              pagination: { $ref: '#/components/schemas/Paginacion' },
            },
          },
        },
      },
      CrearUsuario: {
        type: 'object',
        required: ['nombre', 'email', 'password', 'rol'],
        properties: {
          nombre: { type: 'string', maxLength: 120 },
          email: { type: 'string', format: 'email' },
          password: { type: 'string', minLength: 8, maxLength: 72, description: 'Valor ficticio de ejemplo; reemplazar por una contraseña real.' },
          rol: { type: 'string', enum: ['paciente', 'medico', 'admin'] },
          especialidad: { type: 'string', maxLength: 150, description: 'Obligatorio cuando `rol = medico`.' },
          matricula: { type: 'string', maxLength: 60, description: 'Obligatorio cuando `rol = medico`.' },
        },
      },
      EditarUsuario: {
        type: 'object',
        properties: {
          nombre: { type: 'string', maxLength: 120 },
          email: { type: 'string', format: 'email' },
          password: { type: 'string', minLength: 8, maxLength: 72, description: 'Valor ficticio de ejemplo; reemplazar por una contraseña real.' },
          activo: { type: 'boolean' },
        },
      },
      MedicoPerfil: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          usuarioId: { type: 'integer' },
          especialidad: { type: 'string' },
          matricula: { type: 'string' },
          activo: { type: 'boolean' },
          deletedAt: { type: 'string', format: 'date-time', nullable: true, description: 'Fecha y hora de baja lógica; `NULL` mientras el perfil está vigente.' },
          usuario: {
            type: 'object',
            nullable: true,
            properties: {
              id: { type: 'integer' },
              nombre: { type: 'string' },
              email: { type: 'string', format: 'email' },
              rol: { type: 'string', enum: ['paciente', 'medico', 'admin'] },
              activo: { type: 'boolean' },
              deletedAt: { type: 'string', format: 'date-time', nullable: true },
            },
          },
          createdAt: { type: 'string', format: 'date-time', nullable: true },
          updatedAt: { type: 'string', format: 'date-time', nullable: true },
        },
      },
      RespuestaMedicoPerfil: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          data: { $ref: '#/components/schemas/MedicoPerfil' },
        },
      },
      RespuestaListaMedicos: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          data: {
            type: 'object',
            properties: {
              items: {
                type: 'array',
                items: { $ref: '#/components/schemas/MedicoPerfil' },
              },
              pagination: { $ref: '#/components/schemas/Paginacion' },
            },
          },
        },
      },
      EditarMedico: {
        type: 'object',
        properties: {
          especialidad: { type: 'string', maxLength: 150 },
          matricula: { type: 'string', maxLength: 60 },
          activo: { type: 'boolean', description: 'Solo administrador.' },
        },
      },
      RespuestaMensaje: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          message: { type: 'string' },
        },
      },
      CrearLugar: {
        type: 'object',
        required: ['nombre', 'direccion'],
        properties: {
          medicoId: { type: 'integer', description: 'Obligatorio para administrador; ignorado para médico.' },
          nombre: { type: 'string', maxLength: 150 },
          direccion: { type: 'string', maxLength: 255 },
        },
      },
      EditarLugar: {
        type: 'object',
        properties: {
          nombre: { type: 'string', maxLength: 150 },
          direccion: { type: 'string', maxLength: 255 },
        },
      },
      LugarAtencion: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          medicoId: { type: 'integer' },
          nombre: { type: 'string' },
          direccion: { type: 'string' },
          activo: { type: 'boolean' },
          deletedAt: { type: 'string', format: 'date-time', nullable: true, description: 'Fecha y hora de baja lógica; `NULL` mientras el lugar está vigente.' },
        },
      },
      Paginacion: {
        type: 'object',
        properties: {
          page: { type: 'integer' },
          limit: { type: 'integer' },
          total: { type: 'integer' },
          totalPages: { type: 'integer' },
        },
      },
      CrearBloque: {
        type: 'object',
        required: ['lugarId', 'diaSemana', 'horaInicio', 'horaFin', 'duracionMinutos'],
        properties: {
          medicoId: { type: 'integer', description: 'Obligatorio para administrador; ignorado para médico.' },
          lugarId: { type: 'integer' },
          diaSemana: { type: 'integer', minimum: 0, maximum: 6 },
          horaInicio: { type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' },
          horaFin: { type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' },
          duracionMinutos: { type: 'integer', minimum: 1, maximum: 1440 },
        },
      },
      EditarBloque: {
        type: 'object',
        properties: {
          lugarId: { type: 'integer' },
          diaSemana: { type: 'integer', minimum: 0, maximum: 6 },
          horaInicio: { type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' },
          horaFin: { type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' },
          duracionMinutos: { type: 'integer', minimum: 1, maximum: 1440 },
        },
      },
      Slot: {
        type: 'object',
        properties: {
          horaInicio: { type: 'string' },
          horaFin: { type: 'string' },
          disponible: { type: 'boolean' },
        },
      },
      BloqueDisponibilidad: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          medicoId: { type: 'integer' },
          lugarId: { type: 'integer' },
          diaSemana: { type: 'integer', minimum: 0, maximum: 6 },
          horaInicio: { type: 'string' },
          horaFin: { type: 'string' },
          duracionMinutos: { type: 'integer' },
          activo: { type: 'boolean' },
          deletedAt: { type: 'string', format: 'date-time', nullable: true, description: 'Fecha y hora de baja lógica; `NULL` mientras el bloque está vigente.' },
          slots: {
            type: 'array',
            items: { $ref: '#/components/schemas/Slot' },
            description: 'Presente solo cuando se consulta con fecha.',
          },
        },
      },
      Disponibilidad: {
        type: 'object',
        properties: {
          medicoId: { type: 'integer' },
          fecha: { type: 'string', format: 'date', nullable: true },
          lugares: {
            type: 'array',
            items: { $ref: '#/components/schemas/LugarAtencion' },
          },
          bloques: {
            type: 'array',
            items: { $ref: '#/components/schemas/BloqueDisponibilidad' },
          },
        },
      },
      RespuestaLugar: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          data: { $ref: '#/components/schemas/LugarAtencion' },
        },
      },
      RespuestaListaLugares: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          data: {
            type: 'object',
            properties: {
              items: {
                type: 'array',
                items: { $ref: '#/components/schemas/LugarAtencion' },
              },
              pagination: { $ref: '#/components/schemas/Paginacion' },
            },
          },
        },
      },
      RespuestaBloque: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          data: { $ref: '#/components/schemas/BloqueDisponibilidad' },
        },
      },
      RespuestaDisponibilidad: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          data: { $ref: '#/components/schemas/Disponibilidad' },
        },
      },
      RespuestaListaBloques: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          data: {
            type: 'object',
            properties: {
              items: {
                type: 'array',
                items: { $ref: '#/components/schemas/BloqueDisponibilidad' },
              },
              pagination: { $ref: '#/components/schemas/Paginacion' },
            },
          },
        },
      },
      CrearTurno: {
        type: 'object',
        required: ['medicoId', 'bloqueId', 'lugarId', 'fecha', 'horaInicio'],
        properties: {
          medicoId: { type: 'integer', minimum: 1 },
          bloqueId: { type: 'integer', minimum: 1 },
          lugarId: { type: 'integer', minimum: 1 },
          fecha: { type: 'string', format: 'date' },
          horaInicio: { type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' },
          pacienteId: { type: 'integer', description: 'Ignorado: la identidad surge de la sesión.' },
        },
      },
      Turno: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          medicoId: { type: 'integer' },
          pacienteId: { type: 'integer' },
          bloqueId: { type: 'integer' },
          lugarId: { type: 'integer' },
          fecha: { type: 'string', format: 'date' },
          horaInicio: { type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' },
          horaFin: { type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' },
          estado: { type: 'string', enum: ['reservado', 'cancelado'] },
          canceladoPorRol: { type: 'string', enum: ['paciente', 'medico', 'admin'], nullable: true },
          canceladoEn: { type: 'string', format: 'date-time', nullable: true },
          deletedAt: { type: 'string', format: 'date-time', nullable: true, description: 'Fecha y hora de baja lógica; `NULL` mientras el registro está vigente.' },
          createdAt: { type: 'string', format: 'date-time', nullable: true },
          updatedAt: { type: 'string', format: 'date-time', nullable: true },
          medico: {
            type: 'object',
            nullable: true,
            properties: {
              id: { type: 'integer' },
              especialidad: { type: 'string' },
              matricula: { type: 'string' },
              activo: { type: 'boolean' },
              usuario: { $ref: '#/components/schemas/UsuarioPublico' },
            },
          },
          paciente: { $ref: '#/components/schemas/UsuarioPublico' },
          lugar: { $ref: '#/components/schemas/LugarAtencion' },
        },
      },
      RespuestaTurno: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          data: { $ref: '#/components/schemas/Turno' },
        },
      },
      RespuestaListaTurnos: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          data: {
            type: 'object',
            properties: {
              items: {
                type: 'array',
                items: { $ref: '#/components/schemas/Turno' },
              },
              pagination: { $ref: '#/components/schemas/Paginacion' },
            },
          },
        },
      },
      Error: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          error: {
            type: 'object',
            properties: {
              code: { type: 'string' },
              message: { type: 'string' },
            },
          },
        },
      },
    },
  },
};
