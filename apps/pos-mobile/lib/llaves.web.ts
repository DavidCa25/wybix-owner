import { deleteVault, readText, writeText } from './web-vault';
const pending = new Map<string, Promise<string>>();
function once(name: string, generate: () => string): Promise<string> {
  let p = pending.get(name);
  if (!p) { p = (async () => { const existing = await readText(name); if (existing) return existing; const value = generate(); await writeText(name, value); return value; })(); pending.set(name, p); p.catch(() => pending.delete(name)); }
  return p;
}
export const deviceUuid = () => once('device_uuid', () => crypto.randomUUID());
export const llaveBase = () => once('db_compat_key', () => [...crypto.getRandomValues(new Uint8Array(32))].map(x => x.toString(16).padStart(2, '0')).join(''));
export const credencial = { leer: () => readText('device_token'), guardar: (token: string) => writeText('device_token', token) };
/** 0097 · Tablet de mesero: computadora principal y credencial de esta tablet. */
export interface ConfigMeseroGuardada { base: string; credencial: string; nombre: string }
export const configMesero = {
  async leer(): Promise<ConfigMeseroGuardada | null> {
    const v = await readText('mesero');
    try { return v ? JSON.parse(v) as ConfigMeseroGuardada : null; } catch { return null; }
  },
  guardar: (c: ConfigMeseroGuardada) => writeText('mesero', JSON.stringify(c)),
  olvidar: () => deleteVault('mesero'),
};
/** Desvincular: olvida credencial e identidad; la llave de la base se conserva. */
export async function olvidarNegocio() { await deleteVault('device_token'); await deleteVault('device_uuid'); pending.delete('device_uuid'); }
