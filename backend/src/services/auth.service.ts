import { pool } from '../config/db';
import { hashPassword, needsRehash, verifyPassword } from '../utils/hash';
import { signToken } from '../utils/jwt';
import { JwtUserPayload, LoginResponseDTO, PermisoModulo } from '../types/auth';

// Hash de una contraseña aleatoria descartada. Se compara contra él cuando el correo no existe,
// para que la respuesta tarde lo mismo y no revele qué correos están registrados.
const HASH_SENUELO = '$2b$10$bdqc8bo9yz8Cp5OCygZK1u.hgpWYV2aw9rZDzRtefdtTpcWkOkQMO';

export class AuthError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
    Object.setPrototypeOf(this, AuthError.prototype);
  }
}

export class AuthService {
  /**
   * Servicio de inicio de sesión con validación de Tenant y carga de RBAC relacional.
   */
  static async login(correoInput: string, contrasenaInput: string): Promise<LoginResponseDTO> {
    if (!correoInput || !contrasenaInput) {
      throw new AuthError(400, 'Debe ingresar el correo y la contraseña');
    }

    // Limpieza y normalización estricta (chk_usuarios_correo_normalizado)
    const correoNormalizado = correoInput.trim().toLowerCase();
    const contrasena = contrasenaInput.trim();

    // 1. Buscar usuario uniendo con roles y tenants
    const queryUsuario = `
      SELECT 
        u.id::text AS id,
        u.tenant_id::text AS tenant_id,
        u.id_rol,
        u.nombre_completo,
        u.correo,
        u.contrasena_hash,
        UPPER(COALESCE(u.rol, r.nombre, 'BARBER')) AS rol,
        UPPER(u.estado) AS estado,
        u.foto_url,
        COALESCE(u.google_calendar_connected, false) AS google_calendar_connected,
        r.nombre AS rol_nombre,
        t.nombre_comercial AS tenant_nombre,
        t.estado_cuenta AS tenant_estado_cuenta
      FROM usuarios u
      LEFT JOIN roles r ON u.id_rol = r.id
      LEFT JOIN tenants t ON u.tenant_id = t.id
      WHERE LOWER(u.correo) = LOWER($1);
    `;

    const userRes = await pool.query(queryUsuario, [correoNormalizado]);
    if (userRes.rows.length === 0) {
      verifyPassword(contrasena, HASH_SENUELO);
      throw new AuthError(401, 'Credenciales inválidas. Correo o contraseña incorrectos.');
    }

    const user = userRes.rows[0];

    // 2. Validar contraseña contra hash (bcrypt)
    const passwordValido = verifyPassword(contrasena, user.contrasena_hash);
    if (!passwordValido) {
      throw new AuthError(401, 'Credenciales inválidas. Correo o contraseña incorrectos.');
    }

    // Las cuentas con el formato de hash heredado migran a bcrypt al entrar correctamente
    if (needsRehash(user.contrasena_hash)) {
      try {
        await pool.query('UPDATE usuarios SET contrasena_hash = $1 WHERE id::text = $2', [
          hashPassword(contrasena),
          user.id,
        ]);
      } catch (rehashError) {
        console.warn('⚠️ [AuthService.login] No se pudo migrar el hash de la contraseña:', rehashError);
      }
    }

    // 3. Verificar estado del usuario
    if (user.estado !== 'ACTIVO') {
      throw new AuthError(403, 'Usuario inactivo');
    }

    // 4. Validaciones Multi-Tenant para roles no SUPERADMIN
    const esSuperAdmin = user.rol === 'SUPERADMIN';
    const esOwnerOAdmin = ['OWNER', 'ADMIN'].includes((user.rol || '').toUpperCase());
    if (!esSuperAdmin) {
      // Un BARBER requiere obligatoriamente tener barbería asignada; un OWNER/ADMIN sin tenant_id puede iniciar sesión para autogestionar ("Registrar mi Barbería")
      if (!user.tenant_id && !esOwnerOAdmin) {
        throw new AuthError(403, 'El usuario no tiene una barbería asignada');
      }

      if (user.tenant_id) {
        const estadoCuenta = (user.tenant_estado_cuenta || '').toUpperCase();
        if (estadoCuenta === 'SUSPENDIDO' || estadoCuenta === 'PAUSADO') {
          throw new AuthError(403, 'La barbería se encuentra temporalmente inactiva o suspendida');
        }
      }
    }

    // 5. Cargar permisos granulares desde roles_opcion_permisos
    const queryPermisos = `
      SELECT 
        m.codigo AS modulo_codigo,
        m.nombre AS modulo_nombre,
        o.id AS opcion_id,
        o.nombre AS opcion_nombre,
        o.ruta AS opcion_ruta,
        rop.puede_crear,
        rop.puede_editar,
        rop.puede_consultar,
        COALESCE(rop.puede_eliminar, false) AS puede_eliminar
      FROM roles_opcion_permisos rop
      INNER JOIN opciones o ON rop.id_opcion = o.id
      INNER JOIN modulos m ON o.id_modulo = m.id
      WHERE rop.id_rol = $1 
        AND COALESCE(o.activo, true) = true 
        AND COALESCE(m.activo, true) = true
      ORDER BY m.orden ASC, o.id ASC;
    `;

    const permisosRes = await pool.query(queryPermisos, [user.id_rol]);

    // Agrupar permisos por módulo
    const modulosMap = new Map<string, PermisoModulo>();
    for (const row of permisosRes.rows) {
      if (!modulosMap.has(row.modulo_codigo)) {
        modulosMap.set(row.modulo_codigo, {
          codigo: row.modulo_codigo,
          nombre: row.modulo_nombre,
          opciones: [],
        });
      }

      modulosMap.get(row.modulo_codigo)!.opciones.push({
        opcion_id: row.opcion_id,
        opcion_nombre: row.opcion_nombre,
        opcion_ruta: row.opcion_ruta,
        puede_crear: Boolean(row.puede_crear),
        puede_editar: Boolean(row.puede_editar),
        puede_consultar: Boolean(row.puede_consultar),
        puede_eliminar: Boolean(row.puede_eliminar),
      });
    }

    const permisos: PermisoModulo[] = Array.from(modulosMap.values());

    // 6. Generar JWT firmado
    const tokenPayload: JwtUserPayload = {
      sub: user.id,
      tenantId: user.tenant_id,
      rol: user.rol,
      idRol: user.id_rol,
      nombre: user.nombre_completo,
      correo: user.correo,
    };
    const token = signToken(tokenPayload);

    // 7. Determinar destino de redirección según el rol
    let redirectTo = '/dashboard';
    switch (user.rol) {
      case 'SUPERADMIN':
        redirectTo = '/admin';
        break;
      case 'OWNER':
      case 'ADMIN':
        redirectTo = '/dashboard';
        break;
      case 'BARBER':
        redirectTo = '/agenda';
        break;
      default:
        redirectTo = '/dashboard';
    }

    const usuarioData = {
      id: user.id,
      nombre_completo: user.nombre_completo,
      correo: user.correo,
      rol: user.rol,
      foto_url: user.foto_url,
      tenant_id: user.tenant_id,
      google_calendar_connected: Boolean(user.google_calendar_connected),
      // Retrocompatibilidad con frontend existente
      nombre: user.nombre_completo,
      email: user.correo,
      id_rol: user.id_rol,
      rol_nombre: user.rol_nombre || user.rol,
      estado: 'activo',
    };

    return {
      token,
      usuario: usuarioData,
      permisos,
      redirectTo,
      message: `¡Bienvenido(a), ${user.nombre_completo}! Sesión iniciada con éxito.`,
      success: true,
      data: usuarioData,
    };
  }
}
