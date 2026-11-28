/**
 * EL SALÓN (0097). Todas las mesas: las mías primero, las libres y, con
 * «Todo el salón», las de los demás (cualquiera las puede atender y cobrar).
 * Cada mesa dice su total, cuánto hay en cocina y si algo está listo.
 */
import { useState } from "react";
import { View, Text, ScrollView, StyleSheet, useWindowDimensions } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Pulse, Aviso, dinero, pos as t, tipo } from "../../../components/ui";
import { MarcoMesero } from "../../../components/MarcoMesero";
import { useAncho } from "../../../components/Marco";
import { nombreMesa, useMesero } from "../../../lib/mesero";
import type { MesaMesero } from "@wybix/api";



export default function Mesas() {
  const router = useRouter();
  const ancho = useAncho();
  const { width } = useWindowDimensions();
  const { estado, cliente, refrescar } = useMesero();
  const [filtro, setFiltro] = useState<"mias" | "todas" | null>(null);
  const [abriendo, setAbriendo] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  useFocusEffect(useCallback(() => { void refrescar(); }, [refrescar]));

  const r = estado?.reposo;
  const f = filtro ?? (r?.asignadas ? "mias" : "todas");
  const mesas = (estado?.mesas ?? []).filter((m) => f === "todas" || m.mia || m.estado === "LIBRE");
  const sig = r?.siguiente ? estado?.mesas.find((m) => m.id === r.siguiente!.mesaId) ?? null : null;
  const columnas = ancho ? Math.max(3, Math.floor((width - 290) / 210)) : width >= 560 ? 3 : 2;

  const abrir = async (m: MesaMesero) => {
    if (!cliente || abriendo) return;
    setError(null);
    let cuentaId = m.cuentaId;
    if (m.estado === "LIBRE" || !cuentaId) {
      setAbriendo(m.id);
      try { cuentaId = (await cliente.accion<{ cuentaId: number }>("ABRIR_MESA", { mesaId: m.id })).cuentaId; void refrescar(); }
      catch (e) { setError((e as Error).message); return; }
      finally { setAbriendo(null); }
    }
    router.push({ pathname: "/mesero/mesa", params: { cuentaId: String(cuentaId), mesaId: String(m.id) } });
  };

  const segmento = (
    <View accessibilityRole="radiogroup" accessibilityLabel="Qué mesas ver" style={s.selector}>
      {([["mias", "Mis mesas y libres"], ["todas", "Todo el salón"]] as const).map(([v, txt]) => {
        const on = f === v;
        return (
          <Pulse key={v} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setFiltro(v)}
            style={[s.segmento, on && { backgroundColor: t.texto }]}>
            <Text style={[tipo.subtitulo, { fontSize: 14, color: on ? t.fondo : t.tenue }]} numberOfLines={1}>{txt}</Text>
          </Pulse>
        );
      })}
    </View>
  );

  return (
    <MarcoMesero seccion="mesas" titulo="Mesas" derecha={segmento}>
      <ScrollView contentContainerStyle={{ padding: ancho ? 0 : 16, paddingBottom: 24, gap: 14 }}>
        <Text style={tipo.tenue}>
          {`${r?.asignadas ?? 0} ${r?.asignadas === 1 ? "mesa tuya" : "mesas tuyas"} · ${r?.ocupadas ?? 0} ocupadas · ${r?.libres ?? 0} libres`}
        </Text>
        {error && <Aviso tono="peligro" texto={error} />}
        {sig && (
          <Pulse accessibilityRole="button" accessibilityLabel={`Siguiente atención: ${nombreMesa(sig.nombre)}`} onPress={() => void abrir(sig)} style={s.siguiente}>
            <Ionicons name={r!.siguiente!.listas ? "notifications" : "time-outline"} size={26} color={t.acentoTexto} />
            <View style={{ flex: 1 }}>
              <Text style={[tipo.etiqueta, { color: t.acentoTexto }]}>SIGUIENTE ATENCIÓN</Text>
              <Text style={[tipo.subtitulo, { color: t.acentoTexto, fontSize: 20 }]}>{nombreMesa(sig.nombre)}</Text>
            </View>
            <Text style={[tipo.cuerpo, { color: t.acentoTexto }]}>{r!.siguiente!.listas ? "Hay algo listo para servir" : `${sig.minutos ?? 0} min abierta`}</Text>
          </Pulse>
        )}
        {!estado ? <Text style={tipo.tenue}>Cargando el salón…</Text> : !mesas.length ? (
          <Aviso texto="No hay mesas en tus áreas." />
        ) : (
          <View style={s.rejilla}>
            {mesas.map((m) => {
              const libre = m.estado === "LIBRE";
              return (
                <View key={m.id} style={{ width: `${100 / columnas}%`, padding: 6 }}>
                  <Pulse
                    testID={`mesa-${m.nombre}`}
                    accessibilityRole="button"
                    accessibilityLabel={`${nombreMesa(m.nombre)}, ${libre ? "libre" : `${dinero(m.total)}${m.listas ? ", algo listo para servir" : ""}`}`}
                    disabled={abriendo != null}
                    onPress={() => void abrir(m)}
                    style={[s.mesa, m.mia && { borderColor: t.acento, borderWidth: 2 }, libre && { backgroundColor: t.fondo, borderStyle: "dashed" }]}
                  >
                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                      <Text style={[tipo.subtitulo, { fontSize: 20 }]} numberOfLines={1}>{nombreMesa(m.nombre)}</Text>
                      {m.listas > 0 && <View style={[s.pastilla, { backgroundColor: t.exitoSuave }]}><Text style={[tipo.tenue, { color: t.exito, fontFamily: "WybixSemi" }]}>Listo</Text></View>}
                    </View>
                    <Text style={tipo.tenue} numberOfLines={1}>{m.area ?? ""}</Text>
                    {abriendo === m.id ? <Text style={[tipo.tenue, { marginTop: 8 }]}>Abriendo…</Text> : libre ? (
                      <Text style={[tipo.cuerpo, { color: t.tenue, marginTop: 8 }]}>Libre</Text>
                    ) : (
                      <View style={{ marginTop: 8, gap: 2 }}>
                        <Text style={[tipo.numero, { fontSize: 22 }]}>{dinero(m.total)}</Text>
                        <Text style={tipo.tenue} numberOfLines={1}>
                          {`${m.lineas} ${m.lineas === 1 ? "producto" : "productos"}${m.pendientes ? ` · ${m.pendientes} en cocina` : ""}`}
                        </Text>
                      </View>
                    )}
                  </Pulse>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </MarcoMesero>
  );
}

const s = StyleSheet.create({
  selector: { flexDirection: "row", gap: 6, backgroundColor: t.superficie, borderRadius: 16, padding: 5, borderWidth: 1, borderColor: t.borde },
  segmento: { minHeight: 44, borderRadius: 12, paddingHorizontal: 14, justifyContent: "center" },
  siguiente: {
    flexDirection: "row", alignItems: "center", gap: 14, minHeight: 72, borderRadius: 20, paddingHorizontal: 18,
    backgroundColor: t.acento,
  },
  rejilla: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -6 },
  mesa: { minHeight: 132, borderRadius: 20, borderWidth: 1, borderColor: t.borde, backgroundColor: t.superficie, padding: 16 },
  pastilla: { borderRadius: 999, paddingHorizontal: 10, minHeight: 24, justifyContent: "center" },
});
