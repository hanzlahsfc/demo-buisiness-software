import PartyAccount from "@/components/party-account";

export default async function CustomerAccountPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PartyAccount kind="customer" id={id} />;
}
