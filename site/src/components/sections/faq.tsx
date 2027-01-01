import { Section } from "@/components/layout/section";
import { FAQ } from "@/content/faq";

export function Faq() {
  return (
    <Section id="faq" title="FAQ">
      <dl className="grid gap-x-10 gap-y-8 md:grid-cols-2">
        {FAQ.map(({ q, a }) => (
          <div key={q}>
            <dt className="font-semibold">{q}</dt>
            <dd className="mt-2 text-sm leading-6 text-muted-foreground">
              {a}
            </dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}
