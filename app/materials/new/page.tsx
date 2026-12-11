import { Suspense } from "react";
import CurriculumBrowser from "@/components/CurriculumBrowser";

export default function NewCurriculumPage() {
  return (
    <Suspense>
      <CurriculumBrowser curriculum="new" />
    </Suspense>
  );
}
