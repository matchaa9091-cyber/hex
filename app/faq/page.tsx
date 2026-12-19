export const dynamic = 'force-static';
export const revalidate = 86400;
import type { Metadata } from "next";
import FaqPage from "@/screens/FaqPage";

export const metadata: Metadata = {
  title: "FAQ – Escorts UG | Frequently Asked Questions Uganda Escorts",
  description:
    "Got questions about finding escorts in Uganda? Read our FAQ for answers about booking companions in Kampala, Entebbe, Jinja and across Uganda. Safe, verified, discreet.",
  alternates: {
    canonical: "https://www.hexescortsug.com/faq",
  },
};

export default function Page() {
  return <FaqPage />;
}
