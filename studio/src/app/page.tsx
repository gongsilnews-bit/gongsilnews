import { Suspense } from "react";
import StudioApp from "@/studio/ui/StudioApp";

export default function Page() {
  return (
    <Suspense>
      <StudioApp />
    </Suspense>
  );
}
