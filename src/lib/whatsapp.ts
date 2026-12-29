"use client";

export function formatWhatsAppPhone(phone: string | undefined | null): string {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildWhatsAppVisitUrl(params: {
  phone?: string | null;
  clientName?: string | null;
  clientCode?: string | null;
  petName?: string | null;
  appointmentCode?: string | null;
  doctorName?: string | null;
}): string {
  const cleanPhone = formatWhatsAppPhone(params.phone);
  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://dog-hospital.forkrail.app";

  const lines = [
    `Hello ${params.clientName || "Pet Parent"}${params.clientCode ? ` (${params.clientCode})` : ""},`,
    "",
    `Thank you for visiting *PawCare Veterinary Hospital*!`,
    `Your dog *${params.petName || "Pet"}*'s consultation (${params.appointmentCode || "Visit"}) with ${params.doctorName || "Dr. Dhruv Desai"} is now *completed*.`,
    "",
    `View your Prescription, Medications, Reports & Printable PDF:`,
    `${origin}/client`,
    "",
    `24/7 Emergency Helpline: +91 79 4000 9111`,
    `— PawCare Veterinary Hospital`,
  ];

  const text = encodeURIComponent(lines.join("\n"));
  return cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${text}`
    : `https://wa.me/?text=${text}`;
}
