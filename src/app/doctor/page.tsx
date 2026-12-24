import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { DoctorDashboard } from "@/components/dashboards/DoctorDashboard";

export default async function DoctorPage() {
  const session = await getSession();
  if (!session) redirect("/");
  if (session.role !== "doctor") redirect(`/${session.role}`);

  return <DoctorDashboard user={session} />;
}
