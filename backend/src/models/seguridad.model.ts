import { pool } from '../config/db';
import { hashPassword } from '../utils/hash';

export interface Usuario {
  id: string;
  nombre: string;
  nombre_completo?: string;
  email: string;
  correo?: string;
  telefono?: string | null;
  id_rol: number;
  rol?: string;
  rol_nombre?: string;
  tenant_id?: string | null;
  sede_id?: string | null;
  sede_nombre?: string | null;
  estado: string;
  google_calendar_connected?: boolean;
  tipo_comision?: string;
  porcentaje_barbero?: number;
  porcentaje_negocio?: number;
  alquiler_silla_fijo?: number;
  created_at: string;
}

export interface RolPermiso {
  id_rol: number;
  rol_nombre: string;
  id_modulo: number;
  modulo_nombre: string;
  modulo_codigo?: string;
  id_opcion: number;
  opcion_nombre: string;
  opcion_ruta?: string;
  asignado: boolean;
  modulo_asignado?: boolean;
  puede_crear: boolean;
  puede_editar: boolean;
  puede_consultar: boolean;
  puede_eliminar?: boolean;
}

export interface Rol {
  id: number;
  nombre: string;
  descripcion?: string;
  estado: string;
}

export interface OpcionDetalle {
  id: number;
  id_modulo: number;
  modulo_nombre: string;
  nombre: string;
  ruta: string;
  activo: boolean;
}

export class SeguridadModel {
  /**
   * Obtiene la lista de usuarios con su rol correspondiente.
   */
  static async getUsuarios(tenantId?: string | null): Promise<Usuario[]> {
    const query = `
      SELECT 
        u.id::text AS id,
        u.nombre_completo AS nombre,
        u.correo AS email,
        u.telefono,
        u.id_rol,
        UPPER(COALESCE(r.nombre, u.rol::text, 'BARBER')) AS rol,
        UPPER(COALESCE(r.nombre, u.rol::text, 'BARBER')) AS rol_nombre,
        u.tenant_id,
        u.sede_id::text AS sede_id,
        s.nombre AS sede_nombre,
        LOWER(u.estado) AS estado,
        COALESCE(u.google_calendar_connected, false) AS google_calendar_connected,
        COALESCE(u.tipo_comision, 'PORCENTAJE') AS tipo_comision,
        COALESCE(u.porcentaje_barbero, 60.00)::float AS porcentaje_barbero,
        COALESCE(u.porcentaje_negocio, 40.00)::float AS porcentaje_negocio,
        COALESCE(u.alquiler_silla_fijo, 0)::float AS alquiler_silla_fijo,
        u.created_at::text AS created_at
      FROM usuarios u
      LEFT JOIN roles r ON u.id_rol = r.id
      LEFT JOIN sedes s ON u.sede_id = s.id
      WHERE ($1::uuid IS NULL OR u.tenant_id = $1::uuid)
        AND UPPER(COALESCE(u.rol::text, '')) <> 'SUPERADMIN'
        AND UPPER(COALESCE(r.nombre, '')) <> 'SUPERADMIN'
        AND COALESCE(u.id_rol, 0) <> 1
      ORDER BY u.created_at DESC;
    `;
    const result = await pool.query(query, [tenantId || null]);
    return result.rows;
  }

  /**
   * Obtiene un usuario por ID (UUID o texto).
   */
  static async getUsuarioById(id: string | number): Promise<Usuario | null> {
    const query = `
      SELECT 
        u.id::text AS id,
        u.tenant_id::text AS tenant_id,
        u.sede_id::text AS sede_id,
        s.nombre AS sede_nombre,
        u.nombre_completo AS nombre,
        u.correo AS email,
        u.telefono,
        u.id_rol,
        UPPER(COALESCE(r.nombre, u.rol::text, 'BARBER')) AS rol,
        UPPER(COALESCE(r.nombre, u.rol::text, 'BARBER')) AS rol_nombre,
        LOWER(u.estado) AS estado,
        COALESCE(u.google_calendar_connected, false) AS google_calendar_connected,
        COALESCE(u.tipo_comision, 'PORCENTAJE') AS tipo_comision,
        COALESCE(u.porcentaje_barbero, 60.00)::float AS porcentaje_barbero,
        COALESCE(u.porcentaje_negocio, 40.00)::float AS porcentaje_negocio,
        COALESCE(u.alquiler_silla_fijo, 0)::float AS alquiler_silla_fijo,
        u.created_at::text AS created_at
      FROM usuarios u
      LEFT JOIN roles r ON u.id_rol = r.id
      LEFT JOIN sedes s ON u.sede_id = s.id
      WHERE u.id::text = $1::text;
    `;
    const result = await pool.query(query, [String(id)]);
    return result.rows[0] || null;
  }

  /**
   * Obtiene un usuario con su contrasena_hash por correo (para autenticación).
   */
  static async getUsuarioByEmail(email: string): Promise<any | null> {
    const query = `
      SELECT 
        u.id::text AS id,
        u.tenant_id::text AS tenant_id,
        u.nombre_completo AS nombre,
        u.correo AS email,
        u.telefono,
        u.contrasena_hash AS password_hash,
        u.id_rol,
        UPPER(COALESCE(r.nombre, u.rol::text, 'BARBER')) AS rol,
        UPPER(COALESCE(r.nombre, u.rol::text, 'BARBER')) AS rol_nombre,
        LOWER(u.estado) AS estado,
        u.created_at::text AS created_at
      FROM usuarios u
      LEFT JOIN roles r ON u.id_rol = r.id
      WHERE LOWER(u.correo) = LOWER($1);
    `;
    const result = await pool.query(query, [email.trim()]);
    return result.rows[0] || null;
  }

  /**
   * Registra un nuevo usuario en la tabla usuarios de ShearGrid.
   */
  static async createUsuario(data: {
    nombre: string;
    email: string;
    telefono?: string | null;
    password: string;
    id_rol?: number;
    rol?: string;
    tenant_id?: string | null;
    estado?: string;
    tipo_comision?: string;
    porcentaje_barbero?: number;
    porcentaje_negocio?: number;
    alquiler_silla_fijo?: number;
  }): Promise<Usuario> {
    // Se guarda sin espacios al inicio o al final, igual que la compara el inicio de sesión
    const hashedPassword = hashPassword(data.password.trim());
    const rolId = data.id_rol || (data.rol === 'SUPERADMIN' ? 1 : (data.rol === 'OWNER' ? 2 : 3));
    const estado = (data.estado || 'ACTIVO').toUpperCase();

    let rolCodigo = data.rol || 'BARBER';
    if (rolId === 1) rolCodigo = 'SUPERADMIN';
    else if (rolId === 2) rolCodigo = 'OWNER';
    else if (rolId === 3) rolCodigo = 'BARBER';

    // SUPERADMIN no pertenece a ninguna barbería; OWNER/ADMIN y BARBER pueden crearse con o sin barbería asignada (barbero independiente o autoregistro).
    const tenantId = rolCodigo === 'SUPERADMIN' ? null : (data.tenant_id || null);
    const telefonoClean = data.telefono && data.telefono.trim() ? data.telefono.trim() : null;
    const tipoComision = data.tipo_comision || 'PORCENTAJE';
    const porcentajeBarbero = data.porcentaje_barbero !== undefined ? Number(data.porcentaje_barbero) : 60.0;
    const porcentajeNegocio = data.porcentaje_negocio !== undefined ? Number(data.porcentaje_negocio) : (100 - porcentajeBarbero);
    const alquilerSillaFijo = data.alquiler_silla_fijo !== undefined ? Number(data.alquiler_silla_fijo) : 0.0;

    const query = `
      INSERT INTO usuarios (
        nombre_completo,
        correo,
        telefono,
        contrasena_hash,
        id_rol,
        rol,
        estado,
        tenant_id,
        tipo_comision,
        porcentaje_barbero,
        porcentaje_negocio,
        alquiler_silla_fijo
      )
      VALUES ($1, $2, $3, $4, $5::integer, $6, $7, $8, $9, $10, $11, $12)
      RETURNING id::text AS id;
    `;
    const values = [
      data.nombre.trim(),
      data.email.trim().toLowerCase(),
      telefonoClean,
      hashedPassword,
      rolId ? Number(rolId) : 3,
      rolCodigo,
      estado,
      tenantId,
      tipoComision,
      porcentajeBarbero,
      porcentajeNegocio,
      alquilerSillaFijo,
    ];
    const result = await pool.query(query, values);
    const createdId = result.rows[0].id;

    return (await this.getUsuarioById(createdId))!;
  }

  /**
   * Actualiza los datos de un usuario en PostgreSQL.
   */
  static async updateUsuario(
    id: string | number,
    data: {
      nombre?: string;
      email?: string;
      telefono?: string | null;
      password?: string;
      id_rol?: number;
      estado?: string;
      new_tenant_id?: string | null;
      tipo_comision?: string;
      porcentaje_barbero?: number;
      porcentaje_negocio?: number;
      alquiler_silla_fijo?: number;
    },
    tenantId?: string | null
  ): Promise<Usuario | null> {
    const cleanPassword =
      data.password && data.password.trim().length > 0 ? hashPassword(data.password.trim()) : null;

    let rolCodigo: string | null = null;
    if (data.id_rol !== undefined) {
      rolCodigo = 'OWNER';
      if (data.id_rol === 1) rolCodigo = 'SUPERADMIN';
      else if (data.id_rol === 3) rolCodigo = 'BARBER';
    }

    if (data.new_tenant_id !== undefined && !data.new_tenant_id) {
      // Si se desvincula al usuario de su barbería (pasa a independiente / sin asignar), limpiar horarios atados al tenant anterior
      await pool.query('DELETE FROM horarios_barbero WHERE usuario_id::text = $1::text', [String(id)]);
    }

    const hasTelefono = data.telefono !== undefined;
    const cleanTelefono = hasTelefono && data.telefono && data.telefono.trim() ? data.telefono.trim() : null;

    const values = [
      data.nombre !== undefined ? data.nombre.trim() : null,
      data.email !== undefined ? data.email.trim().toLowerCase() : null,
      cleanPassword,
      data.id_rol !== undefined && data.id_rol !== null ? Number(data.id_rol) : null,
      rolCodigo,
      data.estado !== undefined ? data.estado.toUpperCase() : null,
      String(id),
      tenantId || null,
      data.new_tenant_id !== undefined ? data.new_tenant_id || null : null,
      data.new_tenant_id !== undefined,
      data.tipo_comision !== undefined ? data.tipo_comision : null,
      data.porcentaje_barbero !== undefined ? Number(data.porcentaje_barbero) : null,
      data.porcentaje_negocio !== undefined ? Number(data.porcentaje_negocio) : null,
      data.alquiler_silla_fijo !== undefined ? Number(data.alquiler_silla_fijo) : null,
      hasTelefono,
      cleanTelefono,
    ];

    const query = `
      UPDATE usuarios
      SET nombre_completo = COALESCE($1, nombre_completo),
          correo = COALESCE($2, correo),
          contrasena_hash = COALESCE($3, contrasena_hash),
          id_rol = COALESCE($4::integer, id_rol),
          rol = COALESCE($5, rol),
          estado = COALESCE($6, estado),
          tenant_id = CASE WHEN $10::boolean THEN $9::uuid ELSE tenant_id END,
          tipo_comision = COALESCE($11, tipo_comision),
          porcentaje_barbero = COALESCE($12, porcentaje_barbero),
          porcentaje_negocio = COALESCE($13, porcentaje_negocio),
          alquiler_silla_fijo = COALESCE($14, alquiler_silla_fijo),
          telefono = CASE WHEN $15::boolean THEN $16 ELSE telefono END,
          updated_at = clock_timestamp()
      WHERE id::text = $7::text
        AND (
          $8::uuid IS NULL
          OR (tenant_id = $8::uuid AND UPPER(COALESCE(rol::text, '')) <> 'SUPERADMIN')
        )
      RETURNING id;
    `;

    const result = await pool.query(query, values);
    if (result.rows.length === 0) return null;
    return this.getUsuarioById(id);
  }

  /**
   * Desvincula o da de baja de forma segura a un usuario/barbero respetando el aislamiento multi-tenant
   * y preservando intacto todo el historial de citas pasadas (evita ON DELETE CASCADE sobre citas).
   */
  static async deleteUsuario(id: string | number, tenantId?: string | null): Promise<boolean> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const { rows: targetRows } = await client.query(
        `SELECT id
         FROM usuarios
         WHERE id::text = $1::text
           AND UPPER(COALESCE(rol::text, '')) <> 'SUPERADMIN'
           AND COALESCE(id_rol, 0) <> 1
           AND ($2::uuid IS NULL OR tenant_id = $2::uuid)
         LIMIT 1`,
        [String(id), tenantId || null]
      );

      if (targetRows.length === 0) {
        await client.query('ROLLBACK');
        return false;
      }

      // 1. Limpiar turnos recurrentes del barbero en la barbería (no afecta citas históricas)
      await client.query(
        'DELETE FROM horarios_barbero WHERE usuario_id::text = $1::text',
        [String(id)]
      );

      // 2. Desvincular de la barbería e inactivar el acceso preservando el registro para el historial de citas
      await client.query(
        `UPDATE usuarios
         SET tenant_id = NULL,
             estado = 'INACTIVO',
             google_refresh_token = NULL,
             google_calendar_connected = FALSE,
             updated_at = clock_timestamp()
         WHERE id::text = $1::text`,
        [String(id)]
      );

      await client.query('COMMIT');
      return true;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Lista los roles disponibles para las barberías (excluyendo estrictamente SUPERADMIN).
   */
  static async getRoles(): Promise<Rol[]> {
    const result = await pool.query(
      `SELECT id, nombre, descripcion, estado
       FROM roles
       WHERE UPPER(nombre) <> 'SUPERADMIN' AND id <> 1
       ORDER BY id ASC;`
    );
    return result.rows;
  }

  /**
   * Crea un nuevo rol en el sistema y opcionalmente clona permisos de un rol existente.
   */
  static async createRol(data: {
    nombre: string;
    descripcion?: string;
    clonar_id_rol?: number;
  }): Promise<Rol> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const rolRes = await client.query(
        `INSERT INTO roles (nombre, descripcion, estado)
         VALUES ($1, $2, 'ACTIVO')
         RETURNING id, nombre, descripcion, estado;`,
        [data.nombre.trim().toUpperCase(), data.descripcion?.trim() || null]
      );
      const newRol = rolRes.rows[0];

      if (data.clonar_id_rol) {
        await client.query(
          `INSERT INTO roles_modulos (id_rol, id_modulo)
           SELECT $1::integer, id_modulo
           FROM roles_modulos
           WHERE id_rol = $2::integer
           ON CONFLICT DO NOTHING;`,
          [Number(newRol.id), Number(data.clonar_id_rol)]
        );
        await client.query(
          `INSERT INTO roles_opcion (id_rol, id_opcion)
           SELECT $1::integer, id_opcion
           FROM roles_opcion
           WHERE id_rol = $2::integer
           ON CONFLICT DO NOTHING;`,
          [Number(newRol.id), Number(data.clonar_id_rol)]
        );
        await client.query(
          `INSERT INTO roles_opcion_permisos (id_rol, id_opcion, puede_consultar, puede_crear, puede_editar, puede_eliminar)
           SELECT $1::integer, id_opcion, puede_consultar, puede_crear, puede_editar, COALESCE(puede_eliminar, false)
           FROM roles_opcion_permisos
           WHERE id_rol = $2::integer;`,
          [Number(newRol.id), Number(data.clonar_id_rol)]
        );
      } else {
        await client.query(
          `INSERT INTO roles_opcion_permisos (id_rol, id_opcion, puede_consultar, puede_crear, puede_editar)
           SELECT $1::integer, id, true, false, false
           FROM opciones;`,
          [Number(newRol.id)]
        );
      }

      await client.query('COMMIT');
      return newRol;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Obtiene la matriz de roles, asignación de módulos/opciones (roles_modulos / roles_opcion)
   * y permisos granulares CRUD (roles_opcion_permisos) de forma independiente.
   */
  static async getPermisos(): Promise<RolPermiso[]> {
    const query = `
      SELECT 
        r.id AS id_rol,
        r.nombre AS rol_nombre,
        m.id AS id_modulo,
        m.nombre AS modulo_nombre,
        m.codigo AS modulo_codigo,
        o.id AS id_opcion,
        o.nombre AS opcion_nombre,
        o.ruta AS opcion_ruta,
        (ro.id_opcion IS NOT NULL) AS asignado,
        (rm.id_modulo IS NOT NULL) AS modulo_asignado,
        COALESCE(rop.puede_crear, false) AS puede_crear,
        COALESCE(rop.puede_editar, false) AS puede_editar,
        COALESCE(rop.puede_consultar, true) AS puede_consultar,
        COALESCE(rop.puede_eliminar, false) AS puede_eliminar
      FROM roles r
      CROSS JOIN opciones o
      INNER JOIN modulos m ON o.id_modulo = m.id
      LEFT JOIN roles_opcion ro ON ro.id_rol = r.id AND ro.id_opcion = o.id
      LEFT JOIN roles_modulos rm ON rm.id_rol = r.id AND rm.id_modulo = m.id
      LEFT JOIN roles_opcion_permisos rop ON rop.id_rol = r.id AND rop.id_opcion = o.id
      WHERE UPPER(r.nombre) <> 'SUPERADMIN' AND r.id <> 1
      ORDER BY r.id ASC, m.orden ASC, o.id ASC;
    `;
    const result = await pool.query(query);
    return result.rows;
  }

  /**
   * Asigna o quita una opción completa para un rol en roles_opcion (y sincroniza roles_modulos),
   * de manera independiente a los permisos granulares CRUD en roles_opcion_permisos.
   */
  static async setOpcionAsignacion(
    id_rol: number,
    id_opcion: number,
    asignado: boolean
  ): Promise<void> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const opcRes = await client.query(
        `SELECT id_modulo FROM opciones WHERE id = $1;`,
        [id_opcion]
      );
      if (opcRes.rows.length === 0) {
        throw new Error('La opción indicada no existe');
      }
      const id_modulo = opcRes.rows[0].id_modulo;

      if (asignado) {
        await client.query(
          `INSERT INTO roles_opcion (id_rol, id_opcion)
           VALUES ($1::integer, $2::integer)
           ON CONFLICT (id_rol, id_opcion) DO NOTHING;`,
          [Number(id_rol), Number(id_opcion)]
        );
        await client.query(
          `INSERT INTO roles_modulos (id_rol, id_modulo)
           VALUES ($1::integer, $2::integer)
           ON CONFLICT (id_rol, id_modulo) DO NOTHING;`,
          [Number(id_rol), Number(id_modulo)]
        );
        // Asegurar fila base en roles_opcion_permisos sin sobrescribir permisos CRUD previos
        await client.query(
          `INSERT INTO roles_opcion_permisos (id_rol, id_opcion, puede_consultar, puede_crear, puede_editar, puede_eliminar)
           VALUES ($1::integer, $2::integer, true, false, false, false)
           ON CONFLICT (id_rol, id_opcion) DO NOTHING;`,
          [Number(id_rol), Number(id_opcion)]
        );
      } else {
        await client.query(
          `DELETE FROM roles_opcion WHERE id_rol = $1::integer AND id_opcion = $2::integer;`,
          [Number(id_rol), Number(id_opcion)]
        );
        // Si ya no quedan opciones asignadas de ese módulo para este rol, quitar de roles_modulos
        const countRes = await client.query(
          `SELECT COUNT(*)::int AS total
           FROM roles_opcion ro
           INNER JOIN opciones o ON ro.id_opcion = o.id
           WHERE ro.id_rol = $1::integer AND o.id_modulo = $2::integer;`,
          [Number(id_rol), Number(id_modulo)]
        );
        if ((countRes.rows[0]?.total ?? 0) === 0) {
          await client.query(
            `DELETE FROM roles_modulos WHERE id_rol = $1::integer AND id_modulo = $2::integer;`,
            [Number(id_rol), Number(id_modulo)]
          );
        }
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Asigna o quita un módulo completo (y todas sus opciones) a un rol en roles_modulos y roles_opcion,
   * conservando intacta la configuración CRUD en roles_opcion_permisos.
   */
  static async setModuloAsignacion(
    id_rol: number,
    id_modulo: number,
    asignado: boolean
  ): Promise<void> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      if (asignado) {
        await client.query(
          `INSERT INTO roles_modulos (id_rol, id_modulo)
           VALUES ($1::integer, $2::integer)
           ON CONFLICT (id_rol, id_modulo) DO NOTHING;`,
          [Number(id_rol), Number(id_modulo)]
        );
        await client.query(
          `INSERT INTO roles_opcion (id_rol, id_opcion)
           SELECT $1::integer, id
           FROM opciones
           WHERE id_modulo = $2::integer
           ON CONFLICT (id_rol, id_opcion) DO NOTHING;`,
          [Number(id_rol), Number(id_modulo)]
        );
        await client.query(
          `INSERT INTO roles_opcion_permisos (id_rol, id_opcion, puede_consultar, puede_crear, puede_editar, puede_eliminar)
           SELECT $1::integer, id, true, false, false, false
           FROM opciones
           WHERE id_modulo = $2::integer
           ON CONFLICT (id_rol, id_opcion) DO NOTHING;`,
          [Number(id_rol), Number(id_modulo)]
        );
      } else {
        await client.query(
          `DELETE FROM roles_opcion
           WHERE id_rol = $1::integer
             AND id_opcion IN (SELECT id FROM opciones WHERE id_modulo = $2::integer);`,
          [Number(id_rol), Number(id_modulo)]
        );
        await client.query(
          `DELETE FROM roles_modulos WHERE id_rol = $1::integer AND id_modulo = $2::integer;`,
          [Number(id_rol), Number(id_modulo)]
        );
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Reemplaza de forma atómica la selección completa de módulos y opciones asignadas a un rol
   * en roles_opcion y roles_modulos, conservando intactos los permisos granulares CRUD en roles_opcion_permisos.
   */
  static async setRolAsignacionesBulk(
    id_rol: number,
    opciones_ids: number[]
  ): Promise<void> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const cleanIds = Array.from(
        new Set(
          (opciones_ids || [])
            .map((id) => Number(id))
            .filter((id) => Number.isInteger(id) && id > 0)
        )
      );

      await client.query(`DELETE FROM roles_opcion WHERE id_rol = $1::integer;`, [Number(id_rol)]);
      await client.query(`DELETE FROM roles_modulos WHERE id_rol = $1::integer;`, [Number(id_rol)]);

      if (cleanIds.length > 0) {
        await client.query(
          `INSERT INTO roles_opcion (id_rol, id_opcion)
           SELECT $1::integer, id
           FROM opciones
           WHERE id = ANY($2::int[])
           ON CONFLICT (id_rol, id_opcion) DO NOTHING;`,
          [Number(id_rol), cleanIds]
        );

        await client.query(
          `INSERT INTO roles_modulos (id_rol, id_modulo)
           SELECT DISTINCT $1::integer, id_modulo
           FROM opciones
           WHERE id = ANY($2::int[])
           ON CONFLICT (id_rol, id_modulo) DO NOTHING;`,
          [Number(id_rol), cleanIds]
        );

        await client.query(
          `INSERT INTO roles_opcion_permisos (id_rol, id_opcion, puede_consultar, puede_crear, puede_editar, puede_eliminar)
           SELECT $1::integer, id, true, false, false, false
           FROM opciones
           WHERE id = ANY($2::int[])
           ON CONFLICT (id_rol, id_opcion) DO NOTHING;`,
          [Number(id_rol), cleanIds]
        );
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Actualiza los permisos granulares para un rol sobre una opción.
   */
  static async updatePermiso(
    id_rol: number,
    id_opcion: number,
    permisos: { puede_consultar?: boolean; puede_crear?: boolean; puede_editar?: boolean; puede_eliminar?: boolean }
  ): Promise<void> {
    const query = `
      INSERT INTO roles_opcion_permisos (id_rol, id_opcion, puede_consultar, puede_crear, puede_editar, puede_eliminar)
      VALUES ($1::integer, $2::integer, COALESCE($3, true), COALESCE($4, false), COALESCE($5, false), COALESCE($6, false))
      ON CONFLICT (id_rol, id_opcion) DO UPDATE SET
        puede_consultar = COALESCE($3, roles_opcion_permisos.puede_consultar),
        puede_crear = COALESCE($4, roles_opcion_permisos.puede_crear),
        puede_editar = COALESCE($5, roles_opcion_permisos.puede_editar),
        puede_eliminar = COALESCE($6, roles_opcion_permisos.puede_eliminar);
    `;
    await pool.query(query, [
      Number(id_rol),
      Number(id_opcion),
      permisos.puede_consultar,
      permisos.puede_crear,
      permisos.puede_editar,
      permisos.puede_eliminar,
    ]);
  }

  /**
   * Lista todas las opciones del sistema con su estado activo/inactivo.
   */
  static async getOpciones(): Promise<OpcionDetalle[]> {
    const query = `
      SELECT 
        o.id,
        o.id_modulo,
        m.nombre AS modulo_nombre,
        o.nombre,
        o.ruta,
        COALESCE(o.activo, true) AS activo
      FROM opciones o
      INNER JOIN modulos m ON o.id_modulo = m.id
      ORDER BY m.orden ASC, o.id ASC;
    `;
    const result = await pool.query(query);
    return result.rows;
  }

  /**
   * Activa o desactiva una opción del sistema.
   */
  static async toggleOpcion(id: number, activo: boolean): Promise<boolean> {
    const result = await pool.query(
      `UPDATE opciones SET activo = $1 WHERE id = $2 RETURNING id;`,
      [activo, id]
    );
    return (result.rowCount ?? 0) > 0;
  }

  /**
   * Obtiene la lista base de módulos registrados en PostgreSQL.
   */
  static async getModulosBase(): Promise<{ id: number; nombre: string; codigo: string; orden: number; activo: boolean }[]> {
    const result = await pool.query(
      `SELECT id, nombre, codigo, orden, COALESCE(activo, true) AS activo FROM modulos ORDER BY orden ASC, id ASC;`
    );
    return result.rows;
  }

  /**
   * Registra un nuevo módulo en el sistema.
   */
  static async createModulo(data: {
    nombre: string;
    codigo: string;
    orden?: number;
    activo?: boolean;
  }): Promise<{ id: number; nombre: string; codigo: string; orden: number; activo: boolean }> {
    let orden = data.orden;
    if (!orden) {
      const maxRes = await pool.query(`SELECT COALESCE(MAX(orden), 0) + 1 AS next_orden FROM modulos;`);
      orden = parseInt(maxRes.rows[0].next_orden, 10);
    }
    const activo = data.activo !== false;

    const result = await pool.query(
      `INSERT INTO modulos (nombre, codigo, orden, activo)
       VALUES ($1, $2, $3, $4)
       RETURNING id, nombre, codigo, orden, activo;`,
      [data.nombre.trim(), data.codigo.trim().toUpperCase(), orden, activo]
    );
    return result.rows[0];
  }

  /**
   * Registra una nueva opción del sistema y le inicializa permisos a todos los roles.
   */
  static async createOpcion(data: {
    id_modulo: number;
    nombre: string;
    ruta: string;
    activo?: boolean;
  }): Promise<OpcionDetalle> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const activo = data.activo !== false;
      const opcRes = await client.query(
        `INSERT INTO opciones (id_modulo, nombre, ruta, activo)
         VALUES ($1, $2, $3, $4)
         RETURNING id, id_modulo, nombre, ruta, activo;`,
        [data.id_modulo, data.nombre.trim(), data.ruta.trim(), activo]
      );
      const nuevaOpcion = opcRes.rows[0];

      // Inicializar permisos en roles_opcion_permisos para todos los roles y asignar al SUPERADMIN
      const rolesRes = await client.query(`SELECT id, nombre FROM roles;`);
      for (const rol of rolesRes.rows) {
        const esSuper = rol.nombre.toUpperCase() === 'SUPERADMIN';
        if (esSuper) {
          await client.query(
            `INSERT INTO roles_modulos (id_rol, id_modulo)
             VALUES ($1, $2)
             ON CONFLICT (id_rol, id_modulo) DO NOTHING;`,
            [rol.id, data.id_modulo]
          );
          await client.query(
            `INSERT INTO roles_opcion (id_rol, id_opcion)
             VALUES ($1, $2)
             ON CONFLICT (id_rol, id_opcion) DO NOTHING;`,
            [rol.id, nuevaOpcion.id]
          );
        }
        await client.query(
          `INSERT INTO roles_opcion_permisos (id_rol, id_opcion, puede_consultar, puede_crear, puede_editar)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (id_rol, id_opcion) DO NOTHING;`,
          [rol.id, nuevaOpcion.id, true, esSuper, esSuper]
        );
      }

      await client.query('COMMIT');

      const detalleRes = await pool.query(
        `SELECT 
           o.id,
           o.id_modulo,
           m.nombre AS modulo_nombre,
           o.nombre,
           o.ruta,
           COALESCE(o.activo, true) AS activo
         FROM opciones o
         INNER JOIN modulos m ON o.id_modulo = m.id
         WHERE o.id = $1;`,
        [nuevaOpcion.id]
      );
      return detalleRes.rows[0];
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Actualiza un rol existente en la tabla roles.
   */
  static async updateRol(
    id: number,
    data: { nombre?: string; descripcion?: string; estado?: string }
  ): Promise<Rol | null> {
    const result = await pool.query(
      `UPDATE roles
       SET nombre = COALESCE($1, nombre),
           descripcion = COALESCE($2, descripcion),
           estado = COALESCE($3, estado)
       WHERE id = $4 AND id <> 1
       RETURNING id, nombre, descripcion, estado;`,
      [
        data.nombre ? data.nombre.trim().toUpperCase() : null,
        data.descripcion !== undefined ? data.descripcion.trim() : null,
        data.estado ? data.estado.trim().toUpperCase() : null,
        id,
      ]
    );
    return result.rows[0] || null;
  }

  /**
   * Actualiza un módulo existente en la tabla modulos.
   */
  static async updateModulo(
    id: number,
    data: { nombre?: string; codigo?: string; orden?: number; activo?: boolean }
  ): Promise<{ id: number; nombre: string; codigo: string; orden: number; activo: boolean } | null> {
    const result = await pool.query(
      `UPDATE modulos
       SET nombre = COALESCE($1, nombre),
           codigo = COALESCE($2, codigo),
           orden = COALESCE($3, orden),
           activo = COALESCE($4, activo)
       WHERE id = $5
       RETURNING id, nombre, codigo, orden, COALESCE(activo, true) AS activo;`,
      [
        data.nombre ? data.nombre.trim() : null,
        data.codigo ? data.codigo.trim().toUpperCase() : null,
        data.orden !== undefined ? Number(data.orden) : null,
        typeof data.activo === 'boolean' ? data.activo : null,
        id,
      ]
    );
    return result.rows[0] || null;
  }

  /**
   * Actualiza una opción existente en la tabla opciones.
   */
  static async updateOpcion(
    id: number,
    data: { id_modulo?: number; nombre?: string; ruta?: string; activo?: boolean }
  ): Promise<OpcionDetalle | null> {
    const updateRes = await pool.query(
      `UPDATE opciones
       SET id_modulo = COALESCE($1, id_modulo),
           nombre = COALESCE($2, nombre),
           ruta = COALESCE($3, ruta),
           activo = COALESCE($4, activo)
       WHERE id = $5
       RETURNING id;`,
      [
        data.id_modulo !== undefined ? Number(data.id_modulo) : null,
        data.nombre ? data.nombre.trim() : null,
        data.ruta ? data.ruta.trim() : null,
        typeof data.activo === 'boolean' ? data.activo : null,
        id,
      ]
    );
    if (updateRes.rows.length === 0) return null;

    const detalleRes = await pool.query(
      `SELECT 
         o.id,
         o.id_modulo,
         m.nombre AS modulo_nombre,
         o.nombre,
         o.ruta,
         COALESCE(o.activo, true) AS activo
       FROM opciones o
       INNER JOIN modulos m ON o.id_modulo = m.id
       WHERE o.id = $1;`,
      [id]
    );
    return detalleRes.rows[0] || null;
  }
}
