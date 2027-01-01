import { Faq } from "@/components/sections/faq";
import { Features } from "@/components/sections/features";
import { Footer } from "@/components/sections/footer";
import { Header } from "@/components/sections/header";
import { Hero } from "@/components/sections/hero";
import { HowItWorks } from "@/components/sections/how-it-works";
import { Install } from "@/components/sections/install";

export default function Home() {
  return (
    <>
      <a
        href="#install"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2"
      >
        Skip to install
      </a>
      <Header />
      <main id="top">
        <Hero />
        <HowItWorks />
        <Features />
        <Install />
        <Faq />
      </main>
      <Footer />
    </>
  );
}

export const dynamic = "force-static";
