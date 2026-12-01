import { Op } from 'sequelize';

import { iniciarTransaccion } from '../config/database.js';
import { HttpError } from '../middlewares/error-handler.js';
import { BloqueDisponibilidad, LugarAtencion, Turno } from '../models/index.js';
import {
  aMinutos,
  generarSlots,
  normalizarHora,
} from '../utils/fechas-disponibilidad.js';
import {
  bloquearMedico,
  obtenerBloque,
  resolverMedicoDestino,
  verificarLugarDelMedico,
  verificarMedicoConsulta,
} from '../utils/propiedad-disponibilidad.js';
import { serializarBloque, serializarLugar } from '../utils/serializacion-disponibilidad.js';
import {
  validarBloque,
  validarConsultaDisponibilidad,
  validarFiltrosBloques,
} from '../utils/validaciones-disponibilidad.js';

function conflicto(mensaje) {
  throw new HttpError(409, 'CONFLICT', mensaje);
}

async function verificarSolapamiento(datos, transaccion) {
  const donde = {
    medicoId: datos.medicoId,
    diaSemana: datos.diaSemana,
    activo: true,
  };
  if (datos.excluirId !== undefined) {
    donde.id = { [Op.ne]: datos.excluirId };
  }

  const bloques = await BloqueDisponibilidad.findAll({ where: donde, transaction: transaccion });
  const inicio = aMinutos(datos.horaInicio);
  const fin = aMinutos(datos.horaFin);
  const haySolapamiento = bloques.some((bloque) => {
    const inicioExistente = aMinutos(normalizarHora(bloque.horaInicio));
    const finExistente = aMinutos(normalizarHora(bloque.horaFin));
    return inicio < finExistente && fin > inicioExistente;
  });

  if (haySolapamiento) {
    conflicto('El bloque se solapa con otro bloque activo del médico para ese día.');
  }
}

async function verificarSinReservas(bloqueId, transaccion) {
  const cantidad = await Turno.count({
    where: { bloqueId, estado: 'reservado' },
    transaction: transaccion,
  });
  if (cantidad > 0) {
    conflicto('No se puede modificar un bloque con turnos reservados.');
  }
}

export async function crearBloque(usuario, datos) {
  const validados = validarBloque(datos);
  const medicoId = await resolverMedicoDestino(usuario, validados.medicoId);
  const transaccion = await iniciarTransaccion();

  try {
    await bloquearMedico(medicoId, transaccion);
    await verificarLugarDelMedico(validados.lugarId, medicoId, transaccion);
    await verificarSolapamiento({ ...validados, medicoId }, transaccion);

    const bloque = await BloqueDisponibilidad.create({
      medicoId,
      lugarId: validados.lugarId,
      diaSemana: validados.diaSemana,
      horaInicio: validados.horaInicio,
      horaFin: validados.horaFin,
      duracionMinutos: validados.duracionMinutos,
      activo: true,
    }, { transaction: transaccion });

    await transaccion.commit();
    return serializarBloque(bloque);
  } catch (error) {
    await transaccion.rollback();
    throw error;
  }
}

export async function consultarDisponibilidad(usuario, medicoIdBruto, fechaBruta, lugarIdBruto) {
  const { medicoId, fecha, diaSemana } = validarConsultaDisponibilidad(medicoIdBruto, fechaBruta);
  await verificarMedicoConsulta(medicoId);

  const filtroLugarId = lugarIdBruto === undefined || lugarIdBruto === '' || lugarIdBruto === null
    ? undefined
    : Number(lugarIdBruto);
  if (filtroLugarId !== undefined && (!Number.isInteger(filtroLugarId) || filtroLugarId < 1)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'lugarId debe ser un entero positivo.');
  }

  const whereBloques = { medicoId, activo: true };
  if (filtroLugarId !== undefined) whereBloques.lugarId = filtroLugarId;

  const bloques = await BloqueDisponibilidad.findAll({
    where: whereBloques,
    order: [['diaSemana', 'ASC'], ['horaInicio', 'ASC'], ['id', 'ASC']],
  });
  const bloquesDelDia = fecha ? bloques.filter((bloque) => bloque.diaSemana === diaSemana) : bloques;
  const lugarIds = [...new Set(bloquesDelDia.map((bloque) => bloque.lugarId))];
  const lugaresWhere = { medicoId, activo: true };
  if (lugarIds.length > 0) lugaresWhere.id = { [Op.in]: lugarIds };
  const lugares = await LugarAtencion.findAll({
    where: lugaresWhere,
    order: [['id', 'ASC']],
  });

  const reservadasPorBloque = new Map();
  if (fecha) {
    const turnos = await Turno.findAll({
      where: { medicoId, fecha, estado: 'reservado' },
      attributes: ['bloqueId', 'horaInicio'],
    });
    for (const turno of turnos) {
      if (!reservadasPorBloque.has(turno.bloqueId)) {
        reservadasPorBloque.set(turno.bloqueId, new Set());
      }
      reservadasPorBloque.get(turno.bloqueId).add(normalizarHora(turno.horaInicio));
    }
  }

  const bloquesSerializados = bloquesDelDia.map((bloque) => {
    const serializado = serializarBloque(bloque);
    if (fecha) {
      serializado.slots = generarSlots({
        bloque: serializado,
        fecha,
        reservadas: reservadasPorBloque.get(bloque.id) ?? new Set(),
      });
    }
    return serializado;
  });

  return {
    medicoId,
    fecha: fecha ?? null,
    lugares: lugares.map(serializarLugar),
    bloques: bloquesSerializados,
  };
}

export async function listarBloques(usuario, query) {
  const filtros = validarFiltrosBloques(query);
  const where = {
    activo: usuario.rol === 'admin' && filtros.activo !== undefined ? filtros.activo : true,
  };

  if (usuario.rol === 'medico') {
    if (filtros.medicoId !== undefined && filtros.medicoId !== usuario.medicoId) {
      throw new HttpError(403, 'FORBIDDEN', 'No tenés permisos sobre los bloques solicitados.');
    }
    where.medicoId = usuario.medicoId;
  } else if (filtros.medicoId !== undefined) {
    where.medicoId = filtros.medicoId;
  }
  if (filtros.lugarId !== undefined) {
    where.lugarId = filtros.lugarId;
  }
  if (filtros.diaSemana !== undefined) {
    where.diaSemana = filtros.diaSemana;
  }

  const { rows, count } = await BloqueDisponibilidad.findAndCountAll({
    where,
    order: [['diaSemana', 'ASC'], ['horaInicio', 'ASC'], ['id', 'ASC']],
    offset: (filtros.page - 1) * filtros.limit,
    limit: filtros.limit,
  });

  return {
    items: rows.map(serializarBloque),
    pagination: {
      page: filtros.page,
      limit: filtros.limit,
      total: count,
      totalPages: Math.ceil(count / filtros.limit),
    },
  };
}

export async function obtenerDetalleBloque(usuario, bloqueIdBruto) {
  const bloque = await obtenerBloque(usuario, bloqueIdBruto);
  if (!bloque.activo && usuario.rol !== 'admin') {
    throw new HttpError(404, 'NOT_FOUND', 'Bloque de disponibilidad no encontrado.');
  }
  return serializarBloque(bloque);
}

export async function editarBloque(usuario, bloqueIdBruto, datos) {
  const existente = await obtenerBloque(usuario, bloqueIdBruto);
  if (!existente.activo) {
    throw new HttpError(409, 'CONFLICT', 'El bloque de disponibilidad está inactivo.');
  }
  const candidato = validarBloque({
    lugarId: datos.lugarId ?? existente.lugarId,
    diaSemana: datos.diaSemana ?? existente.diaSemana,
    horaInicio: datos.horaInicio ?? normalizarHora(existente.horaInicio),
    horaFin: datos.horaFin ?? normalizarHora(existente.horaFin),
    duracionMinutos: datos.duracionMinutos ?? existente.duracionMinutos,
  });

  const transaccion = await iniciarTransaccion();
  try {
    await bloquearMedico(existente.medicoId, transaccion);
    const bloque = await BloqueDisponibilidad.findOne({
      where: { id: existente.id },
      transaction: transaccion,
    });
    if (!bloque) {
      throw new HttpError(404, 'NOT_FOUND', 'Bloque de disponibilidad no encontrado.');
    }

    await verificarSinReservas(bloque.id, transaccion);
    await verificarLugarDelMedico(candidato.lugarId, bloque.medicoId, transaccion);
    await verificarSolapamiento({
      ...candidato,
      medicoId: bloque.medicoId,
      excluirId: bloque.id,
    }, transaccion);

    Object.assign(bloque, {
      lugarId: candidato.lugarId,
      diaSemana: candidato.diaSemana,
      horaInicio: candidato.horaInicio,
      horaFin: candidato.horaFin,
      duracionMinutos: candidato.duracionMinutos,
    });
    await bloque.save({ transaction: transaccion });
    await transaccion.commit();
    return serializarBloque(bloque);
  } catch (error) {
    await transaccion.rollback();
    throw error;
  }
}

export async function desactivarBloque(usuario, bloqueIdBruto) {
  const existente = await obtenerBloque(usuario, bloqueIdBruto);
  const transaccion = await iniciarTransaccion();

  try {
    await bloquearMedico(existente.medicoId, transaccion);
    const bloque = await BloqueDisponibilidad.findOne({
      where: { id: existente.id },
      transaction: transaccion,
    });
    if (!bloque) {
      throw new HttpError(404, 'NOT_FOUND', 'Bloque de disponibilidad no encontrado.');
    }

    await verificarSinReservas(bloque.id, transaccion);
    bloque.activo = false;
    bloque.deletedAt = new Date();
    await bloque.save({ transaction: transaccion });
    await transaccion.commit();
    return serializarBloque(bloque);
  } catch (error) {
    await transaccion.rollback();
    throw error;
  }
}
