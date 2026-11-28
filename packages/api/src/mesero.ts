/**
 * CLIENTE DEL MESERO: WYBIX POS MOBILE COMO TABLET DE MESERO (0097).
 *
 * La computadora principal (Local Host) ya sirve la función «Mesero»: ver el
 * salón, abrir mesa, mandar a cocina y COBRAR. Una página web la usa con
 * cookies; la app nativa no guarda cookies, así que:
 *
 *   emparejar   canjea el QR del Mesero con `nativo: true` y recibe SU
 *               credencial (como la caja móvil), que manda como Bearer;
 *   entrar      con PIN, recibe el token de la sesión del mesero y lo manda
 *               en `X-Wx-Trabajador`.
 *
 * Todo pide conexión con la computadora: un pedido o un cobro sin red no se
 * puede confirmar (la cocina no lo vería y el cobro no quedaría hecho).
 */
import { ErrorLocalHost, leerQrLocalHost } from './local-host.ts';

export interface SesionMesero { id?: number; persona: { userId: number | null; nombre: string; rol?: string | null } }
export interface MesaMesero {
  id: number; nombre: string; areaId: number; area: string | null; estado: 'LIBRE' | 'ABIERTA' | 'POR_COBRAR' | string;
  cuentaId: number | null; total: number; lineas: number; pendientes: number; listas: number; minutos: number | null; mia: boolean;
}
export interface EstadoMesero {
  areas: Array<{ id: number; nombre: string }>;
  mesas: MesaMesero[];
  puedeCobrar: boolean;
  reposo: { asignadas: number; ocupadas: number; libres: number; siguiente: { mesaId: number; nombre: string; listas: number } | null };
}
export interface MenuMesero {
  categorias: Array<{ id: number; nombre: string }>;
  productos: Array<{ id: number; nombre: string; precio: number; categoriaId: number; disponible: boolean; grupos: number[]; decimal: boolean }>;
  grupos: Array<{ id: number; nombre: string; min: number; max: number; requerido: boolean; opciones: Array<{ id: number; nombre: string; delta: number; disponible: boolean }> }>;
}
export interface CuentaMesero {
  cuenta: { id: number; titulo: string; area: string | null; minutos: number | null; estado: string | null };
  lineas: Array<{ id: number; nombre: string; cantidad: number; nota: string | null; opciones: string[]; importe: number; prep: string | null; estacion: string | null }>;
  total: number;
}
export interface MiCuentaMesero {
  resumen: { mesas: number; cobrado: number; efectivo: number; tarjeta: number; transferencia: number; propinas: number; propinasEfectivo: number;
             enBolsa: number; entregado: number; porEntregar: number; diferencia: number };
  cobros: Array<{ ventaId: number; mesa: string; hora: string; metodo: string; total: number; propina: number }>;
  entregas: Array<{ entregado: number; diferencia: number; hora: string }>;
}
export interface ResultadoCobro { ventaId: number; total: number; propina: number; cambio: number | null; enBolsa: number }

/** Lo que guarda la tablet al emparejarse como Mesero. */
export interface ConfigMesero { base: string; credencial: string; nombre: string }

async function pedir(f: typeof fetch, url: string, init: RequestInit, timeoutMs: number) {
  const ctrl = new AbortController();
  const reloj = setTimeout(() => ctrl.abort(), timeoutMs);
  let res: Response;
  try { res = await f(url, { ...init, signal: ctrl.signal }); }
  catch { throw new ErrorLocalHost('No se alcanza la computadora principal. Revisa que la tablet esté en el Wi-Fi del local.', 0); }
  finally { clearTimeout(reloj); }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ErrorLocalHost(data?.error ?? `HTTP ${res.status}`, res.status, data?.codigo ?? data?.motivo ?? null);
  return data;
}

/** Canjea el QR de «Mesero» por la credencial de ESTA tablet. Una sola vez por QR. */
export async function emparejarMesero(qr: string, o: { fetch?: typeof fetch; timeoutMs?: number } = {}): Promise<ConfigMesero> {
  const p = leerQrLocalHost(qr);
  if (!p) throw new ErrorLocalHost('Ese código no es de una computadora con Wybix. En la computadora: Configuración › Dispositivos locales › Conectar dispositivo › Mesero.', 400);
  const data = await pedir(o.fetch ?? fetch, `${p.base}/api/pair`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: p.token, nativo: true }),
  }, o.timeoutMs ?? 10_000);
  if (data?.dispositivo?.superficie !== 'WAITER' || !data?.credencial) {
    throw new ErrorLocalHost(data?.dispositivo?.superficie === 'CAJA_MOVIL'
      ? 'Ese QR era de Caja móvil y ya se usó. Elige «Caja de la sucursal» aquí y genera otro QR en la computadora.'
      : 'Ese QR es de otra función. En la computadora elige «Mesero» al agregar el dispositivo.', 409, 'FUNCION');
  }
  return { base: p.base, credencial: String(data.credencial), nombre: String(data.dispositivo.nombre ?? '') };
}

export function crearClienteMesero(o: { base: string; credencial: string; trabajador: () => string | null; fetch?: typeof fetch; timeoutMs?: number; uuid: () => string }) {
  const f = o.fetch ?? fetch;
  const cabeceras = (extra: Record<string, string> = {}) => {
    const h: Record<string, string> = { Authorization: `Bearer ${o.credencial}`, ...extra };
    const t = o.trabajador();
    if (t) h['X-Wx-Trabajador'] = t;
    return h;
  };
  const get = (ruta: string) => pedir(f, `${o.base}${ruta}`, { method: 'GET', headers: cabeceras() }, o.timeoutMs ?? 12_000);
  const post = (ruta: string, cuerpo: unknown, extra: Record<string, string> = {}) =>
    pedir(f, `${o.base}${ruta}`, { method: 'POST', headers: cabeceras({ 'Content-Type': 'application/json', ...extra }), body: JSON.stringify(cuerpo ?? {}) }, o.timeoutMs ?? 15_000);

  return {
    /** Quiénes pueden entrar en esta tablet (nombre y su acceso con PIN). */
    async personas(): Promise<Array<{ id: number; nombre: string }>> { return (await get('/api/trabajador/personas'))?.personas ?? []; },
    async entrar(accesoId: number, pin: string): Promise<{ sesion: SesionMesero; trabajador: string }> {
      const r = await post('/api/trabajador/entrar', { accesoId, pin });
      if (!r?.trabajador) throw new ErrorLocalHost('Actualiza Wybix en la computadora principal para usar esta tablet como mesero.', 426);
      return { sesion: r.sesion, trabajador: String(r.trabajador) };
    },
    async salir() { try { await post('/api/trabajador/salir', {}); } catch { /* la sesión caduca sola */ } },
    async estado(): Promise<{ datos: EstadoMesero; sesion: SesionMesero | null }> {
      const r = await get('/api/s/estado');
      return { datos: r?.datos as EstadoMesero, sesion: r?.sesion ?? null };
    },
    menu: (): Promise<MenuMesero> => get('/api/s/consulta/menu'),
    cuenta: (id: number): Promise<CuentaMesero> => get(`/api/s/consulta/cuenta?id=${id}`),
    miCuenta: (): Promise<MiCuentaMesero> => get('/api/s/consulta/micuenta'),
    /** Una acción de la función Mesero. La clave hace que reintentar no repita nada. */
    async accion<T = any>(nombre: 'ABRIR_MESA' | 'ENVIAR' | 'COBRAR', datos: Record<string, unknown>, clave = o.uuid()): Promise<T> {
      const r = await post(`/api/s/accion/${nombre}`, datos, { 'Idempotency-Key': clave, 'X-Wx-Creado': new Date().toISOString() });
      return (r?.resultado ?? {}) as T;
    },
  };
}
export type ClienteMesero = ReturnType<typeof crearClienteMesero>;
