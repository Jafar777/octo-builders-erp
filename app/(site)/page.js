import { getSiteContent, getServices, getProjects } from "@/lib/siteData";
import HashScrollHandler from "@/components/HashScrollHandler";
import Shell from "@/components/home/Shell";
import Hero from "@/components/home/Hero";
import About from "@/components/home/About";
import Work from "@/components/home/Work";
import Services from "@/components/home/Services";
import Process from "@/components/home/Process";
import Closing from "@/components/home/Closing";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [content, services, projects] = await Promise.all([getSiteContent(), getServices(), getProjects()]);

  return (
    <Shell>
      <HashScrollHandler />
      <Hero data={content.hero} projects={projects} />
      <About data={content.about} stats={content.stats} />
      <Work data={content.projects} items={projects} />
      <Services data={content.services} items={services} />
      <Process data={content.process} />
      <Closing clients={content.clients} contact={content.contact} />
    </Shell>
  );
}
