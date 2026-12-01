import { HttpError } from '../middlewares/error-handler.js';
import {
  email,
  passwordNueva,
  texto,
  validarAltaAdmin,
  validarAltaMedico,
} from './validaciones-auth.js';
import { booleanoOpcional, paginacion } from './validaciones-disponibilidad.js';

const ROLES = new Set(['paciente', 'medico', 'admin']);
const LIMITES = Object.freeze({
  nombre: 120,
  especialidad: 150,
  matricula: 60,
});

function fallar(mensaje) {
  throw new HttpError(400, 'VALIDATION_ERROR', mensaje);
}

function valorPresente(valor) {
  return valor !== undefined && valor !== null && valor !== '';
}

export function validarCreacionUsuario(datos = {}) {
  const rol = datos.rol ?? 'paciente';
  if (typeof rol !== 'string' || !ROLES.has(rol)) {
    fallar('El campo rol debe ser paciente, medico o admin.');
  }

  if (rol === 'medico') {
    return { ...validarAltaMedico(datos), rol };
  }
  return { ...validarAltaAdmin(datos), rol };
}

export function validarEdicionUsuario(datos = {}) {
  const resultado = {};
  if (datos.nombre !== undefined) {
    resultado.nombre = texto(datos.nombre, 'nombre', LIMITES.nombre);
  }
  if (datos.email !== undefined) {
    resultado.email = email(datos.email);
  }
  if (datos.password !== undefined) {
    resultado.password = passwordNueva(datos.password);
  }
  if (datos.activo !== undefined) {
    resultado.activo = booleanoOpcional(datos.activo, 'activo');
  }
  if (Object.keys(resultado).length === 0) {
    fallar('Se requiere al menos nombre, email, password o activo.');
  }
  return resultado;
}

export function validarFiltrosUsuarios(query = {}) {
  const filtros = {};
  if (valorPresente(query.rol)) {
    if (typeof query.rol !== 'string' || !ROLES.has(query.rol)) {
      fallar('El campo rol debe ser paciente, medico o admin.');
    }
    filtros.rol = query.rol;
  }
  if (valorPresente(query.activo)) {
    filtros.activo = booleanoOpcional(query.activo, 'activo');
  }
  return { ...filtros, ...paginacion(query) };
}

export function validarEdicionMedico(datos = {}) {
  const resultado = {};
  if (datos.especialidad !== undefined) {
    resultado.especialidad = texto(datos.especialidad, 'especialidad', LIMITES.especialidad);
  }
  if (datos.matricula !== undefined) {
    resultado.matricula = texto(datos.matricula, 'matricula', LIMITES.matricula);
  }
  if (datos.activo !== undefined) {
    resultado.activo = booleanoOpcional(datos.activo, 'activo');
  }
  if (Object.keys(resultado).length === 0) {
    fallar('Se requiere al menos especialidad, matricula o activo.');
  }
  return resultado;
}

export function validarFiltrosMedicos(query = {}) {
  const filtros = {};
  if (valorPresente(query.especialidad)) {
    filtros.especialidad = texto(query.especialidad, 'especialidad', LIMITES.especialidad);
  }
  if (valorPresente(query.activo)) {
    filtros.activo = booleanoOpcional(query.activo, 'activo');
  }
  return { ...filtros, ...paginacion(query) };
}
