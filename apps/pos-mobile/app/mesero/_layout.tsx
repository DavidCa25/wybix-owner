/** La tablet de mesero (0097): quién atiende (PIN) y su salón. */
import { Redirect, Stack } from "expo-router";
import { pos as t } from "../../components/ui";
import { useMesero } from "../../lib/mesero";

export default function MeseroLayout() {
  const { cargando, config } = useMesero();
  if (!cargando && !config) return <Redirect href="/enrolar" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.fondo } }} />;
}
