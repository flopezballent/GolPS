import { RoundScreen } from "@/components/player/RoundScreen";

export default async function RoundPage({ params }: PageProps<"/round/[roundId]">) {
  const { roundId } = await params;
  return <RoundScreen roundId={roundId} />;
}
