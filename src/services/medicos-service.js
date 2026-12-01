import { Op } from 'sequelize';

import { iniciarTransaccion } from '../config/database.js';
import { HttpError } from '../middlewares/error-handler.js';
import { Medico, Usuario } from '../models/index.js';
import { desactivarMedico } from './desactivacion-service.js';
import { esErrorDuplicado } from '../utils/errores-db.js';
import { serializarMedicoPerfil } from '../utils/serializacion-usuarios.js';
import {
  validarEdicionMedico,
  validarFiltrosMedicos,
} from '../utils/validaciones-usuarios.js';
import { entero } from '../utils/validaciones-disponibilidad.js';

const INCLUDE_USUARIO = [{
  model: Usuario,
  as: 'usuario',
  attributes: ['id', 'nombre', 'email', 'rol', 'activo', 'deletedAt'],
  required: true,
}];

function noEncontrado() {
  throw new HttpError(404, 'NOT_FOUND', 'Médico no encontrado.');
}

function denegar() {
  throw new HttpError(403, 'FORBIDDEN', 'No tenés permisos sobre el médico solicitado.');
}

function verificarPropiedadOAdmin(usuario, medicoId) {
  if (usuario.rol === 'admin') {
    return;
  }
  if (usuario.rol !== 'medico' || usuario.medicoId !== medicoId) {
    denegar();
  }
}

async function obtenerMedicoConUsuario(id, transaccion) {
  return Medico.findByPk(id, {
    include: INCLUDE_USUARIO,
    transaction: transaccion,
  });
}

export async function listarMedicos(usuario, query) {
  const filtros = validarFiltrosMedicos(query);
  const where = {
    activo: usuario.rol === 'admin' && filtros.activo !== undefined ? filtros.activo : true,
  };
  if (filtros.especialidad !== undefined) {
    where.especialidad = { [Op.like]: `%${filtros.especialidad}%` };
  }

  const { rows, count } = await Medico.findAndCountAll({
    where,
    include: INCLUDE_USUARIO,
    order: [['id', 'ASC']],
    offset: (filtros.page - 1) * filtros.limit,
    limit: filtros.limit,
    distinct: true,
  });

  return {
    items: rows.map(serializarMedicoPerfil),
    pagination: {
      page: filtros.page,
      limit: filtros.limit,
      total: count,
      totalPages: Math.ceil(count / filtros.limit),
    },
  };
}

export async function obtenerMedico(usuario, valorId) {
  const id = entero(valorId, 'id');
  const medico = await obtenerMedicoConUsuario(id);
  if (!medico || (usuario.rol !== 'admin' && !medico.activo)) {
    noEncontrado();
  }
  return serializarMedicoPerfil(medico);
}

export async function editarMedico(usuario, valorId, datos) {
  const id = entero(valorId, 'id');
  verificarPropiedadOAdmin(usuario, id);
  const cambios = validarEdicionMedico(datos);
  if (cambios.activo !== undefined && usuario.rol !== 'admin') {
    denegar();
  }

  const transaccion = await iniciarTransaccion();
  try {
    const medico = await obtenerMedicoConUsuario(id, transaccion);
    if (!medico) {
      noEncontrado();
    }

    if (cambios.especialidad !== undefined) {
      medico.especialidad = cambios.especialidad;
    }
    if (cambios.matricula !== undefined) {
      medico.matricula = cambios.matricula;
    }
    if (cambios.activo !== undefined) {
      medico.activo = cambios.activo;
      medico.deletedAt = cambios.activo ? null : new Date();
    }
    await medico.save({ transaction: transaccion });

    if (cambios.activo === false) {
      await desactivarMedico(id, transaccion, { desactivarUsuario: true });
    }
    if (cambios.activo === true) {
      await Usuario.update(
        { activo: true, deletedAt: null },
        { where: { id: medico.usuarioId }, transaction: transaccion },
      );
    }

    const actualizado = await obtenerMedicoConUsuario(id, transaccion);
    await transaccion.commit();
    return serializarMedicoPerfil(actualizado);
  } catch (error) {
    await transaccion.rollback();
    if (esErrorDuplicado(error)) {
      throw new HttpError(409, 'CONFLICT', 'La matrícula ya está registrada.');
    }
    throw error;
  }
}

export async function eliminarMedico(valorId) {
  const id = entero(valorId, 'id');
  const transaccion = await iniciarTransaccion();

  try {
    const medico = await obtenerMedicoConUsuario(id, transaccion);
    if (!medico) {
      noEncontrado();
    }
    await desactivarMedico(id, transaccion);
    const desactivado = await obtenerMedicoConUsuario(id, transaccion);
    await transaccion.commit();
    return serializarMedicoPerfil(desactivado);
  } catch (error) {
    await transaccion.rollback();
    throw error;
  }
}
