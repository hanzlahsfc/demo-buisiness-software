import PartyAccount from "@/components/party-account";

export default async function SupplierAccountPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PartyAccount kind="supplier" id={id} />;
}
