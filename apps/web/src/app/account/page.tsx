import { LoadingCard } from "@go4guru/ui";
import { Suspense } from "react";
import { AccountStudio } from "@/components/account/account-studio";

export default function AccountPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 py-12">
          <div className="w-full max-w-md">
            <LoadingCard message="Loading your account settings..." />
          </div>
        </main>
      }
    >
      <AccountStudio />
    </Suspense>
  );
}
