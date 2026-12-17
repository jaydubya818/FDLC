# Factory Updates review for December 17, 2026

GitHub main and Vercel both began at 4fcfc111 with 117 published entries. The December 9–17 scan read 33 of 35 sources and returned 71 candidates. Access to the GitHub changelog and the legacy Cursor CLI index was limited.

- [OpenHands SDK 1.73.0](https://github.com/OpenHands/software-agent-sdk/releases/tag/v1.73.0) shipped December 17. The [maintainers’ account and regression tests](https://github.com/OpenHands/software-agent-sdk/pull/7443) explain why restarting without a custom tool could make a saved conversation unreadable. The exercise checks both session continuity and the current tool list.
- [When Skill Libraries Help Coding Agents](https://arxiv.org/abs/2612.26833v1), submitted December 16, separates skill selection, adherence and verification scope. The example limits the reported improvement to the authors’ bug-fixing experiment.
- [Rechecking Root-Cause Analysis Benchmark Comparisons Without Reruns](https://arxiv.org/abs/2612.26092v1), submitted December 16, examines when a comparison survives changes to the evaluation data. The exercise asks teams to identify missing evidence that could change a decision.

[Warp Learn](https://www.warp.dev/learn) provided background on benchmarking. The [Lee-Chan post](https://x.com/jleechan2015/status/2119218626293358612) was inaccessible for fresh verification. A Vercel managed GitHub access announcement returned HTTP 404 at the indexed URL, so it was excluded. Claude Code 2.1.351 supplied only a general reliability note.

The desktop publisher prepared the review. The [scheduled GitHub run](https://github.com/jaydubya818/FDLC/actions/runs/50071752595) checked credential renewal and skipped research and production.
