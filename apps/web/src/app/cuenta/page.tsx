import { getTranslations } from "next-intl/server";
import { AccountScreen } from "@/components/player/AccountScreen";
import { requireUser } from "@/server/auth";

export async function generateMetadata() {
  const t = await getTranslations("account");
  return { title: t("title") };
}

export default async function AccountPage() {
  const user = await requireUser("/cuenta");
  return <AccountScreen email={user.email} />;
}
