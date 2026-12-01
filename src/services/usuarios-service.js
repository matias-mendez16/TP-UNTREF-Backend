import { iniciarTransaccion } from '../config/database.js';
import { HttpError } from '../middlewares/error-handler.js';
import { Medico, Usuario } from '../models/index.js';
import { desactivarMedico } from './desactivacion-service.js';
import { esErrorDuplicado } from '../utils/errores-db.js';
import { serializarMedico } from '../utils/serializacion-auth.js';
import { serializarUsuarioAdmin } from '../utils/serializacion-usuarios.js';
import { validarAltaMedico } from '../utils/validaciones-auth.js';
import {
  validarCreacionUsuario,
  validarEdicionUsuario,
  validarFiltrosUsuarios,
} from '../utils/validaciones-usuarios.js';
import { entero } from '../utils/validaciones-disponibilidad.js';
import { hashearPassword } from './password-service.js';

const INCLUDE_PERFIL = [{
  model: Medico,
  as: 'perfilMedico',
  attributes: ['id', 'usuarioId', 'especialidad', 'matricula', 'activo'],
  required: false,
}];

function noEncontrado() {
  throw new HttpError(404, 'NOT_FOUND', 'Usuario no encontrado.');
}

async function obtenerUsuarioConPerfil(id, transaccion) {
  return Usuario.findByPk(id, {
    include: INCLUDE_PERFIL,
    transaction: transaccion,
  });
}

export async function crearMedico(datos) {
  const validados = validarAltaMedico(datos);
  const passwordHash = await hashearPassword(validados.password);
  const transaccion = await iniciarTransaccion();

  try {
    const usuario = await Usuario.create({
      nombre: validados.nombre,
      email: validados.email,
      passwordHash,
      rol: 'medico',
      activo: true,
    }, { transaction: transaccion });

    const medico = await Medico.create({
      usuarioId: usuario.id,
      especialidad: validados.especialidad,
      matricula: validados.matricula,
      activo: true,
    }, { transaction: transaccion });

    await transaccion.commit();
    return serializarMedico(usuario, medico);
  } catch (error) {
    await transaccion.rollback();
    if (esErrorDuplicado(error)) {
      throw new HttpError(409, 'CONFLICT', 'El email o la matrícula ya están registrados.');
    }
    throw error;
  }
}

export async function crearUsuario(datos) {
  const validados = validarCreacionUsuario(datos);
  if (validados.rol === 'medico') {
    return crearMedico(datos);
  }

  const passwordHash = await hashearPassword(validados.password);
  try {
    const usuario = await Usuario.create({
      nombre: validados.nombre,
      email: validados.email,
      passwordHash,
      rol: validados.rol,
      activo: true,
    });
    return serializarUsuarioAdmin(usuario);
  } catch (error) {
    if (esErrorDuplicado(error)) {
      throw new HttpError(409, 'CONFLICT', 'El email ya está registrado.');
    }
    throw error;
  }
}

export async function listarUsuarios(query) {
  const filtros = validarFiltrosUsuarios(query);
  const where = {};
  if (filtros.rol !== undefined) {
    where.rol = filtros.rol;
  }
  if (filtros.activo !== undefined) {
    where.activo = filtros.activo;
  }

  const { rows, count } = await Usuario.findAndCountAll({
    where,
    include: INCLUDE_PERFIL,
    order: [['id', 'ASC']],
    offset: (filtros.page - 1) * filtros.limit,
    limit: filtros.limit,
    distinct: true,
  });

  return {
    items: rows.map(serializarUsuarioAdmin),
    pagination: {
      page: filtros.page,
      limit: filtros.limit,
      total: count,
      totalPages: Math.ceil(count / filtros.limit),
    },
  };
}

export async function obtenerUsuario(valorId) {
  const id = entero(valorId, 'id');
  const usuario = await obtenerUsuarioConPerfil(id);
  if (!usuario) {
    noEncontrado();
  }
  return serializarUsuarioAdmin(usuario);
}

export async function editarUsuario(valorId, datos) {
  const id = entero(valorId, 'id');
  const cambios = validarEdicionUsuario(datos);
  const transaccion = await iniciarTransaccion();

  try {
    const usuario = await obtenerUsuarioConPerfil(id, transaccion);
    if (!usuario) {
      noEncontrado();
    }

    if (cambios.password !== undefined) {
      usuario.passwordHash = await hashearPassword(cambios.password);
    }
    if (cambios.nombre !== undefined) {
      usuario.nombre = cambios.nombre;
    }
    if (cambios.email !== undefined) {
      usuario.email = cambios.email;
    }
    if (cambios.activo !== undefined) {
      usuario.activo = cambios.activo;
      usuario.deletedAt = cambios.activo ? null : new Date();
    }
    await usuario.save({ transaction: transaccion });

    if (cambios.activo === true && usuario.rol === 'medico' && usuario.perfilMedico) {
      usuario.perfilMedico.activo = true;
      usuario.perfilMedico.deletedAt = null;
      await usuario.perfilMedico.save({ transaction: transaccion });
    }

    if (cambios.activo === false && usuario.rol === 'medico' && usuario.perfilMedico) {
      await desactivarMedico(usuario.perfilMedico.id, transaccion, { desactivarUsuario: false });
    }

    const actualizado = await obtenerUsuarioConPerfil(id, transaccion);
    await transaccion.commit();
    return serializarUsuarioAdmin(actualizado);
  } catch (error) {
    await transaccion.rollback();
    if (esErrorDuplicado(error)) {
      throw new HttpError(409, 'CONFLICT', 'El email ya está registrado.');
    }
    throw error;
  }
}

export async function eliminarUsuario(valorId) {
  const id = entero(valorId, 'id');
  const transaccion = await iniciarTransaccion();

  try {
    const usuario = await obtenerUsuarioConPerfil(id, transaccion);
    if (!usuario) {
      noEncontrado();
    }

    if (usuario.rol === 'medico' && usuario.perfilMedico) {
      await desactivarMedico(usuario.perfilMedico.id, transaccion);
    } else {
      usuario.activo = false;
      usuario.deletedAt = new Date();
      await usuario.save({ transaction: transaccion });
    }

    const desactivado = await obtenerUsuarioConPerfil(id, transaccion);
    await transaccion.commit();
    return serializarUsuarioAdmin(desactivado);
  } catch (error) {
    await transaccion.rollback();
    throw error;
  }
}
