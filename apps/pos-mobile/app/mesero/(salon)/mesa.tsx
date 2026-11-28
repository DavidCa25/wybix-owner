/**
 * UNA MESA (0097): la cuenta con el estado de cada cosa en cocina, lo que
 * falta enviar, el menú para agregar (con sus opciones) y COBRAR.
 *
 * Tablet: la cuenta a la izquierda y el menú a la derecha, como Vender.
 * Celular: la cuenta, lo pendiente y el menú en una columna; abajo, la barra
 * con Enviar o Cobrar.
 *
 * Cobrar: efectivo, tarjeta o transferencia, con propina (10 %, 15 % u otra)
 * y, en efectivo, con cuánto paga y el cambio. El total que se cobra es el
 * que se le enseñó al cliente: si otro mesero pidió algo más, la computadora
 * lo rechaza y la cuenta se vuelve a cargar.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View, Text, ScrollView, TextInput, StyleSheet } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import type { CuentaMesero, MenuMesero, ResultadoCobro } from "@wybix/api";
import { Pulse, Aviso, Boton, Sheet, Tarjeta, Teclado, dinero, pos as t, tipo } from "../../../components/ui";
import { MarcoMesero } from "../../../components/MarcoMesero";
import { useAncho } from "../../../components/Marco";
import { nombreMesa, nuevaClave, useMesero } from "../../../lib/mesero";

type Producto = MenuMesero["productos"][number];
interface Opcion { optionId: number; nombre: string; delta: number; quantity: number }
interface Pendiente { productId: number; nombre: string; precio: number; cantidad: number; opciones: Opcion[]; origen: string }

const PREP: Record<string, [string, "azul" | "cian" | "ok" | "tenue" | "mal"]> = {
  NUEVA: ["En espera", "azul"], PREPARANDO: ["Preparando", "cian"], LISTA: ["Listo", "ok"], ENTREGADA: ["Entregado", "tenue"], CANCELADA: ["Cancelado", "mal"],
};
const r2 = (n: number) => Math.round(n * 100) / 100;
const METODOS = [["EFECTIVO", "Efectivo", "cash-outline"], ["TARJETA", "Tarjeta", "card-outline"], ["TRANSFERENCIA", "Transferencia", "swap-horizontal-outline"]] as const;

export default function Mesa() {
  const ancho = useAncho();
  const router = useRouter();
  const { cuentaId: cid, mesaId: mid } = useLocalSearchParams<{ cuentaId: string; mesaId: string }>();
  const cuentaId = Number(cid), mesaId = Number(mid);
  const { cliente, estado, menu, cargarMenu, refrescar } = useMesero();
  const [cuenta, setCuenta] = useState<CuentaMesero | null>(null);
  const [pedido, setPedido] = useState<Pendiente[]>([]);
  const [cat, setCat] = useState<number | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [eligiendo, setEligiendo] = useState<Producto | null>(null);
  const [cobrando, setCobrando] = useState(false);
  const mesa = estado?.mesas.find((m) => m.id === mesaId);

  const cargarCuenta = useCallback(async () => {
    if (!cliente || !cuentaId) return;
    try { setCuenta(await cliente.cuenta(cuentaId)); } catch (e) { setError((e as Error).message); }
  }, [cliente, cuentaId]);
  useEffect(() => { void cargarCuenta(); void cargarMenu().then((m) => { if (m && cat == null) setCat(m.categorias[0]?.id ?? null); }); }, [cargarCuenta]); // eslint-disable-line react-hooks/exhaustive-deps
  /* Lo que cambió en cocina u otro mesero pidió: la mesa del salón lo dice. */
  const huella = `${mesa?.total}|${mesa?.pendientes}|${mesa?.listas}|${mesa?.lineas}`;
  const ultima = useRef(huella);
  /* Mientras se cobra no se relee: al quedar cobrada, la cuenta ya no es de la mesa. */
  useEffect(() => { if (ultima.current !== huella) { ultima.current = huella; if (!cobrando) void cargarCuenta(); } }, [huella, cargarCuenta, cobrando]);
  /* La mesa ya no tiene esta cuenta (otro mesero la cobró): de vuelta al salón.
     Solo después de haberla visto abierta con ESTA cuenta: recién abierta, el
     salón todavía puede decir «libre» unos segundos. */
  const vistaAbierta = useRef(false);
  useEffect(() => {
    if (!mesa) return;
    if (mesa.cuentaId === cuentaId) { vistaAbierta.current = true; return; }
    if (vistaAbierta.current && !cobrando) router.replace("/mesero/mesas");
  }, [mesa, cuentaId, cobrando, router]);

  const totalPedido = r2(pedido.reduce((s, l) => s + l.precio * l.cantidad, 0));
  const agregar = (p: Producto, opciones: Opcion[] = []) => {
    const precio = r2(p.precio + opciones.reduce((s, o) => s + o.delta * o.quantity, 0));
    setPedido((v) => [...v, { productId: p.id, nombre: p.nombre, precio, cantidad: 1, opciones, origen: nuevaClave() }]);
  };
  const cambiar = (i: number, d: number) => setPedido((v) => v.flatMap((l, k) => (k !== i ? [l] : l.cantidad + d <= 0 ? [] : [{ ...l, cantidad: l.cantidad + d }])));

  const enviar = async () => {
    if (!cliente || !pedido.length || enviando) return;
    setEnviando(true); setError(null);
    try {
      const r = await cliente.accion<{ comandas: Array<{ estacion: string }> }>("ENVIAR", {
        cuentaId, lineas: pedido.map((l) => ({ productId: l.productId, cantidad: l.cantidad, origen: l.origen, opciones: l.opciones.map((o) => ({ optionId: o.optionId, quantity: o.quantity })) })),
      });
      const destinos = [...new Set((r.comandas || []).map((k) => k.estacion))];
      setAviso(destinos.length ? `Enviado a ${destinos.join(" y ")}.` : "Enviado.");
      setPedido([]);
      await cargarCuenta(); void refrescar();
    } catch (e) { setError((e as Error).message); }
    finally { setEnviando(false); }
  };

  const productos = (menu?.productos ?? []).filter((p) => cat == null || p.categoriaId === cat);
  const puedeCobrar = !!estado?.puedeCobrar && !!cuenta?.total && !pedido.length;

  const lineasCuenta = (
    <Tarjeta estilo={{ padding: 18, gap: 4 }}>
      <Text style={tipo.etiqueta}>CUENTA</Text>
      {!cuenta ? <Text style={tipo.tenue}>Cargando…</Text> : !cuenta.lineas.length ? (
        <Text style={[tipo.tenue, { paddingVertical: 8 }]}>Todavía no se ha pedido nada.</Text>
      ) : cuenta.lineas.map((l) => {
        const [txt, tono] = PREP[l.prep ?? ""] ?? ["Sin preparación", "tenue"];
        return (
          <View key={l.id} style={s.linea}>
            <View style={s.cant}><Text style={[tipo.numero, { fontSize: 15 }]}>{l.cantidad}</Text></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[tipo.cuerpo, { fontFamily: "WybixSemi" }]} numberOfLines={2}>{l.nombre}</Text>
              {l.opciones.length > 0 && <Text style={tipo.tenue} numberOfLines={2}>{l.opciones.join(", ")}</Text>}
              {l.nota && <Text style={[tipo.tenue, { fontStyle: "italic" }]}>{l.nota}</Text>}
            </View>
            <View style={[s.pastilla, { backgroundColor: tono === "ok" ? t.exitoSuave : tono === "mal" ? t.peligroSuave : tono === "tenue" ? t.hundido : t.acentoSuave }]}>
              <Text style={[tipo.tenue, { fontSize: 12, fontFamily: "WybixSemi", color: tono === "ok" ? t.exito : tono === "mal" ? t.peligro : tono === "tenue" ? t.tenue : t.acentoTinta }]}>{txt}</Text>
            </View>
          </View>
        );
      })}
      {cuenta && (
        <View style={s.total}>
          <Text style={tipo.subtitulo}>Total</Text>
          <Text style={[tipo.numero, { fontSize: 22 }]}>{dinero(cuenta.total)}</Text>
        </View>
      )}
    </Tarjeta>
  );

  const porEnviar = pedido.length > 0 && (
    <Tarjeta estilo={{ padding: 18, gap: 8 }}>
      <Text style={tipo.etiqueta}>POR ENVIAR</Text>
      {pedido.map((l, i) => (
        <View key={l.origen} style={s.linea}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[tipo.cuerpo, { fontFamily: "WybixSemi" }]} numberOfLines={1}>{l.nombre}</Text>
            {l.opciones.length > 0 && <Text style={tipo.tenue} numberOfLines={1}>{l.opciones.map((o) => o.nombre).join(", ")}</Text>}
          </View>
          <Pulse accessibilityRole="button" accessibilityLabel={`Menos ${l.nombre}`} onPress={() => cambiar(i, -1)} style={s.paso}><Text style={s.pasoTxt}>−</Text></Pulse>
          <Text style={[tipo.numero, { minWidth: 24, textAlign: "center" }]}>{l.cantidad}</Text>
          <Pulse accessibilityRole="button" accessibilityLabel={`Más ${l.nombre}`} onPress={() => cambiar(i, 1)} style={s.paso}><Text style={s.pasoTxt}>+</Text></Pulse>
        </View>
      ))}
    </Tarjeta>
  );

  const acciones = (
    <View style={{ gap: 10 }}>
      {pedido.length > 0 ? (
        <Boton testID="mesero-enviar" titulo={`Enviar a preparación · ${dinero(totalPedido)}`} textoCargando="Enviando…" cargando={enviando} onPress={() => void enviar()} estilo={{ minHeight: 56 }} />
      ) : (
        <Boton testID="mesero-cobrar" titulo={cuenta?.total ? `Cobrar · ${dinero(cuenta.total)}` : "Cobrar"} deshabilitado={!puedeCobrar} onPress={() => setCobrando(true)} estilo={{ minHeight: 56 }} />
      )}
    </View>
  );

  const catalogo = (
    <View style={{ gap: 12, flex: ancho ? 1 : undefined }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {(menu?.categorias ?? []).map((k) => {
          const on = cat === k.id;
          return (
            <Pulse key={k.id} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => setCat(k.id)}
              style={[s.categoriaChip, on && { backgroundColor: t.elegido, borderColor: t.bordeFuerte }]}>
              <Text style={[tipo.subtitulo, { fontSize: 14, color: on ? t.texto : t.tenue }]}>{k.nombre}</Text>
            </Pulse>
          );
        })}
      </ScrollView>
      <View style={s.productos}>
        {productos.map((p) => (
          <View key={p.id} style={{ width: ancho ? "33.33%" : "50%", padding: 5 }}>
            <Pulse
              testID={`producto-${p.nombre}`}
              accessibilityRole="button"
              accessibilityLabel={`${p.nombre}, ${dinero(p.precio)}`}
              disabled={!p.disponible}
              onPress={() => (p.grupos.length ? setEligiendo(p) : agregar(p))}
              style={[s.producto, { opacity: p.disponible ? 1 : 0.45 }]}
            >
              <Text style={[tipo.subtitulo, { fontSize: 15 }]} numberOfLines={2}>{p.nombre}</Text>
              <Text style={[tipo.numero, { fontSize: 15, color: t.acentoTinta }]}>{p.disponible ? dinero(p.precio) : "Agotado"}</Text>
            </Pulse>
          </View>
        ))}
      </View>
    </View>
  );

  const titulo = mesa ? nombreMesa(mesa.nombre) : cuenta?.cuenta.titulo ?? "Mesa";
  const volver = (
    <Boton titulo="Mesas" variante="secundario" onPress={() => router.replace("/mesero/mesas")} estilo={{ minWidth: 110 }} />
  );

  return (
    <MarcoMesero seccion={null} titulo={titulo} derecha={volver}>
      {ancho ? (
        <View style={{ flex: 1, flexDirection: "row", gap: 16 }}>
          <ScrollView style={{ width: 400, flexGrow: 0 }} contentContainerStyle={{ gap: 12, paddingBottom: 16 }}>
            {aviso && <Aviso tono="exito" texto={aviso} />}
            {error && <Aviso tono="peligro" texto={error} />}
            {lineasCuenta}
            {porEnviar}
            {acciones}
          </ScrollView>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 16 }}>{catalogo}</ScrollView>
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 24 }}>
            {aviso && <Aviso tono="exito" texto={aviso} />}
            {error && <Aviso tono="peligro" texto={error} />}
            {lineasCuenta}
            {porEnviar}
            {catalogo}
          </ScrollView>
          <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>{acciones}</View>
        </View>
      )}

      <ElegirOpciones producto={eligiendo} menu={menu} alCerrar={() => setEligiendo(null)} alAgregar={(p, o) => { agregar(p, o); setEligiendo(null); }} />
      <Cobrar
        visible={cobrando}
        cuentaId={cuentaId}
        total={cuenta?.total ?? 0}
        alCerrar={() => setCobrando(false)}
        alCambiar={() => void cargarCuenta()}
        alTerminar={() => { setCobrando(false); void refrescar(); router.replace("/mesero/mesas"); }}
      />
    </MarcoMesero>
  );
}

/* ------------------------------------------------------------ opciones */
function ElegirOpciones({ producto, menu, alCerrar, alAgregar }: {
  producto: Producto | null; menu: MenuMesero | null; alCerrar: () => void; alAgregar: (p: Producto, o: Opcion[]) => void;
}) {
  const grupos = useMemo(() => (producto?.grupos ?? []).map((g) => menu?.grupos.find((x) => x.id === g)).filter(Boolean) as MenuMesero["grupos"], [producto, menu]);
  const [sel, setSel] = useState<Record<number, number[]>>({});
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { setSel({}); setError(null); }, [producto]);
  if (!producto) return null;
  const tocar = (g: MenuMesero["grupos"][number], id: number) => setSel((v) => {
    const lista = v[g.id] ?? [];
    if (lista.includes(id)) return { ...v, [g.id]: lista.filter((x) => x !== id) };
    if (g.max === 1) return { ...v, [g.id]: [id] };
    if (g.max && lista.length >= g.max) return v;
    return { ...v, [g.id]: [...lista, id] };
  });
  const listo = () => {
    const falta = grupos.find((g) => (g.requerido || g.min > 0) && (sel[g.id]?.length ?? 0) < Math.max(1, g.min || 0));
    if (falta) { setError(`Falta elegir ${falta.nombre}.`); return; }
    const opciones: Opcion[] = grupos.flatMap((g) => (sel[g.id] ?? []).map((id) => {
      const o = g.opciones.find((x) => x.id === id)!;
      return { optionId: id, nombre: o.nombre, delta: o.delta, quantity: 1 };
    }));
    alAgregar(producto, opciones);
  };
  return (
    <Sheet visible={!!producto} onClose={alCerrar} title={producto.nombre} subtitle={dinero(producto.precio)}
      footer={<Boton testID="opciones-agregar" titulo="Agregar a la orden" onPress={listo} />}>
      {grupos.map((g) => (
        <View key={g.id} style={{ gap: 8 }}>
          <Text style={tipo.etiqueta}>{`${g.nombre.toUpperCase()}${g.requerido || g.min > 0 ? " · OBLIGATORIO" : ""}${g.max > 1 ? ` · HASTA ${g.max}` : ""}`}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {g.opciones.map((o) => {
              const on = (sel[g.id] ?? []).includes(o.id);
              return (
                <Pulse key={o.id} active={on} disabled={!o.disponible} accessibilityRole="button" accessibilityState={{ selected: on, disabled: !o.disponible }}
                  onPress={() => tocar(g, o.id)} style={[s.chip, { opacity: o.disponible ? 1 : 0.45 }]}>
                  <Text style={[tipo.cuerpo, { fontFamily: on ? "WybixSemi" : "Wybix" }]}>{`${o.nombre}${o.delta ? ` +${dinero(o.delta)}` : ""}`}</Text>
                </Pulse>
              );
            })}
          </View>
        </View>
      ))}
      {error && <Aviso tono="peligro" texto={error} />}
    </Sheet>
  );
}

/* --------------------------------------------------------------- cobrar */
function Cobrar({ visible, cuentaId, total, alCerrar, alCambiar, alTerminar }: {
  visible: boolean; cuentaId: number; total: number; alCerrar: () => void; alCambiar: () => void; alTerminar: () => void;
}) {
  const { cliente } = useMesero();
  const [metodo, setMetodo] = useState<"EFECTIVO" | "TARJETA" | "TRANSFERENCIA">("EFECTIVO");
  const [pct, setPct] = useState<number | "otra">(0);
  const [otra, setOtra] = useState("");
  const [recibido, setRecibido] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hecho, setHecho] = useState<ResultadoCobro | null>(null);
  const clave = useRef(nuevaClave());
  useEffect(() => {
    if (visible) { setMetodo("EFECTIVO"); setPct(0); setOtra(""); setRecibido(""); setError(null); setHecho(null); clave.current = nuevaClave(); }
  }, [visible]);

  const propina = pct === "otra" ? r2(Number(otra.replace(",", ".")) || 0) : r2(total * pct / 100);
  const aCobrar = r2(total + propina);
  const rec = Number(recibido.replace(",", "."));
  const cambio = metodo === "EFECTIVO" && recibido !== "" && Number.isFinite(rec) ? r2(rec - aCobrar) : null;
  const falta = cambio != null && cambio < 0;

  const confirmar = async () => {
    if (!cliente || busy || falta) return;
    setBusy(true); setError(null);
    try {
      const r = await cliente.accion<ResultadoCobro>("COBRAR", {
        cuentaId, metodo, total, propina, clave: clave.current, recibido: metodo === "EFECTIVO" && recibido !== "" ? rec : null,
      }, clave.current);
      setHecho(r);
    } catch (e) {
      const m = (e as Error).message;
      setError(m);
      if (/cambió/i.test(m)) alCambiar();
    } finally { setBusy(false); }
  };

  if (hecho)
    return (
      <Sheet visible={visible} onClose={alTerminar} title="Mesa cobrada"
        subtitle={`${dinero(hecho.total)}${hecho.propina ? ` + ${dinero(hecho.propina)} de propina` : ""}`}
        footer={<Boton testID="cobro-listo" titulo="Listo" onPress={alTerminar} />}>
        {hecho.cambio != null && (
          <View style={s.cambio}>
            <Text style={tipo.subtitulo}>Cambio</Text>
            <Text style={[tipo.numero, { fontSize: 30 }]}>{dinero(hecho.cambio)}</Text>
          </View>
        )}
        {hecho.enBolsa > 0 && <Aviso tono="exito" texto={`${dinero(hecho.enBolsa)} quedan en tu bolsa para entregar en caja.`} />}
      </Sheet>
    );

  return (
    <Sheet visible={visible} onClose={alCerrar} busy={busy} title="Cobrar la mesa" subtitle={`Cuenta ${dinero(total)}`} maxWidth={560}
      footer={<Boton testID="cobro-confirmar" titulo={`Cobrar ${dinero(aCobrar)}`} textoCargando="Cobrando…" cargando={busy} deshabilitado={falta} onPress={() => void confirmar()} estilo={{ minHeight: 56 }} />}>
      <Text style={tipo.etiqueta}>¿CÓMO PAGA?</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {METODOS.map(([v, txt, icono]) => (
          <Pulse key={v} testID={`metodo-${v}`} active={metodo === v} accessibilityRole="radio" accessibilityState={{ checked: metodo === v }}
            onPress={() => setMetodo(v)} style={[s.metodo]}>
            <Ionicons name={icono} size={20} color={t.texto} />
            <Text style={[tipo.subtitulo, { fontSize: 14 }]} numberOfLines={1}>{txt}</Text>
          </Pulse>
        ))}
      </View>

      <Text style={[tipo.etiqueta, { marginTop: 4 }]}>PROPINA</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {([[0, "Sin propina"], [10, "10 %"], [15, "15 %"], ["otra", "Otra"]] as const).map(([v, txt]) => (
          <Pulse key={String(v)} testID={`propina-${v}`} active={pct === v} accessibilityRole="radio" accessibilityState={{ checked: pct === v }}
            onPress={() => setPct(v)} style={s.chip}>
            <Text style={[tipo.cuerpo, { fontFamily: pct === v ? "WybixSemi" : "Wybix" }]}>{txt}</Text>
          </Pulse>
        ))}
      </View>
      {pct === "otra" && (
        <TextInput value={otra} onChangeText={setOtra} keyboardType="decimal-pad" placeholder="$0.00" placeholderTextColor={t.tenue}
          accessibilityLabel="Propina" style={s.input} />
      )}
      {propina > 0 && <Text style={tipo.tenue}>{`Propina: ${dinero(propina)}`}</Text>}

      {metodo === "EFECTIVO" && (
        <View style={{ gap: 8, marginTop: 4 }}>
          <Text style={tipo.etiqueta}>¿CON CUÁNTO PAGA?</Text>
          <View style={s.recibido}>
            <Text style={[tipo.numero, { fontSize: 28, color: recibido ? t.texto : t.tenue }]}>{recibido ? dinero(rec || 0) : dinero(aCobrar)}</Text>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {[aCobrar, 200, 500, 1000].filter((v, i) => i === 0 || v > aCobrar).map((v, i) => (
              <Pulse key={`${v}-${i}`} onPress={() => setRecibido(String(v))} accessibilityRole="button" style={s.chip}>
                <Text style={tipo.cuerpo}>{i === 0 ? "Exacto" : dinero(v)}</Text>
              </Pulse>
            ))}
          </View>
          <Teclado alPulsar={(k) => setRecibido((v) => (k === "⌫" ? v.slice(0, -1) : k === "." && v.includes(".") ? v : `${v}${k}`.slice(0, 9)))} />
          {cambio != null && (
            <View style={s.cambio}>
              <Text style={[tipo.subtitulo, falta && { color: t.peligro }]}>{falta ? "Falta" : "Cambio"}</Text>
              <Text style={[tipo.numero, { fontSize: 26 }, falta && { color: t.peligro }]}>{dinero(Math.abs(cambio))}</Text>
            </View>
          )}
        </View>
      )}
      {error && <Aviso tono="peligro" texto={error} />}
    </Sheet>
  );
}

const s = StyleSheet.create({
  linea: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderColor: t.hundido },
  cant: { width: 34, height: 34, borderRadius: 10, backgroundColor: t.hundido, alignItems: "center", justifyContent: "center" },
  pastilla: { borderRadius: 999, paddingHorizontal: 10, minHeight: 26, justifyContent: "center" },
  total: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingTop: 10 },
  paso: { width: 44, height: 44, borderRadius: 12, backgroundColor: t.elegido, alignItems: "center", justifyContent: "center" },
  pasoTxt: { fontSize: 22, color: t.texto, fontWeight: "600" },
  categoriaChip: { minHeight: 44, borderRadius: 999, borderWidth: 1, borderColor: t.borde, backgroundColor: t.superficie, paddingHorizontal: 16, justifyContent: "center" },
  productos: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -5 },
  producto: { minHeight: 96, borderRadius: 20, borderWidth: 1, borderColor: t.borde, backgroundColor: t.hundido, padding: 14, justifyContent: "space-between", gap: 8 },
  chip: { backgroundColor: t.hundido, borderRadius: 999, paddingHorizontal: 16, minHeight: 48, justifyContent: "center" },
  metodo: { flex: 1, minHeight: 64, borderRadius: 16, backgroundColor: t.hundido, alignItems: "center", justifyContent: "center", gap: 4 },
  recibido: { minHeight: 60, borderRadius: 16, borderWidth: 1, borderColor: t.borde, backgroundColor: t.fondo, justifyContent: "center", paddingHorizontal: 16 },
  cambio: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 6 },
  input: { borderWidth: 1, borderColor: t.borde, borderRadius: 14, backgroundColor: t.superficie, paddingHorizontal: 14, minHeight: 50, fontSize: 16, color: t.texto },
});
