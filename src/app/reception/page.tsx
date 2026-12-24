import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { ReceptionDashboard } from "@/components/dashboards/ReceptionDashboard";

export default async function ReceptionPage() {
  const session = await getSession();
  if (!session) redirect("/");
  if (session.role !== "reception") redirect(`/${session.role}`);

  return <ReceptionDashboard user={session} />;
}
