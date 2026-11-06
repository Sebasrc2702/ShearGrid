import { pool } from '../config/db';

export interface OpcionSistema {
  id: number;
  id_modulo: number;
  nombre: string;
  ruta: string;
  activo?: boolean;
}

export interface ModuloSistema {
  id: number;
  nombre: string;
  codigo: string;
  orden: number;
  opciones: OpcionSistema[];
}

export class ModuloModel {
  /**
   * Obtiene todos los módulos con sus opciones asociadas activas desde PostgreSQL,
   * ordenados por el campo 'orden'. Si se proporciona 'id_rol', filtra estrictamente
   * por los permisos RBAC (roles_opcion_permisos.puede_consultar = true).
   */
  static async findAllWithOpciones(includeInactive = false, id_rol?: number): Promise<ModuloSistema[]> {
    let query: string;
    let params: any[] = [];

    if (id_rol) {
      // Filtrado por rol específico: solo opciones activas donde el rol tenga puede_consultar = true
      query = `
        SELECT 
          m.id AS modulo_id,
          m.nombre AS modulo_nombre,
          m.codigo AS modulo_codigo,
          m.orden AS modulo_orden,
          o.id AS opcion_id,
          o.nombre AS opcion_nombre,
          o.ruta AS opcion_ruta,
          COALESCE(o.activo, true) AS opcion_activo,
          rop.puede_consultar,
          rop.puede_crear,
          rop.puede_editar
        FROM modulos m
        INNER JOIN opciones o ON m.id = o.id_modulo ${includeInactive ? '' : 'AND COALESCE(o.activo, true) = true'}
        INNER JOIN roles_opcion_permisos rop ON o.id = rop.id_opcion AND rop.id_rol = $1
        WHERE COALESCE(m.activo, true) = true
          ${includeInactive ? '' : 'AND rop.puede_consultar = true'}
        ORDER BY m.orden ASC, o.id ASC;
      `;
      params = [id_rol];
    } else {
      // Consulta general o para superadmin
      query = `
        SELECT 
          m.id AS modulo_id,
          m.nombre AS modulo_nombre,
          m.codigo AS modulo_codigo,
          m.orden AS modulo_orden,
          o.id AS opcion_id,
          o.nombre AS opcion_nombre,
          o.ruta AS opcion_ruta,
          COALESCE(o.activo, true) AS opcion_activo
        FROM modulos m
        LEFT JOIN opciones o ON m.id = o.id_modulo ${includeInactive ? '' : 'AND COALESCE(o.activo, true) = true'}
        WHERE COALESCE(m.activo, true) = true
        ORDER BY m.orden ASC, o.id ASC;
      `;
    }

    const { rows } = await pool.query(query, params);

    const modulosMap = new Map<number, ModuloSistema>();

    for (const row of rows) {
      if (!modulosMap.has(row.modulo_id)) {
        modulosMap.set(row.modulo_id, {
          id: row.modulo_id,
          nombre: row.modulo_nombre,
          codigo: row.modulo_codigo,
          orden: row.modulo_orden,
          opciones: [],
        });
      }

      if (row.opcion_id) {
        modulosMap.get(row.modulo_id)!.opciones.push({
          id: row.opcion_id,
          id_modulo: row.modulo_id,
          nombre: row.opcion_nombre,
          ruta: row.opcion_ruta,
          activo: row.opcion_activo,
        });
      }
    }

    // Filtrar módulos que no contengan opciones visibles para ese rol
    return Array.from(modulosMap.values()).filter((m) => m.opciones.length > 0);
  }
}
