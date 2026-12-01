import { logger } from '../config/logger.js';
import { iniciarTransaccion, sequelize, verificarConexion } from '../config/database.js';
import {
  BloqueDisponibilidad,
  LugarAtencion,
  Medico,
  Turno,
  Usuario,
} from '../models/index.js';
import { hashearPassword } from '../services/password-service.js';

const ADMINS = [
  { nombre: 'Martín Alejandro Gómez', email: 'admin1@email.com' },
  { nombre: 'Laura Beatriz Fernández', email: 'admin2@email.com' },
  { nombre: 'Diego Hernán Rodríguez', email: 'admin3@email.com' },
  { nombre: 'Carolina Susana Martínez', email: 'admin4@email.com' },
  { nombre: 'Pablo Andrés López', email: 'admin5@email.com' },
];

const DIAS_HABILES = [1, 2, 3, 4, 5];

const MEDICOS = [
  {
    nombre: 'Ana María Pérez', email: 'medico1@email.com', especialidad: 'Clínica Médica', matricula: 'MP-1001',
    lugares: [
      { nombre: 'Consultorio Centro', direccion: 'Av. San Martín 245, Guaminí' },
      { nombre: 'Consultorio Norte', direccion: 'Sarmiento 780, Guaminí' },
    ],
    bloques: DIAS_HABILES.flatMap((diaSemana) => ([
      { lugarIndex: 0, diaSemana, horaInicio: '09:00', horaFin: '12:00', duracionMinutos: 30 },
      { lugarIndex: 1, diaSemana, horaInicio: '14:00', horaFin: '17:00', duracionMinutos: 30 },
    ])),
  },
  {
    nombre: 'Juan Carlos Sánchez', email: 'medico2@email.com', especialidad: 'Cardiología', matricula: 'MP-1002',
    lugares: [
      { nombre: 'Clínica Guaminí', direccion: 'Belgrano 120, Guaminí' },
      { nombre: 'Centro Médico del Lago', direccion: 'Rivadavia 560, Guaminí' },
    ],
    bloques: DIAS_HABILES.flatMap((diaSemana) => ([
      { lugarIndex: 0, diaSemana, horaInicio: '08:00', horaFin: '12:00', duracionMinutos: 30 },
      { lugarIndex: 1, diaSemana, horaInicio: '15:00', horaFin: '18:00', duracionMinutos: 30 },
    ])),
  },
  {
    nombre: 'Lucía Fernanda Torres', email: 'medico3@email.com', especialidad: 'Pediatría', matricula: 'MP-1003',
    lugares: [
      { nombre: 'Consultorio Norte Pediatría', direccion: 'Sarmiento 780, Guaminí' },
      { nombre: 'Consultorio Centro Pediatría', direccion: 'Av. San Martín 245, Guaminí' },
    ],
    bloques: DIAS_HABILES.flatMap((diaSemana) => ([
      { lugarIndex: 0, diaSemana, horaInicio: '08:00', horaFin: '11:00', duracionMinutos: 20 },
      { lugarIndex: 1, diaSemana, horaInicio: '13:00', horaFin: '16:00', duracionMinutos: 20 },
    ])),
  },
  {
    nombre: 'Roberto Miguel Díaz', email: 'medico4@email.com', especialidad: 'Traumatología', matricula: 'MP-1004',
    lugares: [
      { nombre: 'Centro Médico del Lago', direccion: 'Rivadavia 560, Guaminí' },
      { nombre: 'Consultorio Sur Trauma', direccion: 'Alsina 310, Guaminí' },
    ],
    bloques: DIAS_HABILES.flatMap((diaSemana) => ([
      { lugarIndex: 0, diaSemana, horaInicio: '09:00', horaFin: '12:00', duracionMinutos: 30 },
      { lugarIndex: 1, diaSemana, horaInicio: '14:00', horaFin: '17:00', duracionMinutos: 30 },
    ])),
  },
  {
    nombre: 'Silvia Elena Romero', email: 'medico5@email.com', especialidad: 'Dermatología', matricula: 'MP-1005',
    lugares: [
      { nombre: 'Consultorio Sur', direccion: 'Alsina 310, Guaminí' },
      { nombre: 'Clínica Guaminí Derma', direccion: 'Belgrano 120, Guaminí' },
    ],
    bloques: DIAS_HABILES.flatMap((diaSemana) => ([
      { lugarIndex: 0, diaSemana, horaInicio: '09:00', horaFin: '12:00', duracionMinutos: 30 },
      { lugarIndex: 1, diaSemana, horaInicio: '14:00', horaFin: '17:00', duracionMinutos: 30 },
    ])),
  },
];

const PACIENTES = [
  { nombre: 'Sofía Belén Acosta', email: 'paciente1@email.com' },
  { nombre: 'Nicolás Ezequiel Benítez', email: 'paciente2@email.com' },
  { nombre: 'Valentina Rocío Cardozo', email: 'paciente3@email.com' },
  { nombre: 'Matías Sebastián Domínguez', email: 'paciente4@email.com' },
  { nombre: 'Camila Agustina Herrera', email: 'paciente5@email.com' },
];

async function asegurarUsuario({ nombre, email }, rol, passwordHash, transaccion) {
  const existente = await Usuario.findOne({ where: { email }, transaction: transaccion });
  if (existente) {
    await existente.update({
      nombre,
      email,
      passwordHash,
      rol,
      activo: true,
      deletedAt: null,
    }, { transaction: transaccion });
    return existente;
  }
  return Usuario.create({
    nombre,
    email,
    passwordHash,
    rol,
    activo: true,
    deletedAt: null,
  }, { transaction: transaccion });
}

async function asegurarMedico(usuario, datos, transaccion) {
  const existente = await Medico.findOne({
    where: { usuarioId: usuario.id },
    transaction: transaccion,
  });
  if (existente) {
    await existente.update({
      especialidad: datos.especialidad,
      matricula: datos.matricula,
      activo: true,
      deletedAt: null,
    }, { transaction: transaccion });
    return existente;
  }
  return Medico.create({
    usuarioId: usuario.id,
    especialidad: datos.especialidad,
    matricula: datos.matricula,
    activo: true,
    deletedAt: null,
  }, { transaction: transaccion });
}

async function asegurarLugar(medicoId, datos, transaccion) {
  const existente = await LugarAtencion.findOne({
    where: { medicoId, nombre: datos.nombre },
    transaction: transaccion,
  });
  if (existente) {
    await existente.update({
      direccion: datos.direccion,
      activo: true,
      deletedAt: null,
    }, { transaction: transaccion });
    return existente;
  }
  return LugarAtencion.create({
    medicoId,
    nombre: datos.nombre,
    direccion: datos.direccion,
    activo: true,
    deletedAt: null,
  }, { transaction: transaccion });
}

async function asegurarBloque(medicoId, lugarId, datos, transaccion) {
  const existente = await BloqueDisponibilidad.findOne({
    where: {
      medicoId,
      diaSemana: datos.diaSemana,
      horaInicio: datos.horaInicio,
    },
    transaction: transaccion,
  });
  if (existente) {
    await existente.update({
      lugarId,
      horaFin: datos.horaFin,
      duracionMinutos: datos.duracionMinutos,
      activo: true,
      deletedAt: null,
    }, { transaction: transaccion });
    return existente;
  }
  return BloqueDisponibilidad.create({
    medicoId,
    lugarId,
    diaSemana: datos.diaSemana,
    horaInicio: datos.horaInicio,
    horaFin: datos.horaFin,
    duracionMinutos: datos.duracionMinutos,
    activo: true,
    deletedAt: null,
  }, { transaction: transaccion });
}

async function asegurarTurno({ medico, lugar, bloque, paciente, fecha, horaInicio, horaFin }, transaccion) {
  const existente = await Turno.findOne({
    where: {
      medicoId: medico.id,
      fecha,
      horaInicio,
      estado: 'reservado',
    },
    transaction: transaccion,
  });
  if (existente) {
    return existente;
  }
  return Turno.create({
    medicoId: medico.id,
    pacienteId: paciente.id,
    bloqueId: bloque.id,
    lugarId: lugar.id,
    fecha,
    horaInicio,
    horaFin,
    estado: 'reservado',
    canceladoPorRol: null,
    canceladoEn: null,
    deletedAt: null,
  }, { transaction: transaccion });
}

async function main() {
  if (!(await verificarConexion())) {
    logger.error('No se pudo ejecutar el seed');
    process.exitCode = 1;
    return;
  }

  const transaccion = await iniciarTransaccion();
  try {
    const hashAdmin = await hashearPassword('Admin123');
    const hashMedico = await hashearPassword('Medico123');
    const hashPaciente = await hashearPassword('Paciente123');

    for (const admin of ADMINS) {
      await asegurarUsuario(admin, 'admin', hashAdmin, transaccion);
    }

    const pacientesCreados = [];
    for (const paciente of PACIENTES) {
      const usuario = await asegurarUsuario(paciente, 'paciente', hashPaciente, transaccion);
      pacientesCreados.push(usuario);
    }

    const medicosCreados = [];
    let totalLugares = 0;
    let totalBloques = 0;
    for (const datos of MEDICOS) {
      const usuario = await asegurarUsuario(datos, 'medico', hashMedico, transaccion);
      const medico = await asegurarMedico(usuario, datos, transaccion);
      const lugares = [];
      for (const lugarDatos of datos.lugares) {
        lugares.push(await asegurarLugar(medico.id, lugarDatos, transaccion));
        totalLugares += 1;
      }
      const bloques = [];
      for (const bloqueDatos of datos.bloques) {
        const lugar = lugares[bloqueDatos.lugarIndex];
        bloques.push(await asegurarBloque(medico.id, lugar.id, bloqueDatos, transaccion));
        totalBloques += 1;
      }
      medicosCreados.push({ medico, lugares, bloques });
    }

    await asegurarTurno({
      medico: medicosCreados[0].medico,
      lugar: medicosCreados[0].lugares[0],
      bloque: medicosCreados[0].bloques[0],
      paciente: pacientesCreados[0],
      fecha: '2030-06-03',
      horaInicio: '09:00',
      horaFin: '09:30',
    }, transaccion);
    await asegurarTurno({
      medico: medicosCreados[1].medico,
      lugar: medicosCreados[1].lugares[0],
      bloque: medicosCreados[1].bloques[0],
      paciente: pacientesCreados[1],
      fecha: '2030-06-04',
      horaInicio: '08:00',
      horaFin: '08:30',
    }, transaccion);

    await transaccion.commit();
    logger.info({
      admins: ADMINS.length,
      medicos: MEDICOS.length,
      pacientes: PACIENTES.length,
      lugares: totalLugares,
      bloques: totalBloques,
      turnos: 2,
    }, 'Seed de datos de demostración finalizado');
  } catch (error) {
    await transaccion.rollback();
    const codigo = error.original?.code ?? error.code ?? error.name;
    logger.error({ codigo }, 'No se pudo ejecutar el seed de demostración');
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

await main();
