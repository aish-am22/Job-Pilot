import Image from "next/image";
import Link from "next/link";
import { Brand } from "@/components/layout/Brand";

const firstFeatures = [
  {
    title: "Find jobs that actually fit",
    body: "Search by title and location or paste a job link. Get matched roles you can quickly scan.",
  },
  {
    title: "Know the Company Before You Apply",
    body: "Stop guessing what a company is about. JobPilot browses their site and gives you everything you need to apply with confidence.",
  },
  {
    title: "Keep track of every application",
    body: "Keep a clear view of every job you've found, tailored. Your activity and progress all stay in one simple place.",
  },
];

const secondFeatures = [
  {
    title: "Understand your match score",
    body: "See how your profile lines up with each role before you apply. Get a clear breakdown of what fits and what’s missing.",
  },
  {
    title: "AI-Powered Job Matching",
    body: "Stop guessing which jobs are worth applying to. JobPilot scores every role against your actual skills so you focus on the ones that matter.",
  },
  {
    title: "Focus on the right roles",
    body: "Filter out low fit jobs and stay on the ones that actually matter. Spend less time sorting and more time applying.",
  },
];

export default function Home() {
  return (
    <main className="landing-page">
      <header className="site-header">
        <Brand />
        <nav className="main-nav" aria-label="Main navigation">
          <Link href="/dashboard">Dashboard</Link>
          <Link href="/find-jobs">Find Jobs</Link>
          <Link href="/profile">Profile</Link>
        </nav>
        <Link className="button button-dark header-cta" href="/login">
          Start for free
        </Link>
      </header>

      <section className="hero-shell" aria-labelledby="hero-heading">
        <div className="hero-copy pastel-panel">
          <h1 id="hero-heading">Job hunting is hard.<br />Your tools shouldn’t be.</h1>
          <p>
            Stop applying blind. JobPilot finds the jobs, researches the companies, and
            <br className="desktop-break" /> gives you everything you need to stand out.
          </p>
          <div className="hero-actions">
            <Link className="button button-dark" href="/login">Get Started <span aria-hidden="true">▸</span></Link>
            <Link className="button button-light" href="/find-jobs">Find Your First Match</Link>
          </div>
        </div>
        <div className="dashboard-stage">
          <div className="dashboard-preview">
            <Image
              src="/images/dashboard-demo.png"
              alt="JobPilot dashboard with job search stats, recent activity, and company research chart"
              width={2000}
              height={1010}
              sizes="(max-width: 900px) 94vw, 1030px"
              priority
            />
          </div>
        </div>
      </section>

      <div className="section-divider" aria-hidden="true" />
      <section className="feature-pair" aria-labelledby="manage-heading">
        <div className="feature-copy">
          <h2 id="manage-heading">Manage Your Job<br />Search With Ease</h2>
          <div className="feature-list feature-list-accent">
            {firstFeatures.map((feature) => (
              <article className="feature-item" key={feature.title}>
                <h3>{feature.title}</h3>
                <p>{feature.body}</p>
              </article>
            ))}
          </div>
        </div>
        <div className="feature-visual jobs-visual">
          <Image
            src="/images/jobs-lists.png"
            alt="JobPilot job list showing companies, match scores, salary estimates, and sources"
            width={1200}
            height={900}
            sizes="(max-width: 760px) 100vw, 48vw"
          />
        </div>
      </section>

      <div className="section-divider" aria-hidden="true" />
      <section className="feature-pair feature-pair-reversed" aria-labelledby="confidence-heading">
        <div className="feature-visual log-visual">
          <Image
            src="/images/agent-log.png"
            alt="JobPilot agent activity log scanning roles and preparing applications"
            width={1200}
            height={928}
            sizes="(max-width: 760px) 100vw, 48vw"
          />
        </div>
        <div className="feature-copy">
          <h2 id="confidence-heading">Apply With More<br />Confidence, Every Time</h2>
          <div className="feature-list">
            {secondFeatures.map((feature) => (
              <article className="feature-item" key={feature.title}>
                <h3>{feature.title}</h3>
                <p>{feature.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <div className="section-divider" aria-hidden="true" />
      <section className="testimonial" aria-labelledby="testimonial-quote">
        <p className="eyebrow">SUCCESS STORIES</p>
        <blockquote id="testimonial-quote">
          “I used to spend my evenings copy-pasting resumes. Now I open my dashboard to see
          interviews waiting. It feels like cheating. Had 3 offers on the table simultaneously.”
        </blockquote>
        <div className="testimonial-author">
          <Image src="/images/user-icon.png" width={40} height={40} alt="Tom Wilson" />
          <div><strong>Tom Wilson</strong><span>Junior Developer</span></div>
        </div>
      </section>

      <div className="section-divider" aria-hidden="true" />
      <section className="closing-cta pastel-panel" aria-labelledby="closing-heading">
        <h2 id="closing-heading">Your next job search can feel a<br className="desktop-break" /> lot less overwhelming</h2>
        <p>Set up your profile, upload your resume, and start finding matches in minutes.</p>
        <div className="hero-actions">
          <Link className="button button-dark" href="/login">Get Started <span aria-hidden="true">▸</span></Link>
          <Link className="button button-light" href="/find-jobs">Find Your First Match</Link>
        </div>
      </section>

      <footer className="site-footer">
        <Brand />
        <nav aria-label="Footer navigation">
          <Link href="/dashboard">Dashboard</Link>
          <Link href="/privacy">Privacy Policy</Link>
          <Link href="/terms">Terms &amp; Condition</Link>
        </nav>
      </footer>
    </main>
  );
}
