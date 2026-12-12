import { permanentRedirect } from "next/navigation";

// Fallback in case middleware is bypassed; /escorts-in/* is consolidated into /.
export default function EscortsInLocationPage() {
  permanentRedirect("/");
}

