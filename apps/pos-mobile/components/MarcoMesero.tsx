/**
 * MARCO DEL MESERO (0097): el mismo diseño Fusión de la caja (components/Marco).
 * Tablet: columna con el negocio, Mesas y Mi cuenta, la red con Wybix Guide y
 * quién atiende; a la derecha, el título y el contenido. Celular: cabecera
 * clara con lo mismo y el dock abajo (lo pone el layout del salón).
 */
import type { ReactNode } from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Guide, LogoWybix } from "@wybix/ui";
import { pos as t, tipo } from "./ui";
import { Avatar } from "./Avatar";
import { useAncho } from "./Marco";
import { useMesero } from "../lib/mesero";

export type SeccionMesero = "mesas" | "cuenta";
export const SECCIONES_MESERO: Array<{ id: SeccionMesero; titulo: string; corto: string; icono: keyof typeof Ionicons.glyphMap }> = [
  { id: "mesas", titulo: "Mesas", corto: "Mesas", icono: "grid-outline" },
  { id: "cuenta", titulo: "Mi cuenta", corto: "Mi cuenta", icono: "wallet-outline" },
];

export function MarcoMesero({ seccion, titulo, derecha, children }: {
  seccion: SeccionMesero | null; titulo: string; derecha?: ReactNode; children: ReactNode;
}) {
  const ancho = useAncho();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { config, sesion, enLinea, refrescar, salir, acceso } = useMesero();
  const nombre = sesion?.persona.nombre ?? "";
  const lugar = config?.nombre || "Tablet de mesero";
  const red = enLinea ? { texto: "Conectada", color: t.exito } : { texto: "Sin conexión", color: t.aviso };
  const cambiarPersona = async () => { await salir(); router.replace("/mesero/entrar"); };
  const avatarUuid = acceso != null ? `acceso-${acceso}` : `persona-${nombre}`;

  const insignia = (
    <View style={[s.insignia, { backgroundColor: t.riel, borderWidth: 1, borderColor: t.borde }]} accessibilityElementsHidden>
      <LogoWybix size={26} />
    </View>
  );
  const chipRed = (
    <Pressable accessibilityRole="button" accessibilityLabel={`${red.texto}. Actualizar`} onPress={() => void refrescar()} style={ancho ? s.redTablet : s.redCel}>
      {ancho
        ? <Guide cara={enLinea ? "reposo" : "atencion"} size={34} etiqueta={null} />
        : <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: red.color }} />}
      <Text style={[tipo.tenue, { fontSize: ancho ? 13 : 12, flexShrink: 1 }]} numberOfLines={1}>{red.texto}</Text>
    </Pressable>
  );

  if (!ancho)
    return (
      <View style={{ flex: 1, backgroundColor: t.fondo, paddingTop: insets.top }}>
        <View style={s.cabeceraCel}>
          {insignia}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text accessibilityRole="header" style={[tipo.subtitulo, { fontSize: 17 }]} numberOfLines={1}>{titulo}</Text>
            <Text style={[tipo.tenue, { fontSize: 11 }]} numberOfLines={1}>{lugar}</Text>
          </View>
          {chipRed}
          <Pressable accessibilityRole="button" accessibilityLabel={`Cambiar de persona: ${nombre}`} onPress={cambiarPersona} style={s.personaCel}>
            <Avatar uuid={avatarUuid} nombre={nombre} size={36} />
          </Pressable>
        </View>
        {derecha && <View style={{ paddingHorizontal: 16, paddingBottom: 8, alignItems: "flex-start" }}>{derecha}</View>}
        <View style={{ flex: 1 }}>{children}</View>
      </View>
    );

  return (
    <View style={{ flex: 1, flexDirection: "row", gap: 16, padding: 16, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16, backgroundColor: t.fondo }}>
      <View style={{ width: 210, gap: 10 }}>
        <View style={s.tarjetaNegocio}>
          {insignia}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[tipo.subtitulo, { fontSize: 15 }]} numberOfLines={1}>Mesero</Text>
            <Text style={[tipo.tenue, { fontSize: 11 }]} numberOfLines={1}>{lugar}</Text>
          </View>
        </View>
        <View accessibilityRole="tablist" style={{ gap: 10 }}>
          {SECCIONES_MESERO.map((x) => {
            const on = x.id === seccion;
            return (
              <Pressable
                key={x.id}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                accessibilityLabel={x.titulo}
                testID={`seccion-${x.id}`}
                onPress={() => { if (!on) router.navigate(`/mesero/${x.id}`); }}
                style={[s.seccion, on && { backgroundColor: t.elegido, borderColor: t.bordeFuerte }]}
              >
                <Ionicons name={x.icono} size={19} color={on ? t.texto : t.tenue} />
                <Text style={[tipo.subtitulo, { fontSize: 15, color: on ? t.texto : t.tenue }]} numberOfLines={1}>{x.titulo}</Text>
                {on && <View style={s.raya} />}
              </Pressable>
            );
          })}
        </View>
        <View style={{ flex: 1 }} />
        {chipRed}
        <Pressable accessibilityRole="button" accessibilityLabel={`Cambiar de persona: ${nombre}`} onPress={cambiarPersona} style={s.persona}>
          <Avatar uuid={avatarUuid} nombre={nombre} size={36} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[tipo.subtitulo, { fontSize: 14 }]} numberOfLines={1}>{nombre}</Text>
            <Text style={[tipo.tenue, { fontSize: 11 }]}>Cambiar de persona</Text>
          </View>
        </Pressable>
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 14 }}>
        <View style={s.cabecera}>
          <Text accessibilityRole="header" style={[tipo.titulo, { flex: 1, fontSize: 30, letterSpacing: -0.8 }]} numberOfLines={1}>{titulo}</Text>
          {derecha}
        </View>
        <View style={{ flex: 1 }}>{children}</View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  insignia: { width: 38, height: 38, borderRadius: 11, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  tarjetaNegocio: {
    minHeight: 64, borderRadius: 20, backgroundColor: t.riel, borderWidth: 1, borderColor: t.borde,
    flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12,
  },
  raya: { position: "absolute", left: 0, top: 16, bottom: 16, width: 3, borderRadius: 2, backgroundColor: t.wybix },
  seccion: {
    minHeight: 56, borderRadius: 18, borderWidth: 1, borderColor: "transparent", backgroundColor: "transparent",
    flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16,
  },
  redTablet: {
    minHeight: 52, borderRadius: 16, backgroundColor: t.superficie, borderWidth: 1, borderColor: t.borde,
    flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14,
  },
  redCel: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, maxWidth: 120 },
  persona: {
    minHeight: 56, borderRadius: 16, backgroundColor: t.superficie, borderWidth: 1, borderColor: t.borde,
    flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 10,
  },
  personaCel: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: t.superficie, borderWidth: 1, borderColor: t.borde,
    alignItems: "center", justifyContent: "center",
  },
  cabeceraCel: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12 },
  cabecera: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56 },
});
