import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { logger } from '../config/logger.js';
import { sequelize, verificarConexion } from '../config/database.js';

const RAIZ = fileURLToPath(new URL('../..', import.meta.url));
const DIRECTORIO_DATABASE = path.join(RAIZ, 'database');
const DIRECTORIO_LEGACY = path.join(RAIZ, 'migrations');

function dividirSentencias(sql) {
  return sql
    .split(';')
    .map((sentencia) => sentencia.trim())
    .filter((sentencia) => sentencia.length > 0);
}

async function asegurarTablaMigraciones() {
  await sequelize.query(`
    CREATE TABLE IF NOT EXISTS migraciones_aplicadas (
      nombre VARCHAR(255) NOT NULL PRIMARY KEY,
      aplicada_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

async function obtenerAplicadas() {
  const [filas] = await sequelize.query('SELECT nombre FROM migraciones_aplicadas ORDER BY nombre');
  return new Set(filas.map((fila) => fila.nombre));
}

async function listarSql(directorio) {
  try {
    const entradas = await readdir(directorio, { withFileTypes: true });
    return entradas
      .filter((entrada) => entrada.isFile() && entrada.name.endsWith('.sql'))
      .map((entrada) => ({ nombre: entrada.name, ruta: path.join(directorio, entrada.name) }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre));
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

async function aplicarArchivo({ nombre, ruta }, aplicadas) {
  if (aplicadas.has(nombre)) {
    logger.info({ migracion: nombre }, 'Migración ya aplicada');
    return true;
  }

  const sql = await readFile(ruta, 'utf8');
  for (const sentencia of dividirSentencias(sql)) {
    await sequelize.query(sentencia);
  }
  await sequelize.query('INSERT INTO migraciones_aplicadas (nombre) VALUES (:nombre)', {
    replacements: { nombre },
  });
  aplicadas.add(nombre);
  logger.info({ migracion: nombre }, 'Migración aplicada');
  return true;
}

async function main() {
  if (!(await verificarConexion())) {
    logger.error('No se pudieron aplicar las migraciones');
    process.exitCode = 1;
    return;
  }

  try {
    await asegurarTablaMigraciones();
    const aplicadas = await obtenerAplicadas();
    const archivosDatabase = await listarSql(DIRECTORIO_DATABASE);
    const archivosLegacy = archivosDatabase.length === 0 ? await listarSql(DIRECTORIO_LEGACY) : [];
    const archivos = [...archivosDatabase, ...archivosLegacy];

    if (archivos.length === 0) {
      logger.warn('No se encontraron archivos SQL para migrar');
      return;
    }

    for (const archivo of archivos) {
      try {
        await aplicarArchivo(archivo, aplicadas);
      } catch (error) {
        const codigo = error.original?.code ?? error.code ?? error.name;
        logger.error({ migracion: archivo.nombre, codigo }, 'No se pudo aplicar la migración');
        process.exitCode = 1;
        return;
      }
    }

    logger.info('Migraciones finalizadas');
  } catch (error) {
    const codigo = error.original?.code ?? error.code ?? error.name;
    logger.error({ codigo }, 'No se pudo preparar la ejecución de migraciones');
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

await main();
