function fechaIso(valor) {
  return valor ? new Date(valor).toISOString() : null;
}

export function serializarUsuarioAdmin(usuario) {
  return {
    id: usuario.id,
    nombre: usuario.nombre,
    email: usuario.email,
    rol: usuario.rol,
    activo: Boolean(usuario.activo),
    deletedAt: fechaIso(usuario.deletedAt),
    medicoId: usuario.perfilMedico?.id ?? null,
    createdAt: fechaIso(usuario.createdAt),
    updatedAt: fechaIso(usuario.updatedAt),
  };
}

export function serializarMedicoPerfil(medico) {
  return {
    id: medico.id,
    usuarioId: medico.usuarioId,
    especialidad: medico.especialidad,
    matricula: medico.matricula,
    activo: Boolean(medico.activo),
    deletedAt: fechaIso(medico.deletedAt),
    usuario: medico.usuario
      ? {
        id: medico.usuario.id,
        nombre: medico.usuario.nombre,
        email: medico.usuario.email,
        rol: medico.usuario.rol,
        activo: Boolean(medico.usuario.activo),
        deletedAt: fechaIso(medico.usuario.deletedAt),
      }
      : null,
    createdAt: fechaIso(medico.createdAt),
    updatedAt: fechaIso(medico.updatedAt),
  };
}
