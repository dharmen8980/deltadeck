import { InstallTabs } from "@/components/install-tabs";
import { Section } from "@/components/layout/section";

export function Install() {
  return (
    <Section
      id="install"
      title="Install"
      intro="Desktop builds are for Mac (Apple Silicon and Intel) and Linux x86_64. On other Linux machines, run it with uvx. Windows is not supported; use WSL."
    >
      <InstallTabs />
    </Section>
  );
}
