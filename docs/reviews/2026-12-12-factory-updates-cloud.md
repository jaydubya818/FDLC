# Factory Updates review for December 12, 2026

The desktop publisher reviewed December 4–12. The collector read 33 of 35 sources and identified 56 dated candidates. The GitHub changelog and legacy Cursor CLI index redirected outside the collector’s allowed hosts. GitHub release notes and Vercel’s changelog were also checked directly. Warp Learn and the previously recorded Lee-Chan perspective served as context. [Warp Learn](https://www.warp.dev/learn) · [Lee-Chan post](https://x.com/jleechan2015/status/2119218626293358612)

- Talon 0.1.3 changes where an assistant discovers local workers. A two-assistant fixture can reveal dependencies on the old shared directory. [LangChain release](https://github.com/langchain-ai/deepagents/releases/tag/deepagents-talon%3D%3D0.1.3)
- Copilot CLI’s ACP change lets a client deliver a correction while a turn is active. The proposed exercise measures when the correction takes effect, which the release notes do not guarantee. This differs from earlier coverage of reconnecting to an interrupted session. [GitHub release](https://github.com/github/copilot-cli/releases/tag/v1.0.125)
- Vercel added support for GitHub repositories with SHA-256 object IDs. Checking those IDs from source through deployment exercises a different property from hashing a downloadable artifact. [Vercel announcement](https://vercel.com/changelog/github-sha-256-repositories-are-now-supported-on-vercel)

The review omitted model-picker changes, dependency updates and minor interface fixes. Production and main matched at 96ff4759 and contained 104 entries before this review. The scheduled GitHub run checked credential renewal and skipped research while cloud publishing was disabled. [Scheduled run](https://github.com/jaydubya818/FDLC/actions/runs/48983781551)
