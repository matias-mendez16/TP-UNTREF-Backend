import { BloqueDisponibilidad, LugarAtencion, Medico, Usuario } from '../models/index.js';
import { HttpError } from '../middlewares/error-handler.js';

export async function desactivarMedico(medicoId, transaccion, opciones = {}) {
  const medico = await Medico.findByPk(medicoId, {
    transaction: transaccion,
    lock: transaccion.LOCK.UPDATE,
  });
  if (!medico) {
    throw new HttpError(404, 'NOT_FOUND', 'Médico no encontrado.');
  }

  const ahora = new Date();
  medico.activo = false;
  medico.deletedAt = ahora;
  await medico.save({ transaction: transaccion });

  await LugarAtencion.update(
    { activo: false, deletedAt: ahora },
    { where: { medicoId }, transaction: transaccion },
  );
  await BloqueDisponibilidad.update(
    { activo: false, deletedAt: ahora },
    { where: { medicoId }, transaction: transaccion },
  );

  if (opciones.desactivarUsuario !== false) {
    await Usuario.update(
      { activo: false, deletedAt: ahora },
      { where: { id: medico.usuarioId }, transaction: transaccion },
    );
  }

  return medico;
}

export async function desactivarLugar(lugarId, transaccion) {
  const lugar = await LugarAtencion.findByPk(lugarId, {
    transaction: transaccion,
    lock: transaccion.LOCK.UPDATE,
  });
  if (!lugar) {
    throw new HttpError(404, 'NOT_FOUND', 'Lugar de atención no encontrado.');
  }

  const ahora = new Date();
  lugar.activo = false;
  lugar.deletedAt = ahora;
  await lugar.save({ transaction: transaccion });

  await BloqueDisponibilidad.update(
    { activo: false, deletedAt: ahora },
    { where: { lugarId }, transaction: transaccion },
  );

  return lugar;
}
