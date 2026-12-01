import {
  editarMedico,
  eliminarMedico,
  listarMedicos,
  obtenerMedico,
} from '../services/medicos-service.js';

export async function listarMedicosController(req, res, next) {
  try {
    const resultado = await listarMedicos(req.user, req.query);
    res.status(200).json({ success: true, data: resultado });
  } catch (error) {
    next(error);
  }
}

export async function obtenerMedicoController(req, res, next) {
  try {
    const medico = await obtenerMedico(req.user, req.params.id);
    res.status(200).json({ success: true, data: medico });
  } catch (error) {
    next(error);
  }
}

export async function editarMedicoController(req, res, next) {
  try {
    const medico = await editarMedico(req.user, req.params.id, req.body);
    res.status(200).json({ success: true, data: medico });
  } catch (error) {
    next(error);
  }
}

export async function eliminarMedicoController(req, res, next) {
  try {
    const medico = await eliminarMedico(req.params.id);
    res.status(200).json({ success: true, data: medico });
  } catch (error) {
    next(error);
  }
}
