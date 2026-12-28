import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { MedicalStoreDashboard } from "@/components/dashboards/MedicalStoreDashboard";

export default async function MedicalStorePage() {
  const session = await getSession();
  if (!session) {
    redirect("/staff-login");
  }
  if (session.role !== "medical_store" && session.role !== "doctor") {
    redirect(`/${session.role}`);
  }
  return <MedicalStoreDashboard user={session} />;
}
