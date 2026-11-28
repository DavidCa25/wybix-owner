/**
 * ¿QUIÉN ATIENDE? — el mesero entra con su PIN (0097).
 * El mismo diseño B «pantalla de bloqueo» de la caja (app/entrar.tsx): las
 * personas en círculos, el PIN debajo y la barra oscura abajo. Las personas y
 * el PIN los valida la computadora principal (Local Host).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Guide, LogoWybix } from "@wybix/ui";
import { Pulse, Aviso, Boton, Puntos, Teclado, teclear, pos as t, tipo } from "../../components/ui";
import { Avatar } from "../../components/Avatar";
import { useMesero } from "../../lib/mesero";

const hora = (d: Date) => d.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });

export default function EntrarMesero() {
  const { width, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const compacto = width < 700 || fontScale > 1.3;
  const router = useRouter();
  const { cliente, config, entrar, enLinea } = useMesero();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [lista, setLista] = useState<Array<{ id: number; nombre: string }>>([]);
  const [cargandoLista, setCargandoLista] = useState(true);
  const [elegido, setElegido] = useState<number | null>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ahora, setAhora] = useState(() => new Date());

  const cargar = useCallback(async () => {
    if (!cliente) return;
    setCargandoLista(true);
    try { setLista(await cliente.personas()); setError(null); }
    catch (e) { setError((e as Error).message); }
    finally { setCargandoLista(false); }
  }, [cliente]);
  useEffect(() => { void cargar(); }, [cargar]);
  useEffect(() => { const id = setInterval(() => setAhora(new Date()), 30_000); return () => clearInterval(id); }, []);

  const confirmar = async () => {
    if (!elegido || pin.length < 4 || lock.current) return;
    lock.current = true; setBusy(true);
    try {
      await entrar(elegido, pin);
      setPin("");
      router.replace("/mesero/mesas");
    } catch (e) {
      setPin("");
      setError((e as Error).message || "No se pudo entrar.");
    } finally { lock.current = false; setBusy(false); }
  };

  const persona = lista.find((p) => p.id === elegido);
  const cara = error ? "error" : busy || pin.length > 0 ? "atencion" : "reposo";
  const avatar = compacto ? 64 : 84;

  return (
    <View style={{ flex: 1, backgroundColor: t.fondo }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + (compacto ? 16 : 22), paddingHorizontal: compacto ? 16 : 32, paddingBottom: 24, gap: compacto ? 20 : 24 }}
      >
        <View style={s.cabecera}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flexShrink: 1 }}>
            <View style={[s.insignia, { backgroundColor: t.riel, borderWidth: 1, borderColor: t.borde }]} accessibilityElementsHidden>
              <LogoWybix size={28} />
            </View>
            <View style={{ flexShrink: 1 }}>
              <Text style={[tipo.subtitulo, { fontSize: 16 }]} numberOfLines={1}>{config?.nombre || "Tablet de mesero"}</Text>
              <Text style={tipo.tenue} numberOfLines={1}>Mesero · con Wybix POS Mobile</Text>
            </View>
          </View>
          <Text style={[tipo.numero, { color: t.tenue, fontSize: 16 }]}>{hora(ahora)}</Text>
        </View>

        <View style={{ alignItems: "center", gap: compacto ? 18 : 22 }}>
          <View style={{ alignItems: "center", gap: 6 }}>
            <Guide cara={cara} size={compacto ? 72 : 88} etiqueta={null} />
            <Text accessibilityRole="header" style={[tipo.titulo, { fontSize: compacto ? 28 : 34, textAlign: "center" }]}>¿Quién atiende?</Text>
            <Text
              accessibilityLiveRegion={error ? "assertive" : "polite"}
              style={[tipo.tenue, { fontSize: 14, textAlign: "center" }, error ? { color: t.peligro, fontFamily: "WybixSemi" } : null]}
            >
              {error ?? (persona ? `Escribe tu PIN, ${persona.nombre}.` : "Toca tu nombre para escribir tu PIN.")}
            </Text>
          </View>

          {lista.length ? (
            <View style={[s.gente, { gap: compacto ? 14 : 22 }]}>
              {lista.map((p) => {
                const sel = elegido === p.id;
                return (
                  <Pulse
                    key={p.id}
                    disabled={busy}
                    testID={`mesero-${p.nombre}`}
                    accessibilityRole="button"
                    accessibilityLabel={p.nombre}
                    accessibilityState={{ selected: sel, disabled: busy }}
                    onPress={() => { setElegido(p.id); setPin(""); setError(null); }}
                    style={[s.persona, { width: avatar + 32, opacity: elegido && !sel ? 0.55 : 1 }]}
                  >
                    <View style={[s.avatar, { width: avatar, height: avatar, borderRadius: avatar / 2, borderColor: sel ? t.acento : "transparent" }]}>
                      <Avatar uuid={`acceso-${p.id}`} nombre={p.nombre} size={avatar - 10} />
                    </View>
                    <Text style={[tipo.subtitulo, { fontSize: 15, textAlign: "center" }]} numberOfLines={1}>{p.nombre}</Text>
                  </Pulse>
                );
              })}
            </View>
          ) : !cargandoLista ? (
            <View style={{ width: "100%", maxWidth: 560, gap: 10 }}>
              <Aviso texto="Nadie tiene PIN de mesero todavía. En la computadora: Configuración › Dispositivos locales › Personas, dale su PIN a cada mesero." />
              <Boton titulo="Volver a buscar" variante="secundario" onPress={() => void cargar()} />
            </View>
          ) : null}

          <View style={{ width: "100%", maxWidth: compacto ? 420 : 380, gap: 8, opacity: persona ? 1 : 0.45 }}>
            <Puntos n={pin.length} />
            <Teclado
              disabled={busy || !persona}
              extra={null}
              alto={compacto ? 56 : 60}
              alPulsar={(k) => { setError(null); setPin((v) => teclear(v, k, 8)); }}
            />
          </View>
        </View>
      </ScrollView>

      <View style={[s.barra, { marginHorizontal: compacto ? 12 : 20, marginBottom: insets.bottom + (compacto ? 10 : 20), paddingLeft: compacto ? 16 : 22 }]}>
        <View style={{ flex: 1, minWidth: 0 }}>
          {!compacto && <Text style={[tipo.tenue, { fontSize: 12 }]}>Computadora principal</Text>}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: enLinea ? t.exito : t.aviso }} />
            <Text style={[tipo.subtitulo, { fontSize: compacto ? 14 : 15 }]} numberOfLines={1}>{enLinea ? "Conectada" : "Sin conexión"}</Text>
          </View>
        </View>
        <Boton
          testID="mesero-entrar"
          titulo={persona && !compacto ? `Entrar como ${persona.nombre}` : "Entrar"}
          textoCargando="Verificando…"
          cargando={busy}
          onPress={confirmar}
          deshabilitado={!persona || pin.length < 4}
          estilo={{ minWidth: compacto ? 120 : 220, minHeight: 52, borderRadius: 14 }}
        />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  cabecera: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 16 },
  insignia: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  gente: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", maxWidth: 900 },
  persona: { alignItems: "center", gap: 8, paddingVertical: 4, borderRadius: 16 },
  avatar: { alignItems: "center", justifyContent: "center", borderWidth: 3 },
  barra: {
    flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 20, paddingVertical: 10, paddingRight: 10,
    backgroundColor: t.riel, borderWidth: 1, borderColor: t.borde,
  },
});
