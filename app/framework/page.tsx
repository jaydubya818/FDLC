import { GuideReference } from "../components/guide-reference";
/* eslint-disable @next/next/no-html-link-for-pages -- Guide routes cross the microfrontend boundary and require document navigation. */
import type { Metadata } from "next";
import Link from "next/link";
import { ArchitectureDiagram } from "../components/architecture-diagram";
import { CategoryDistinction } from "../components/category-distinction";
import { FactoryExplorer } from "../components/factory-explorer";
import { GuideReading } from "../components/guide-reading";
import { LensSwitcher } from "../components/lens-switcher";
import { LifecycleDiagram } from "../components/lifecycle-diagram";
import { LifecycleViews } from "../components/lifecycle-views";
import { GoverningLifecycleDiagram } from "../components/governing-lifecycle-diagram";
import { NextSteps } from "../components/next-steps";
import { PageContentsNav } from "../components/page-contents-nav";
import { PageHero, SectionHeader } from "../components/page-hero";
import { ProtocolDiagram } from "../components/protocol-diagram";
import { RuntimeLifecycleDiagram } from "../components/runtime-lifecycle-diagram";
import { SiteShell } from "../components/site-shell";
import { StateBoundary } from "../components/state-boundary";
import { WhatsRealToday } from "../components/whats-real-today";
import { canonicalDefinition, manifesto, metrics } from "../../data/fdlc";
import { pageHandoffs } from "../../data/page-handoffs";
import { systemLenses } from "../../data/system-lenses";
import { pageMetadata } from "../../lib/metadata";

export const metadata: Metadata = pageMetadata("Framework", canonicalDefinition, "/framework");

const frameworkPieces = [
  ["FDLC Framework", "Open methodology", "The operating model and engineering discipline defined on this page.", "/framework"],
  ["FDLC Specification", "Proposed standard", "Formal definitions and invariants for portable artifacts and state transitions.", "/specification"],
  ["AI Software Factory Guide", "Open field guide", "The detailed methodology from first principles through production.", "/guide"],
  ["Mission Control", "Open-source reference", "An optional implementation of selected control-plane concepts; not required to use FDLC.", "/mission-control"],
  ["AI-FDE", "Preview product", "The evidence-driven product for turning reviewed enterprise reality into an approved Factory Definition, led by an accountable human Factory Deployed Engineer.", "/deploy"],
  ["FDLC Enterprise", "Proposed product", "The commercial control plane for operating proven factories at organizational scale.", "/enterprise"],
] as const;

const operatingShifts = [
  ["01", "Intent becomes the interface.", "Builders define the outcome, constraints, acceptance criteria, context, and success measures. The factory determines the governed how."],
  ["02", "Intelligence becomes routable.", "Route models and agents by capability, risk, latency, availability, and cost per verified outcome—not provider loyalty."],
  ["03", "The Harness becomes the control boundary.", "Identity, authority, budgets, state, policy, isolation, and audit remain outside the model and survive every model substitution."],
  ["04", "Verification becomes the scarce resource.", "Generation can scale faster than human review. Independent, automated verification must scale trust without collapsing judgment into generation."],
  ["05", "Evidence becomes part of the deliverable.", "The output is code plus attributable tests, traces, security results, decisions, and production outcomes bound to the exact candidate."],
  ["06", "Learning becomes governed promotion.", "Runs may propose changes to routing, skills, evaluators, and policy. Nothing changes production until it is tested, reviewed, versioned, and reversible."],
] as const;

const contents = [
  { label: "Definition", href: "#definition" },
  { label: "Governing lifecycle", href: "#governing-lifecycle" },
  { label: "Category boundary", href: "#category" },
  { label: "Why FDLC", href: "#why" },
  { label: "Four views", href: "#models" },
  { label: "Factory lifecycle", href: "#lifecycle" },
  { label: "Lifecycle in operation", href: "#runtime" },
  { label: "Architecture", href: "#architecture" },
  { label: "Artifacts", href: "#protocol" },
  { label: "Factory Explorer", href: "#explorer" },
  { label: "Principles", href: "#governance" },
  { label: "Measurement", href: "#measurement" },
  { label: "How the pieces fit", href: "#ecosystem" },
  { label: "What's real today", href: "#whats-real" },
  { label: "Mission Control", href: "#mission-control" },
  { label: "Start here", href: "#start-here" },
] as const;

export default function FrameworkPage() {
  return <SiteShell>
    <div className="page-wrap">
      <PageHero eyebrow="FDLC Framework / 01" title="The lifecycle for the factory itself." description={canonicalDefinition} meta={[["System views", "04"], ["Protocol artifacts", "11"], ["Reading time", "≈ 12 min"]]}>
        <div className="hero-actions"><Link className="button button-dark" href="/in-5-minutes">Understand FDLC in 5 minutes</Link><Link className="button button-light" href="/architecture">Explore the Architecture</Link><Link className="text-action" href="/manifesto">Read the Manifesto →</Link></div>
      </PageHero>
    <GuideReference description="Explore the full methodology behind the lifecycle: intent, planning, bounded execution, evidence, and delivery." />
      <aside className="builder-orientation" id="implementation-independence"><strong>FDLC defines the engineering discipline, not the technology stack.</strong><p>Use your own agents, harnesses, models, tools, runtime, orchestration and infrastructure. The framework defines contracts, evidence and governance boundaries. Mission Control is an optional open-source reference implementation. A different stack must demonstrate compatibility and qualify its exact configuration; portability is not universal plug-and-play interchangeability.</p><p className="orientation-actions"><Link href="/lab">Build and run a minimal factory →</Link><Link href="/simulator">Experience the deterministic workflow →</Link></p></aside>
      <div className="longform-layout">

    <PageContentsNav items={contents} mobileTitle="Jump to section" title="Framework sections" variant="rail" />
      <div className="longform-content">
      <LensSwitcher items={systemLenses} />

      <section className="definition-block" id="definition" aria-labelledby="definition-title">
        <p className="section-label">Canonical definition</p>
        <blockquote id="definition-title">“{canonicalDefinition}”</blockquote>
        <div><p>SDLC manages the lifecycle of software.</p><p><strong>FDLC manages the lifecycle of the factory that produces software.</strong></p><p>It is the factory operating system: the disciplined layer around agents, models, tools, people, policies, evidence, and workflows.</p><p><strong>Verified delivery, not merely generated code.</strong></p></div>
      </section>

      <section className="section-block" id="governing-lifecycle"><GoverningLifecycleDiagram /></section>

      <section className="section-block framework-category" id="category">
        <SectionHeader eyebrow="The category boundary" title="Two transitions, then a new discipline." description="First, agents participate across the software lifecycle. Then those workflows become a persistent, governed production system. FDLC is the engineering discipline for that factory." />
        <CategoryDistinction />
      </section>

      <section className="section-block" id="why">
        <SectionHeader eyebrow="Why FDLC exists" title="Code generation is no longer the bottleneck. Process is." description="Organizations can give every developer a powerful coding agent. They then encounter a different class of operating, authority, evidence, and learning problems." />
        <div className="framework-why-copy">
          <article><p>FDLC exists to answer these questions systematically:</p><ul><li>Who defines intent, and when is it complete?</li><li>What agent may act, with what authority, tools, and blast radius?</li><li>What evidence proves the work is correct?</li><li>Can the producing agent certify its own output?</li><li>When must a human intervene?</li><li>How does the system improve without learning the wrong thing?</li></ul></article>
          <aside><strong>Not another coding agent. The control system around them.</strong><p>Your organization may use Codex, Claude Code, Cursor, GitHub Copilot, internal agents, or models that do not exist yet. FDLC provides the durable operating layer around them.</p></aside>
        </div>
        <p className="orientation-label">Six operating shifts</p>
        <div className="operating-shifts">
          {operatingShifts.map(([number, title, description]) => <article key={number}><span>{number}</span><h3>{title}</h3><p>{description}</p></article>)}
        </div>
      </section>

      <section className="section-block model-distinction" id="models">
        <SectionHeader eyebrow="Four views of the system" title="One architecture. Distinct views." description="Each view answers a different question. The nine-stage governing lifecycle is canonical; the other views relate to it as shown below." />
        <aside className="callout" aria-label="One-minute summary of factory roles and release boundaries">
          <strong>In 60 seconds: five roles and why passing checks cannot authorize release</strong>
          <p>An <strong>agent</strong> proposes a change, a <strong>harness</strong> bounds its workspace and retries, <strong>tools</strong> expose scoped actions, an <strong>independent verifier</strong> checks the exact candidate digest, and a <strong>human approver</strong> decides whether to release. <strong>Execution complete ≠ Verified ≠ Approved ≠ Released ≠ Outcome proven</strong> — if code changes from candidate A to B after tests pass, A&apos;s evidence stays with A and B must be re-verified.</p>
          <p><Link href="/in-5-minutes">Follow one change in 5 minutes →</Link> · <Link href="/simulator">Test a blocked release in the browser →</Link></p>
        </aside>
        <div className="system-models">
          <article><span>01 / Factory lifecycle</span><h3>How the factory evolves.</h3><p>Discover, design, assemble, validate, deploy, operate, and improve.</p><a href="#lifecycle">View outer lifecycle ↓</a></article>
          <article><span>02 / Governing lifecycle</span><h3>How work moves inside it.</h3><p>Nine stages from Intent to Learning: the canonical sequence for every unit of work.</p><a href="#runtime">View the nine stages ↓</a></article>
          <article><span>03 / Architecture</span><h3>What the factory contains.</h3><p>Six capability areas that every implementation must address.</p><a href="#architecture">View architecture ↓</a></article>
          <article><span>04 / Artifact protocol</span><h3>What makes work durable.</h3><p>Eleven semantic objects from Intent to Learning Signal.</p><a href="#protocol">View protocol ↓</a></article>
        </div>
        <LifecycleViews />
      </section>


      <section className="section-block" id="lifecycle">
        <SectionHeader eyebrow="Model 01 / Factory lifecycle" title="How the factory evolves." description="The outer lifecycle applies when creating a factory line and whenever validated evidence says the existing line should change. Its continuous controls span every stage." />
        <LifecycleDiagram detailed />
        <div className="section-links"><Link href="/in-5-minutes#factory-lifecycle">See the lifecycle applied to one factory line →</Link></div>
      </section>

      <section className="section-block" id="runtime">
        <SectionHeader eyebrow="Model 02 / Governing lifecycle in operation" title="How one unit of work moves inside an operating factory." description="The same nine governing stages, with the durable records each one produces. The lifecycle transforms intent into independently verified software under explicit policy and human authority, then returns production outcomes as controlled learning signals." />
        <RuntimeLifecycleDiagram detailed />
        <aside className="callout"><strong>Keep the boundaries clear</strong><p>Deploy promotes a validated factory version during the outer lifecycle. Release promotes an accepted software artifact during the governing lifecycle. Neither transition creates its own authority.</p></aside>
        <div className="section-links"><Link href="/in-5-minutes#runtime">Follow one runtime walkthrough →</Link></div>
      </section>

      <section className="section-block architecture-framework" id="architecture">
        <SectionHeader eyebrow="Model 03 / Architecture" title="What the factory requires." description="The six areas are capability boundaries, not vendor product categories or deployment tiers." />
        <ArchitectureDiagram />
        <Link className="section-link" href="/architecture">Read the detailed architecture <span aria-hidden="true">→</span></Link>
      </section>

      <section className="section-block" id="protocol">
        <SectionHeader eyebrow="Model 04 / Artifact protocol" title="How one unit of work becomes durable and inspectable." description="Lifecycle verbs describe what the factory does. Protocol nouns preserve what existed, ran, was observed, was decided, and may improve next." />
        <ProtocolDiagram detailed />
        <aside className="callout"><strong>Mission Control mapping</strong><p>Mission Control realizes Intent as a governed Mission, Specification as a Mission Spec, and expands bounded execution with Tasks, candidates, pull requests, and explicit WorkOrder acceptance.</p></aside>
        <div className="section-links"><Link href="/mission-control">See Mission Control objects →</Link><Link href="/in-5-minutes#artifacts">Inspect all eleven example records →</Link></div>
      </section>

      <section className="section-block" id="explorer">
        <SectionHeader eyebrow="Interactive explorer" title="Inspect one unit of work through the runtime." description="Start at Verify. Move across stages, inspect participating capabilities, and open the matching records from the worked example." />
        <FactoryExplorer id="framework-factory-explorer" showFrameworkLink={false} />
      </section>

      <StateBoundary mode="primary" />

      <section className="section-block governance-principles" id="governance">
        <SectionHeader eyebrow="Governance" title="Ten principles hold the system together." />
        <ol>{manifesto.map((item) => <li key={item.number}><span>{String(item.number).padStart(2, "0")}</span><p>{item.principle}</p></li>)}</ol>
        <Link className="section-link" href="/manifesto">Read the FDLC Manifesto <span aria-hidden="true">→</span></Link>
      </section>

      <section className="section-block" id="measurement">
        <SectionHeader eyebrow="Measurement" title="The unit of value is a verified outcome." description="Generation volume is operational telemetry. Factory value is accepted change with known quality, cost, effort, recovery, and risk." />
        <div className="metric-grid">{metrics.slice(0, 8).map(([name, definition], index) => <article key={name}><span>{String(index + 1).padStart(2, "0")}</span><h3>{name}</h3><p>{definition}</p></article>)}</div>
      </section>

      <section className="section-block" id="ecosystem">
        <SectionHeader eyebrow="How the pieces fit" title="One open discipline. Distinct ways to define, teach, demonstrate, and scale it." description="The Framework remains the definition of FDLC. Specifications, teaching material, implementations, and commercial products support the discipline without becoming the category itself." />
        <div className="framework-piece-grid">{frameworkPieces.map(([name, status, description, href], index) => href.startsWith("/guide")
          ? <a href={href} key={name}><span>{String(index + 1).padStart(2, "0")} / {status}</span><h3>{name}</h3><p>{description}</p><small>Explore →</small></a>
          : <Link href={href} key={name}><span>{String(index + 1).padStart(2, "0")} / {status}</span><h3>{name}</h3><p>{description}</p><small>Explore →</small></Link>)}</div>
      </section>

      <WhatsRealToday />

      <section className="reference-callout" id="mission-control"><div><p className="section-label">Reference implementation</p><h2>Mission Control makes the protocol concrete.</h2></div><div><p>Inspect how one open-source control plane models governed Plans, WorkOrders, Attempts, evidence, verification, and human acceptance—with current limitations visible.</p><div className="hero-actions"><Link className="button button-light" href="/mission-control">Explore Mission Control</Link><Link className="text-action light-link" href="/in-5-minutes">See the walkthrough →</Link></div></div></section>

      <section className="framework-start" id="start-here">
        <p className="section-label">Start here</p><h2>Choose the next depth you need.</h2>
        <div className="framework-start-grid"><Link href="/in-5-minutes"><span>01</span><strong>FDLC in 5 Minutes</strong><small>One factory line end to end →</small></Link><Link href="/architecture"><span>02</span><strong>Architecture</strong><small>Six capability areas →</small></Link><Link href="/manifesto"><span>03</span><strong>Manifesto</strong><small>Ten governing principles →</small></Link><Link href="/mission-control"><span>04</span><strong>Mission Control</strong><small>Reference implementation →</small></Link><Link href="/maturity"><span>05</span><strong>Maturity</strong><small>Assess what is true today →</small></Link><a href="/guide"><span>06</span><strong>Guide</strong><small>Full methodology →</small></a></div>
        <blockquote>Verified delivery, not merely generated code.</blockquote>
      </section>
      <GuideReading page="framework" />
      <p className="enterprise-note"><Link href="/about#engineering-discipline">Software Factory Engineering responsibilities</Link> · <Link href="/architecture#governed-improvement">Production feedback and governed factory improvement</Link></p>
      <NextSteps {...pageHandoffs.framework} />
      </div>
      </div>
    </div>
  </SiteShell>;
}
