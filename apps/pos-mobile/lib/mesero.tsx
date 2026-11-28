/**
 * LA TABLET COMO MESERO (0097).
 *
 * Una tablet emparejada con el QR de «Mesero» de la computadora principal no
 * vende por su cuenta ni tiene base local: ve el salón, toma la orden, la
 * manda a cocina y COBRA la mesa, todo en línea contra el Local Host. Lo que
 * cobra en efectivo queda en la bolsa del mesero hasta que lo entrega en caja.
 *
 *   config    la computadora y la credencial de esta tablet (SecureStore).
 *   sesión    quién atiende (PIN): solo en memoria, como en la caja.
 *   estado    el salón, que se vuelve a pedir cada pocos segundos mientras
 *             la app está al frente (lo que pide otro mesero se ve enseguida).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { crearClienteMesero, emparejarMesero, type ClienteMesero, type EstadoMesero, type MenuMesero, type SesionMesero } from '@wybix/api';
import { configMesero, type ConfigMeseroGuardada } from './llaves';

interface Ctx {
  cargando: boolean;
  config: ConfigMeseroGuardada | null;
  sesion: SesionMesero | null;
  /** El acceso con PIN de quien atiende: de él sale su cara (Blobatar), la misma en cada pantalla. */
  acceso: number | null;
  cliente: ClienteMesero | null;
  estado: EstadoMesero | null;
  menu: MenuMesero | null;
  /** false = la última vez no se alcanzó la computadora. */
  enLinea: boolean;
  emparejar(qr: string): Promise<void>;
  /** Un QR de Mesero canjeado por otra puerta (se eligió «Caja»): se guarda tal cual. */
  usarConfig(c: ConfigMeseroGuardada): Promise<void>;
  entrar(accesoId: number, pin: string): Promise<void>;
  salir(): Promise<void>;
  refrescar(): Promise<void>;
  cargarMenu(): Promise<MenuMesero | null>;
  desvincular(): Promise<void>;
}

const C = createContext<Ctx | null>(null);
export const useMesero = () => { const c = useContext(C); if (!c) throw new Error('Sin contexto de mesero'); return c; };

const uuid = () => (globalThis.crypto?.randomUUID?.() ?? randomUUID());
const CADA_MS = 4000;

export function MeseroProvider({ children }: { children: ReactNode }) {
  const [cargando, setCargando] = useState(true);
  const [config, setConfig] = useState<ConfigMeseroGuardada | null>(null);
  const [sesion, setSesion] = useState<SesionMesero | null>(null);
  const [acceso, setAcceso] = useState<number | null>(null);
  const [estado, setEstado] = useState<EstadoMesero | null>(null);
  const [menu, setMenu] = useState<MenuMesero | null>(null);
  const [enLinea, setEnLinea] = useState(true);
  const trabajador = useRef<string | null>(null);

  useEffect(() => { configMesero.leer().then(setConfig).catch(() => setConfig(null)).finally(() => setCargando(false)); }, []);

  const cliente = useMemo(() => (config
    ? crearClienteMesero({ base: config.base, credencial: config.credencial, trabajador: () => trabajador.current, uuid })
    : null), [config]);

  const refrescar = useCallback(async () => {
    if (!cliente || !trabajador.current) return;
    try {
      const r = await cliente.estado();
      setEnLinea(true);
      if (!r.sesion) { trabajador.current = null; setSesion(null); setEstado(null); return; }
      setEstado(r.datos);
    } catch (e) {
      const status = (e as { status?: number }).status;
      if (status === 401) { trabajador.current = null; setSesion(null); setEstado(null); return; }
      setEnLinea(false);
    }
  }, [cliente]);

  /* El salón al día mientras hay alguien atendiendo y la app está al frente. */
  useEffect(() => {
    if (!sesion) return;
    let activo = AppState.currentState === 'active';
    const id = setInterval(() => { if (activo) void refrescar(); }, CADA_MS);
    const sub = AppState.addEventListener('change', (s) => { activo = s === 'active'; if (activo) void refrescar(); });
    return () => { clearInterval(id); sub.remove(); };
  }, [sesion, refrescar]);

  const emparejar = useCallback(async (qr: string) => {
    const c = await emparejarMesero(qr);
    await configMesero.guardar(c);
    setConfig(c);
  }, []);

  const usarConfig = useCallback(async (c: ConfigMeseroGuardada) => { await configMesero.guardar(c); setConfig(c); }, []);

  const entrar = useCallback(async (accesoId: number, pin: string) => {
    if (!cliente) throw new Error('La tablet no está emparejada.');
    const r = await cliente.entrar(accesoId, pin);
    trabajador.current = r.trabajador;
    setAcceso(accesoId);
    setSesion(r.sesion);
    setEnLinea(true);
    await refrescar();
  }, [cliente, refrescar]);

  const salir = useCallback(async () => {
    try { await cliente?.salir(); } finally { trabajador.current = null; setSesion(null); setEstado(null); }
  }, [cliente]);

  const cargarMenu = useCallback(async () => {
    if (!cliente) return null;
    try { const m = await cliente.menu(); setMenu(m); return m; } catch { return menu; }
  }, [cliente, menu]);

  const desvincular = useCallback(async () => {
    await salir().catch(() => {});
    await configMesero.olvidar();
    setConfig(null); setMenu(null);
  }, [salir]);

  const valor: Ctx = { cargando, config, sesion, acceso, cliente, estado, menu, enLinea, emparejar, usarConfig, entrar, salir, refrescar, cargarMenu, desvincular };
  return <C.Provider value={valor}>{children}</C.Provider>;
}

export const nuevaClave = uuid;

/** «3» → «Mesa 3»; un nombre propio («Terraza 1») se queda como está. */
export const nombreMesa = (n: string) => (/^\d+$/.test(String(n)) ? `Mesa ${n}` : n);
