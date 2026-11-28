/**
 * EL SALÓN DEL MESERO (0097): Mesas y Mi cuenta, con el MISMO dock de la
 * caja en celular (Wybix Guide a la izquierda con la cara de la conexión).
 * En tablet cada pantalla lleva su columna (components/MarcoMesero).
 */
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Redirect, Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Guide } from "@wybix/ui";
import { pos as t, tipo } from "../../../components/ui";
import { useAncho } from "../../../components/Marco";
import { SECCIONES_MESERO } from "../../../components/MarcoMesero";
import { useMesero } from "../../../lib/mesero";

function Dock({ state, descriptors, navigation }: BottomTabBarProps) {
  const ancho = useAncho();
  const insets = useSafeAreaInsets();
  const { enLinea } = useMesero();
  if (ancho) return null;
  return (
    <View style={{ paddingHorizontal: 12, paddingTop: 6, paddingBottom: insets.bottom + 10, backgroundColor: t.fondo, alignItems: "center" }}>
      <View accessibilityRole="tablist" style={s.dock}>
        <View style={{ width: 40, alignItems: "center", justifyContent: "center" }}>
          <Guide cara={enLinea ? "reposo" : "atencion"} size={32} etiqueta={`Wybix Guide. ${enLinea ? "Conectada" : "Sin conexión"}`} />
        </View>
        {SECCIONES_MESERO.map((x) => {
          const i = state.routes.findIndex((r) => r.name === x.id);
          if (i < 0) return null;
          const route = state.routes[i];
          const active = state.index === i;
          const color = active ? t.texto : t.tenue;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={descriptors[route.key].options.title}
              onPress={() => {
                const e = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
                if (!active && !e.defaultPrevented) navigation.navigate(route.name, route.params);
              }}
              style={[s.item, active && { backgroundColor: t.elegido }]}
            >
              <Ionicons name={x.icono} size={21} color={color} />
              <Text style={[tipo.tenue, { color, fontSize: 10, fontFamily: active ? "WybixSemi" : "Wybix" }]} numberOfLines={1}>{x.corto}</Text>
              {active && <View style={s.raya} />}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function SalonLayout() {
  const { sesion, cargando } = useMesero();
  if (!cargando && !sesion) return <Redirect href="/mesero/entrar" />;
  return (
    <Tabs tabBar={(p) => <Dock {...p} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="mesas" options={{ title: "Mesas" }} />
      <Tabs.Screen name="cuenta" options={{ title: "Mi cuenta" }} />
      {/* Se entra tocando una mesa: no es una sección del dock. */}
      <Tabs.Screen name="mesa" options={{ title: "Mesa", href: null }} />
    </Tabs>
  );
}

const s = StyleSheet.create({
  dock: {
    width: "100%", maxWidth: 560, flexDirection: "row", alignItems: "center", gap: 2, padding: 7,
    borderRadius: 26, borderWidth: 1, borderColor: t.borde, backgroundColor: t.riel,
    shadowColor: "#060B11", shadowOpacity: 0.6, shadowRadius: 26, shadowOffset: { width: 0, height: 14 }, elevation: 14,
  },
  item: { flex: 1, height: 54, borderRadius: 18, alignItems: "center", justifyContent: "center", gap: 3 },
  raya: { position: "absolute", bottom: 4, width: 14, height: 2.5, borderRadius: 2, backgroundColor: t.wybix },
});
