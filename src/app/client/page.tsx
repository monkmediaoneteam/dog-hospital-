import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { ClientDashboard } from "@/components/dashboards/ClientDashboard";

export default async function ClientPage() {
  const session = await getSession();
  if (!session) redirect("/");
  if (session.role !== "client") redirect(`/${session.role}`);

  return <ClientDashboard user={session} />;
}
