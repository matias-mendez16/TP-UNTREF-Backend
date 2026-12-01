START TRANSACTION;

INSERT INTO usuarios (id, nombre, email, password_hash, rol, activo, deleted_at)
VALUES
  (1, 'Martín Alejandro Gómez', 'admin1@email.com', '$2b$10$qekeaUTvgcKci12xttF1/.6g8/cjimZDLg2jo9pSE1td19vlBq8Ta', 'admin', TRUE, NULL),
  (2, 'Laura Beatriz Fernández', 'admin2@email.com', '$2b$10$qekeaUTvgcKci12xttF1/.6g8/cjimZDLg2jo9pSE1td19vlBq8Ta', 'admin', TRUE, NULL),
  (3, 'Diego Hernán Rodríguez', 'admin3@email.com', '$2b$10$qekeaUTvgcKci12xttF1/.6g8/cjimZDLg2jo9pSE1td19vlBq8Ta', 'admin', TRUE, NULL),
  (4, 'Carolina Susana Martínez', 'admin4@email.com', '$2b$10$qekeaUTvgcKci12xttF1/.6g8/cjimZDLg2jo9pSE1td19vlBq8Ta', 'admin', TRUE, NULL),
  (5, 'Pablo Andrés López', 'admin5@email.com', '$2b$10$qekeaUTvgcKci12xttF1/.6g8/cjimZDLg2jo9pSE1td19vlBq8Ta', 'admin', TRUE, NULL),
  (6, 'Ana María Pérez', 'medico1@email.com', '$2b$10$Kiy.3XSWDDutRyfzY1On0ORAGOmD3gmpXAXN6StEmyYpR13eWVsnq', 'medico', TRUE, NULL),
  (7, 'Juan Carlos Sánchez', 'medico2@email.com', '$2b$10$Kiy.3XSWDDutRyfzY1On0ORAGOmD3gmpXAXN6StEmyYpR13eWVsnq', 'medico', TRUE, NULL),
  (8, 'Lucía Fernanda Torres', 'medico3@email.com', '$2b$10$Kiy.3XSWDDutRyfzY1On0ORAGOmD3gmpXAXN6StEmyYpR13eWVsnq', 'medico', TRUE, NULL),
  (9, 'Roberto Miguel Díaz', 'medico4@email.com', '$2b$10$Kiy.3XSWDDutRyfzY1On0ORAGOmD3gmpXAXN6StEmyYpR13eWVsnq', 'medico', TRUE, NULL),
  (10, 'Silvia Elena Romero', 'medico5@email.com', '$2b$10$Kiy.3XSWDDutRyfzY1On0ORAGOmD3gmpXAXN6StEmyYpR13eWVsnq', 'medico', TRUE, NULL),
  (11, 'Sofía Belén Acosta', 'paciente1@email.com', '$2b$10$doNRCnUTNas6PfAMfuZR/e20GoUTnb1/1dbKVQpMMLemU71ge2QTS', 'paciente', TRUE, NULL),
  (12, 'Nicolás Ezequiel Benítez', 'paciente2@email.com', '$2b$10$doNRCnUTNas6PfAMfuZR/e20GoUTnb1/1dbKVQpMMLemU71ge2QTS', 'paciente', TRUE, NULL),
  (13, 'Valentina Rocío Cardozo', 'paciente3@email.com', '$2b$10$doNRCnUTNas6PfAMfuZR/e20GoUTnb1/1dbKVQpMMLemU71ge2QTS', 'paciente', TRUE, NULL),
  (14, 'Matías Sebastián Domínguez', 'paciente4@email.com', '$2b$10$doNRCnUTNas6PfAMfuZR/e20GoUTnb1/1dbKVQpMMLemU71ge2QTS', 'paciente', TRUE, NULL),
  (15, 'Camila Agustina Herrera', 'paciente5@email.com', '$2b$10$doNRCnUTNas6PfAMfuZR/e20GoUTnb1/1dbKVQpMMLemU71ge2QTS', 'paciente', TRUE, NULL)
ON DUPLICATE KEY UPDATE
  nombre = VALUES(nombre),
  password_hash = VALUES(password_hash),
  rol = VALUES(rol),
  activo = VALUES(activo),
  deleted_at = VALUES(deleted_at);

INSERT INTO medicos (id, usuario_id, especialidad, matricula, activo, deleted_at)
VALUES
  (1, 6, 'Clínica Médica', 'MP-1001', TRUE, NULL),
  (2, 7, 'Cardiología', 'MP-1002', TRUE, NULL),
  (3, 8, 'Pediatría', 'MP-1003', TRUE, NULL),
  (4, 9, 'Traumatología', 'MP-1004', TRUE, NULL),
  (5, 10, 'Dermatología', 'MP-1005', TRUE, NULL)
ON DUPLICATE KEY UPDATE
  usuario_id = VALUES(usuario_id),
  especialidad = VALUES(especialidad),
  matricula = VALUES(matricula),
  activo = VALUES(activo),
  deleted_at = VALUES(deleted_at);

INSERT INTO lugares_atencion (id, medico_id, nombre, direccion, activo, deleted_at)
VALUES
  (1, 1, 'Consultorio Centro', 'Av. San Martín 245, Guaminí', TRUE, NULL),
  (2, 1, 'Consultorio Norte', 'Sarmiento 780, Guaminí', TRUE, NULL),
  (3, 2, 'Clínica Guaminí', 'Belgrano 120, Guaminí', TRUE, NULL),
  (4, 2, 'Centro Médico del Lago', 'Rivadavia 560, Guaminí', TRUE, NULL),
  (5, 3, 'Consultorio Norte Pediatría', 'Sarmiento 780, Guaminí', TRUE, NULL),
  (6, 3, 'Consultorio Centro Pediatría', 'Av. San Martín 245, Guaminí', TRUE, NULL),
  (7, 4, 'Centro Médico del Lago', 'Rivadavia 560, Guaminí', TRUE, NULL),
  (8, 4, 'Consultorio Sur Trauma', 'Alsina 310, Guaminí', TRUE, NULL),
  (9, 5, 'Consultorio Sur', 'Alsina 310, Guaminí', TRUE, NULL),
  (10, 5, 'Clínica Guaminí Derma', 'Belgrano 120, Guaminí', TRUE, NULL)
ON DUPLICATE KEY UPDATE
  medico_id = VALUES(medico_id),
  nombre = VALUES(nombre),
  direccion = VALUES(direccion),
  activo = VALUES(activo),
  deleted_at = VALUES(deleted_at);

INSERT INTO bloques_disponibilidad (id, medico_id, lugar_id, dia_semana, hora_inicio, hora_fin, duracion_minutos, activo, deleted_at)
VALUES
  (1, 1, 1, 1, '09:00:00', '12:00:00', 30, TRUE, NULL),
  (2, 1, 2, 1, '14:00:00', '17:00:00', 30, TRUE, NULL),
  (3, 1, 1, 2, '09:00:00', '12:00:00', 30, TRUE, NULL),
  (4, 1, 2, 2, '14:00:00', '17:00:00', 30, TRUE, NULL),
  (5, 1, 1, 3, '09:00:00', '12:00:00', 30, TRUE, NULL),
  (6, 1, 2, 3, '14:00:00', '17:00:00', 30, TRUE, NULL),
  (7, 1, 1, 4, '09:00:00', '12:00:00', 30, TRUE, NULL),
  (8, 1, 2, 4, '14:00:00', '17:00:00', 30, TRUE, NULL),
  (9, 1, 1, 5, '09:00:00', '12:00:00', 30, TRUE, NULL),
  (10, 1, 2, 5, '14:00:00', '17:00:00', 30, TRUE, NULL),
  (11, 2, 3, 1, '08:00:00', '12:00:00', 30, TRUE, NULL),
  (12, 2, 4, 1, '15:00:00', '18:00:00', 30, TRUE, NULL),
  (13, 2, 3, 2, '08:00:00', '12:00:00', 30, TRUE, NULL),
  (14, 2, 4, 2, '15:00:00', '18:00:00', 30, TRUE, NULL),
  (15, 2, 3, 3, '08:00:00', '12:00:00', 30, TRUE, NULL),
  (16, 2, 4, 3, '15:00:00', '18:00:00', 30, TRUE, NULL),
  (17, 2, 3, 4, '08:00:00', '12:00:00', 30, TRUE, NULL),
  (18, 2, 4, 4, '15:00:00', '18:00:00', 30, TRUE, NULL),
  (19, 2, 3, 5, '08:00:00', '12:00:00', 30, TRUE, NULL),
  (20, 2, 4, 5, '15:00:00', '18:00:00', 30, TRUE, NULL),
  (21, 3, 5, 1, '08:00:00', '11:00:00', 20, TRUE, NULL),
  (22, 3, 6, 1, '13:00:00', '16:00:00', 20, TRUE, NULL),
  (23, 3, 5, 2, '08:00:00', '11:00:00', 20, TRUE, NULL),
  (24, 3, 6, 2, '13:00:00', '16:00:00', 20, TRUE, NULL),
  (25, 3, 5, 3, '08:00:00', '11:00:00', 20, TRUE, NULL),
  (26, 3, 6, 3, '13:00:00', '16:00:00', 20, TRUE, NULL),
  (27, 3, 5, 4, '08:00:00', '11:00:00', 20, TRUE, NULL),
  (28, 3, 6, 4, '13:00:00', '16:00:00', 20, TRUE, NULL),
  (29, 3, 5, 5, '08:00:00', '11:00:00', 20, TRUE, NULL),
  (30, 3, 6, 5, '13:00:00', '16:00:00', 20, TRUE, NULL),
  (31, 4, 7, 1, '09:00:00', '12:00:00', 30, TRUE, NULL),
  (32, 4, 8, 1, '14:00:00', '17:00:00', 30, TRUE, NULL),
  (33, 4, 7, 2, '09:00:00', '12:00:00', 30, TRUE, NULL),
  (34, 4, 8, 2, '14:00:00', '17:00:00', 30, TRUE, NULL),
  (35, 4, 7, 3, '09:00:00', '12:00:00', 30, TRUE, NULL),
  (36, 4, 8, 3, '14:00:00', '17:00:00', 30, TRUE, NULL),
  (37, 4, 7, 4, '09:00:00', '12:00:00', 30, TRUE, NULL),
  (38, 4, 8, 4, '14:00:00', '17:00:00', 30, TRUE, NULL),
  (39, 4, 7, 5, '09:00:00', '12:00:00', 30, TRUE, NULL),
  (40, 4, 8, 5, '14:00:00', '17:00:00', 30, TRUE, NULL),
  (41, 5, 9, 1, '09:00:00', '12:00:00', 30, TRUE, NULL),
  (42, 5, 10, 1, '14:00:00', '17:00:00', 30, TRUE, NULL),
  (43, 5, 9, 2, '09:00:00', '12:00:00', 30, TRUE, NULL),
  (44, 5, 10, 2, '14:00:00', '17:00:00', 30, TRUE, NULL),
  (45, 5, 9, 3, '09:00:00', '12:00:00', 30, TRUE, NULL),
  (46, 5, 10, 3, '14:00:00', '17:00:00', 30, TRUE, NULL),
  (47, 5, 9, 4, '09:00:00', '12:00:00', 30, TRUE, NULL),
  (48, 5, 10, 4, '14:00:00', '17:00:00', 30, TRUE, NULL),
  (49, 5, 9, 5, '09:00:00', '12:00:00', 30, TRUE, NULL),
  (50, 5, 10, 5, '14:00:00', '17:00:00', 30, TRUE, NULL)
ON DUPLICATE KEY UPDATE
  medico_id = VALUES(medico_id),
  lugar_id = VALUES(lugar_id),
  dia_semana = VALUES(dia_semana),
  hora_inicio = VALUES(hora_inicio),
  hora_fin = VALUES(hora_fin),
  duracion_minutos = VALUES(duracion_minutos),
  activo = VALUES(activo),
  deleted_at = VALUES(deleted_at);

INSERT INTO turnos (id, medico_id, paciente_id, bloque_id, lugar_id, fecha, hora_inicio, hora_fin, estado, cancelado_por_rol, cancelado_en, deleted_at)
VALUES
  (1, 1, 11, 1, 1, '2030-06-03', '09:00:00', '09:30:00', 'reservado', NULL, NULL, NULL),
  (2, 2, 12, 13, 3, '2030-06-04', '08:00:00', '08:30:00', 'reservado', NULL, NULL, NULL)
ON DUPLICATE KEY UPDATE
  medico_id = VALUES(medico_id),
  paciente_id = VALUES(paciente_id),
  bloque_id = VALUES(bloque_id),
  lugar_id = VALUES(lugar_id),
  fecha = VALUES(fecha),
  hora_inicio = VALUES(hora_inicio),
  hora_fin = VALUES(hora_fin),
  estado = VALUES(estado),
  cancelado_por_rol = VALUES(cancelado_por_rol),
  cancelado_en = VALUES(cancelado_en),
  deleted_at = VALUES(deleted_at);

COMMIT;
