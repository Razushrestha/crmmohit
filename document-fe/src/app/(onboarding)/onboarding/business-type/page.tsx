import { BusinessTypeOnboardingPage } from "@/components/features/onboarding/business-type-page";
import { env } from "@/lib/env";

export default function OnboardingBusinessTypePage() {
  return (
    <BusinessTypeOnboardingPage appName={env.NEXT_PUBLIC_APP_NAME} />
  );
}
