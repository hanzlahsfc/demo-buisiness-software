import DocView from "@/components/doc-view";

export default async function SaleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DocView kind="sale" id={id} />;
}
