import { permanentRedirect } from "next/navigation";

// Fallback in case middleware is bypassed; /escorts-in is consolidated into /.
export const dynamic = "force-dynamic";

export default function Page() {
  permanentRedirect("/");
}
