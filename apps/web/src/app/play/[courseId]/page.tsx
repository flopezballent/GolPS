import { StartRound } from "@/components/player/StartRound";

export default async function StartPage({ params }: PageProps<"/play/[courseId]">) {
  const { courseId } = await params;
  return <StartRound courseId={courseId} />;
}
