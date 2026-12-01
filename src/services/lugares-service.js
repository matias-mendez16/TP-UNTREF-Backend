import { iniciarTransaccion } from '../config/database.js';
import { HttpError } from '../middlewares/error-handler.js';
import { LugarAtencion } from '../models/index.js';
import { desactivarLugar } from './desactivacion-service.js';
import {
  obtenerLugar,
  resolverMedicoDestino,
} from '../utils/propiedad-disponibilidad.js';
import {
  entero,
  validarEdicionLugar,
  validarFiltrosLugares,
  validarLugar,
} from '../utils/validaciones-disponibilidad.js';
import { serializarLugar } from '../utils/serializacion-disponibilidad.js';

function denegar() {
  throw new HttpError(403, 'FORBIDDEN', 'No tenés permisos sobre el lugar solicitado.');
}

export async function crearLugar(usuario, datos) {
  const validados = validarLugar(datos);
  const medicoId = await resolverMedicoDestino(usuario, validados.medicoId);
  const lugar = await LugarAtencion.create({
    medicoId,
    nombre: validados.nombre,
    direccion: validados.direccion,
    activo: true,
  });
  return serializarLugar(lugar);
}

export async function listarLugares(usuario, query) {
  const filtros = validarFiltrosLugares(query);
  const where = {
    activo: usuario.rol === 'admin' && filtros.activo !== undefined ? filtros.activo : true,
  };

  if (usuario.rol === 'medico') {
    if (filtros.medicoId !== undefined && filtros.medicoId !== usuario.medicoId) {
      denegar();
    }
    where.medicoId = usuario.medicoId;
  } else if (filtros.medicoId !== undefined) {
    where.medicoId = filtros.medicoId;
  }

  const { rows, count } = await LugarAtencion.findAndCountAll({
    where,
    order: [['id', 'ASC']],
    offset: (filtros.page - 1) * filtros.limit,
    limit: filtros.limit,
  });

  return {
    items: rows.map(serializarLugar),
    pagination: {
      page: filtros.page,
      limit: filtros.limit,
      total: count,
      totalPages: Math.ceil(count / filtros.limit),
    },
  };
}

export async function obtenerDetalleLugar(usuario, id) {
  const lugar = await obtenerLugar(usuario, id);
  if (!lugar.activo && usuario.rol !== 'admin') {
    throw new HttpError(404, 'NOT_FOUND', 'Lugar de atención no encontrado.');
  }
  return serializarLugar(lugar);
}

export async function editarLugar(usuario, id, datos) {
  const lugar = await obtenerLugar(usuario, id);
  if (!lugar.activo) {
    throw new HttpError(409, 'CONFLICT', 'El lugar de atención está inactivo.');
  }
  const cambios = validarEdicionLugar(datos);
  Object.assign(lugar, cambios);
  await lugar.save();
  return serializarLugar(lugar);
}

export async function eliminarLugar(usuario, valorId) {
  const id = entero(valorId, 'id');
  const lugar = await obtenerLugar(usuario, id);
  const transaccion = await iniciarTransaccion();

  try {
    const desactivado = await desactivarLugar(lugar.id, transaccion);
    await transaccion.commit();
    return serializarLugar(desactivado);
  } catch (error) {
    await transaccion.rollback();
    throw error;
  }
}
