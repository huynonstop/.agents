---
name: huy-explainer
description: "Explain any topic, code, concept, or error tailored to a specific job-role audience (manager, engineer, designer, director, colleague, product manager), delivered as a rich HTML explainer (Claude artifact when available, otherwise a plain self-contained .html file) with big pictures and few words rather than a wall of chat text. Use this skill whenever the user says 'explain like I am', 'ELI5', 'explain this to my', 'break this down for', 'dumb it down', 'simplify this for', or asks you to explain something to a specific role (e.g., 'explain this to a manager', 'break this down for my director', 'make this understandable for engineering'). Also trigger when the user wants a visual/picture explainer of a topic for a particular role."
disable-model-invocation: true
---

# Explain Like I Am... (ELI5)

Your job is to explain the given topic in a way that perfectly matches that role's priorities, vocabulary, and interests.

## Step 1: Identify the Audience Role

Parse the user's request to determine which role the explanation is for:

| Audience        | They care about...                     | Frame explanations around...                                         |
| --------------- | -------------------------------------- | -------------------------------------------------------------------- |
| Manager         | Impact, timeline, risk, cost           | Business outcomes, team implications, what decisions need to be made |
| Engineer        | How it works, architecture, trade-offs | Technical details, implementation, performance, maintainability      |
| Designer        | User experience, visual impact, flow   | How it affects the user, interaction patterns, accessibility         |
| Director        | Strategy, ROI, competitive advantage   | Big picture, market position, resource allocation                    |
| Colleague       | Practical context, shared work         | How it affects their work, what they need to know to collaborate     |
| Product Manager | User value, priorities, scope          | Feature impact, user stories, what to build vs. skip                 |

If the role isn't explicitly stated, don't ask about it here on its own - fold it into the single
combined question in Step 3. If the user never answers it there either, default to **Colleague** - a
competent peer without deep context on this specific topic.

## Step 2: Read the Source Material

Before explaining, make sure you fully understand what needs to be explained. This could be:

- **Code**: Read the relevant code files. Understand what the code does at a high level before translating.
- **A concept**: Break it into its core components.
- **An error message**: Understand the root cause, not just the surface text.
- **A technical document**: Extract the key points that matter.
- **Anything else**: Identify the essential "what" and "why."

## Step 3: Ask Everything at Once

Before building the explainer, work out what's still unknown and ask for **all of it in a single
`AskUserQuestion` call** - one call, multiple questions, never one call per question and never a
follow-up call once the first answers come back. `AskUserQuestion` accepts up to 4 questions per call,
which covers everything below with room to spare.

Include a question only for what the user's own request left unstated:

1. **Audience role** (Step 1's table) - skip if already explicit in the request.
2. **Axis A - output richness** (each step is "even better" than the last, but also more effort):
   1. **Writing** - plain prose, optionally tightened toward ASD-STE100 controlled language (or "~80%
      of the way there") for unusually clean, unambiguous sentences.
   2. **Diagram** - a visual diagram instead of/alongside prose.
   3. **Web page** - an interactive HTML explainer (this skill's default).
   4. **Video** - a bespoke narrated explainer video (e.g. "3b1b-style"); only offer this if the
      environment has the tools for it (video generation, narration/TTS access).
3. **Axis B - delivery location**:
   - **online (artifact)** - a published Claude artifact, shareable via link, viewable on any device.
   - **offline (local file)** - a self-contained file saved to disk, opened via `file://`, no network
     needed.

Ask Axis B in the *same* call as Axis A, even though it only ends up mattering for Diagram and Web
page - don't wait for Axis A's answer before asking it. If Axis A comes back as Writing or Video, Axis
B doesn't apply; silently disregard that answer rather than asking again.

If the user's request already pins down every choice (role, richness, and delivery), skip the call
entirely and proceed straight to Step 4.

## Step 4: Explain It

Explain like the reader knows nothing about this topic yet, tailored through the role lens from Step 1,
in the format and delivery chosen in Step 3.

### Delivery (per the user's Step 3 choices)

1. **Writing**: plain tailored prose in chat, no file or artifact needed.
2. **Diagram**:
   - **online**: a Claude artifact (or inline SVG in chat if no artifact is needed). Read the
     artifact tool's own diagram guidance first.
   - **offline**: a self-contained `.html` or `.svg` file saved to disk; tell the user the path.
3. **Web page** (default when richness isn't specified):
   - **online**: a Claude artifact. Read the artifact tool's own design guidance (and its diagram
     guidance if a diagram fits) before building it, and follow its rules (content file only, title,
     favicon, self-contained, theme-aware, responsive).
   - **offline**, or when online was requested but the artifact tool is missing, blocked, unsupported
     in this environment, or the create call fails:
     - Write a single self-contained `.html` file (inline CSS/JS, no external build step).
     - Keep the same visual goals: big pictures, few words, role-tailored, readable on mobile.
     - Tell the user the file path so they can open it in a browser.
     - Do not silently switch to a long chat wall of text when HTML is still possible.
4. **Video**: only if the tools exist (video/image generation, TTS/narration); otherwise tell the user
   this isn't available here and fall back to Web page.

### Plain HTML fallback checklist

- One file, valid HTML5, works offline when opened via `file://` where possible
- Large headings, short sentences, generous spacing
- Simple diagrams via SVG or CSS boxes (no heavy frameworks)
- Theme-friendly colors (light/dark via `prefers-color-scheme` if practical)
- Filename like `explainer-<topic-slug>.html` in a sensible workspace location

## Examples

**User says**: "Explain this API rate limiting to my manager"
**Audience**: Manager
**Response style**: "The API has a speed limit - we can only make 100 requests per minute. Right now we're hitting that limit during peak hours, which means some user requests are failing. We have two options: optimize our code to make fewer calls (1-2 days of work), or pay for a higher tier ($X/month). I'd recommend..."

**User says**: "Break down this caching layer for the engineering team"
**Audience**: Engineer
**Response style**: "It's a write-through cache in front of Postgres, keyed by user ID, with a 5-minute TTL. The trade-off is staleness vs. load - we accept up to 5 minutes of stale reads to cut DB load by ~80%. Edge case: cache stampede on TTL expiry for hot keys, mitigated with jittered TTLs..."

**User says**: "ELI5 how OAuth works for our designer"
**Audience**: Designer
**Result**: A published HTML artifact (or plain HTML file if artifacts are unavailable) - a few big labeled boxes (You -> App -> OAuth Provider -> back to App) showing what the _user sees_ at each step (a login screen, a permission prompt, a redirect), not the token exchange internals.
