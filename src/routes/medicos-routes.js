import { Router } from 'express';

import { autenticar } from '../middlewares/autenticacion.js';
import { autorizarRoles } from '../middlewares/autorizacion.js';
import {
  editarMedicoController,
  eliminarMedicoController,
  listarMedicosController,
  obtenerMedicoController,
} from '../controllers/medicos-controller.js';
import { crearMedicoController } from '../controllers/usuarios-controller.js';

export const medicosRoutes = Router();

medicosRoutes.use(autenticar);
medicosRoutes.post('/', autorizarRoles('admin'), crearMedicoController);
medicosRoutes.get('/', autorizarRoles('paciente', 'medico', 'admin'), listarMedicosController);
medicosRoutes.get('/:id', autorizarRoles('paciente', 'medico', 'admin'), obtenerMedicoController);
medicosRoutes.patch('/:id', autorizarRoles('medico', 'admin'), editarMedicoController);
medicosRoutes.delete('/:id', autorizarRoles('admin'), eliminarMedicoController);
