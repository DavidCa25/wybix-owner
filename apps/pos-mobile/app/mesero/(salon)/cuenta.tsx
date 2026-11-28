/**
 * MI CUENTA (0097): lo que lleva cobrado el mesero en el turno.
 * Cobrado y por método, propinas, el efectivo que trae para entregar en caja
 * (y si le faltó o sobró en entregas anteriores) y sus cobros, del último al
 * primero. Aquí también se desvincula la tablet.
 */
import { useCallback, useState } from "react";
import { View, Text, ScrollView, StyleSheet } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import type { MiCuentaMesero } from "@wybix/api";
import { Aviso, Boton, Sheet, Tarjeta, dinero, pos as t, tipo } from "../../../components/ui";
import { MarcoMesero } from "../../../components/MarcoMesero";
import { useAncho } from "../../../components/Marco";
import { nombreMesa, useMesero } from "../../../lib/mesero";

const METODO: Record<string, string> = { EFECTIVO: "Efectivo", TARJETA: "Tarjeta", TRANSFERENCIA: "Transferencia" };
const hora = (h: string) => new Date(h).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });

export default function MiCuenta() {
  const ancho = useAncho();
  const router = useRouter();
  const { cliente, desvincular } = useMesero();
  const [mia, setMia] = useState<MiCuentaMesero | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [baja, setBaja] = useState(false);

  const cargar = useCallback(async () => {
    if (!cliente) return;
    setCargando(true);
    try { setMia(await cliente.miCuenta()); setError(null); }
    catch (e) { setError((e as Error).message); }
    finally { setCargando(false); }
  }, [cliente]);
  useFocusEffect(useCallback(() => { void cargar(); }, [cargar]));

  const r = mia?.resumen;
  const fila = (txt: string, valor: string, fuerte = false, testID?: string) => (
    <View style={s.fila} testID={testID}>
      <Text style={fuerte ? tipo.subtitulo : tipo.cuerpo}>{txt}</Text>
      <Text style={[tipo.numero, fuerte && { fontSize: 22 }]}>{valor}</Text>
    </View>
  );
  const actualizar = <Boton titulo="Actualizar" variante="secundario" cargando={cargando} textoCargando="Leyendo…" onPress={() => void cargar()} estilo={{ minWidth: 120 }} />;

  return (
    <MarcoMesero seccion="cuenta" titulo="Mi cuenta" derecha={actualizar}>
      <ScrollView contentContainerStyle={{ padding: ancho ? 0 : 16, paddingBottom: 24, gap: 14 }}>
        {error && <Aviso tono="peligro" texto={error} />}
        {!r ? <Text style={tipo.tenue}>Leyendo tu cuenta…</Text> : (
          <View style={{ flexDirection: ancho ? "row" : "column", gap: 14, alignItems: "flex-start" }}>
            <View style={{ flex: ancho ? 1 : undefined, width: ancho ? undefined : "100%", gap: 14 }}>
              <Tarjeta estilo={{ padding: 20, gap: 4 }}>
                <Text style={tipo.etiqueta}>{`HOY · ${r.mesas} ${r.mesas === 1 ? "MESA COBRADA" : "MESAS COBRADAS"}`}</Text>
                {fila("Cobrado", dinero(r.cobrado), true, "micuenta-cobrado")}
                {fila("En efectivo", dinero(r.efectivo))}
                {fila("Con tarjeta", dinero(r.tarjeta))}
                {r.transferencia > 0 && fila("Por transferencia", dinero(r.transferencia))}
                {fila("Propinas", dinero(r.propinas))}
              </Tarjeta>
              <Tarjeta estilo={{ padding: 20, gap: 6, borderColor: r.porEntregar > 0 ? t.acento : t.borde, borderWidth: r.porEntregar > 0 ? 2 : 1 }}>
                <Text style={tipo.etiqueta}>TU EFECTIVO</Text>
                {fila("Traes para entregar", dinero(r.porEntregar), true, "micuenta-entregar")}
                {r.entregado > 0 && fila("Ya entregaste", dinero(r.entregado))}
                {r.diferencia !== 0 && (
                  <Text style={[tipo.cuerpo, { color: r.diferencia < 0 ? t.peligro : t.exito, fontFamily: "WybixSemi" }]}>
                    {`${r.diferencia < 0 ? "Te faltó" : "Te sobró"} ${dinero(Math.abs(r.diferencia))} en tus entregas`}
                  </Text>
                )}
                <Text style={tipo.tenue}>Lo entregas en caja al terminar tu turno.</Text>
              </Tarjeta>
            </View>
            <Tarjeta estilo={{ flex: ancho ? 1 : undefined, width: ancho ? undefined : "100%", padding: 20, gap: 2 }}>
              <Text style={tipo.etiqueta}>TUS COBROS</Text>
              {!mia!.cobros.length ? <Text style={[tipo.tenue, { paddingVertical: 8 }]}>Todavía no has cobrado ninguna mesa.</Text> : mia!.cobros.map((c) => (
                <View key={c.ventaId} style={s.cobro}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[tipo.cuerpo, { fontFamily: "WybixSemi" }]} numberOfLines={1}>{nombreMesa(c.mesa)}</Text>
                    <Text style={tipo.tenue} numberOfLines={1}>{`${hora(c.hora)} · ${METODO[c.metodo] ?? c.metodo}${c.propina ? ` · propina ${dinero(c.propina)}` : ""}`}</Text>
                  </View>
                  <Text style={tipo.numero}>{dinero(c.total)}</Text>
                </View>
              ))}
            </Tarjeta>
          </View>
        )}
        <Boton titulo="Desvincular esta tablet" variante="fantasma" onPress={() => setBaja(true)} estilo={{ alignSelf: "flex-start" }} />
      </ScrollView>

      <Sheet visible={baja} onClose={() => setBaja(false)} title="Desvincular la tablet"
        subtitle="Deja de ser tablet de mesero de este negocio."
        footer={<View style={{ flexDirection: "row", gap: 10 }}>
          <Boton titulo="Cancelar" variante="secundario" onPress={() => setBaja(false)} estilo={{ flex: 1 }} />
          <Boton titulo="Desvincular" variante="peligro" onPress={async () => { await desvincular(); setBaja(false); router.replace("/enrolar"); }} estilo={{ flex: 1 }} />
        </View>}>
        <Text style={tipo.cuerpo}>Tus cobros ya están en la computadora principal: no se pierde nada. Para volver a usarla, escanea otra vez el QR de Mesero.</Text>
      </Sheet>
    </MarcoMesero>
  );
}

const s = StyleSheet.create({
  fila: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 40, borderBottomWidth: 1, borderColor: t.hundido },
  cobro: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderColor: t.hundido },
});
