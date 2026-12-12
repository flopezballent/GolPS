import { getTranslations } from "next-intl/server";
import { MyRounds } from "@/components/player/MyRounds";

export async function generateMetadata() {
  const t = await getTranslations("player");
  return { title: t("myRounds") };
}

export default function MePage() {
  return <MyRounds />;
}
