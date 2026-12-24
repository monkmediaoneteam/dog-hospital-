import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PawCare Dog Hospital | Management System",
  description:
    "Modern Dog Hospital Management System with Client, Reception, and Doctor Dashboards",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
