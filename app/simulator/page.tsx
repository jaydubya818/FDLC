import type { Metadata } from "next";
import { EvidenceCheck } from "../components/evidence-check";
import { NextSteps } from "../components/next-steps";
import { PageHero } from "../components/page-hero";
import { RuntimeSimulator } from "../components/runtime-simulator";
import { SiteShell } from "../components/site-shell";
import { pageMetadata } from "../../lib/metadata";
import "./simulator.css";

export const metadata: Metadata = pageMetadata("Factory Simulator", "Run a sample software factory in your browser and inject faults to see which gate blocks the release.", "/simulator");

export default function SimulatorPage() {
  return <SiteShell><div className="page-wrap">
    <PageHero eyebrow="Your path · step 2 of 4 · Experience" variant="compact" status="Demo" title="Fix a failing API test. Earn every transition." description="Tests passed. Can you release the fix? Try a simulated decision or inspect each step." />
    <noscript><p>Enable JavaScript for the interactive demonstration, or <a href="/lab">run the documented Reference Lab locally</a>.</p></noscript>
    <RuntimeSimulator />
    <EvidenceCheck heading="Verify your understanding before defining your own line" />
    <aside className="builder-orientation"><strong>Experience the engineering boundaries</strong><p>This browser model uses synthetic records. It executes no code and grants no real authority. You can implement the same contracts with your preferred agents, harnesses, models and infrastructure; Mission Control is optional.</p><span>Browser only · deterministic · no account required</span></aside>
    <NextSteps eyebrow="Next" title="Reproduce the boundaries in code." links={[["/lab", "Build and run your first factory"], ["/start", "Define your factory"], ["/guide/appendix/engineering-experience#qualification", "Inspect qualification requirements"]]} />
  </div></SiteShell>;
}
