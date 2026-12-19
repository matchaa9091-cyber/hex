import type { Metadata } from "next";
import BecomeEscortPage from "@/screens/BecomeEscortPage";

export const metadata: Metadata = {
  title: "Become an Escort in Uganda – List Your Profile | Escorts UG",
  description:
    "Join Uganda's escort directory. List your profile on Escorts UG and connect with clients across Kampala, Entebbe, Jinja, Mbarara and all Uganda. Free registration for verified escorts.",
  alternates: {
    canonical: "https://www.hexescortsug.com/become-escort",
  },
};

export default function Page() {
  return <BecomeEscortPage />;
}
