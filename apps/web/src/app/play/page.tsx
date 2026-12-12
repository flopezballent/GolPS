import { getTranslations } from "next-intl/server";
import { CoursePicker } from "@/components/player/CoursePicker";

export async function generateMetadata() {
  const t = await getTranslations("player");
  return { title: t("chooseCourse") };
}

export default function PlayPage() {
  return <CoursePicker />;
}
