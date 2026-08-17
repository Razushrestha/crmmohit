"use client";

import { AnimatedGradientBg } from "./animated-gradient-bg";
import { HeroSection } from "./hero-section";
import { LogoMarquee } from "./logo-marquee";
import {
  ComplianceSection,
  FeaturesSection,
  IndustriesSection,
  FinalCtaSection,
  HowItWorksSection,
  PricingSection,
  ProblemSolutionSection,
  SiteFooter,
  TestimonialsSection,
} from "./marketing-blocks";
import { SiteHeader } from "./site-header";
import { TrialBanner } from "./trial-banner";

type Props = {
  loginHref?: string;
};

export function SmartdocsLandingPage({ loginHref }: Props) {
  return (
    <div className="min-h-screen bg-[#f8f9fc] text-[#1A1A1A] antialiased">
      <AnimatedGradientBg />
      <SiteHeader loginHref={loginHref ?? "/login"} />
      <TrialBanner />
      <main>
        <HeroSection />
        <LogoMarquee />
        <ProblemSolutionSection />
        <FeaturesSection />
        <IndustriesSection />
        <HowItWorksSection />
        <ComplianceSection />
        <TestimonialsSection />
        <PricingSection />
        <FinalCtaSection />
      </main>
      <SiteFooter />
    </div>
  );
}
