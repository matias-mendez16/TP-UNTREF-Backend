import { Router } from 'express';

import { autenticar } from '../middlewares/autenticacion.js';
import { autorizarRoles } from '../middlewares/autorizacion.js';
import {
  crearMedicoController,
  crearUsuarioController,
  editarUsuarioController,
  eliminarUsuarioController,
  listarUsuariosController,
  obtenerUsuarioController,
} from '../controllers/usuarios-controller.js';

export const usuariosRoutes = Router();

usuariosRoutes.use(autenticar);
usuariosRoutes.use(autorizarRoles('admin'));
usuariosRoutes.post('/medicos', crearMedicoController);
usuariosRoutes.get('/', listarUsuariosController);
usuariosRoutes.post('/', crearUsuarioController);
usuariosRoutes.get('/:id', obtenerUsuarioController);
usuariosRoutes.patch('/:id', editarUsuarioController);
usuariosRoutes.delete('/:id', eliminarUsuarioController);
