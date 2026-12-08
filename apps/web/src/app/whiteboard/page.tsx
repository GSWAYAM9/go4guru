import { Suspense } from "react";
import { WhiteboardStudio } from "@/components/whiteboard/whiteboard-studio";

export default function WhiteboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#FDFBF7] text-sm font-medium text-slate-600">
          Loading Nilaa AI Whiteboard Studio...
        </div>
      }
    >
      <WhiteboardStudio />
    </Suspense>
  );
}
