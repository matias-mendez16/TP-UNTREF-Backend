import {
  crearMedico,
  crearUsuario,
  editarUsuario,
  eliminarUsuario,
  listarUsuarios,
  obtenerUsuario,
} from '../services/usuarios-service.js';

export async function crearMedicoController(req, res, next) {
  try {
    const medico = await crearMedico(req.body);
    res.status(201).json({ success: true, data: medico });
  } catch (error) {
    next(error);
  }
}

export async function crearUsuarioController(req, res, next) {
  try {
    const usuario = await crearUsuario(req.body);
    res.status(201).json({ success: true, data: usuario });
  } catch (error) {
    next(error);
  }
}

export async function listarUsuariosController(req, res, next) {
  try {
    const resultado = await listarUsuarios(req.query);
    res.status(200).json({ success: true, data: resultado });
  } catch (error) {
    next(error);
  }
}

export async function obtenerUsuarioController(req, res, next) {
  try {
    const usuario = await obtenerUsuario(req.params.id);
    res.status(200).json({ success: true, data: usuario });
  } catch (error) {
    next(error);
  }
}

export async function editarUsuarioController(req, res, next) {
  try {
    const usuario = await editarUsuario(req.params.id, req.body);
    res.status(200).json({ success: true, data: usuario });
  } catch (error) {
    next(error);
  }
}

export async function eliminarUsuarioController(req, res, next) {
  try {
    const usuario = await eliminarUsuario(req.params.id);
    res.status(200).json({ success: true, data: usuario });
  } catch (error) {
    next(error);
  }
}
