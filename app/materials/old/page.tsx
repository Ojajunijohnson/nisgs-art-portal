import { Suspense } from "react";
import CurriculumBrowser from "@/components/CurriculumBrowser";

export default function OldCurriculumPage() {
  return (
    <Suspense>
      <CurriculumBrowser curriculum="old" />
    </Suspense>
  );
}
