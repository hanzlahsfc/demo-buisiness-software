import DocView from "@/components/doc-view";

export default async function PurchaseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DocView kind="purchase" id={id} />;
}
