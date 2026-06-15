# NRG AI Use Case Tracker

An internal enterprise tool for discovering, registering, and governing AI use cases across NRG business units.

## Features

### Marketplace
- Browse and search all registered AI use cases
- Filter by governance status, business function, model type, and risk level
- Semantic search ranks results by relevance
- Grid and list views
- Detailed use case cards with integrations, inputs/outputs, and similar use cases

### Governance
- Full review queue sorted by priority (experimental → restricted → pilot → approved)
- Status transition workflows with action buttons per governance stage
- Reviewer notes and session activity log
- Supported transitions:
  - Experimental → Pilot → Approved for Production
  - Any status → Restricted or Deprecated
  - Deprecated → Reactivated

### Analytics
- KPI summary: total use cases, production readiness %, avg maturity, total deployments
- Status distribution donut chart
- Use cases by business function and model type
- Top 5 use cases by deployment count
- Average maturity score by governance status

### Use Case Registry (Submit Form)
- Submit new use cases for governance review
- Capture: name, owner, description, function, model type, risk level, I/O, integrations, tags

## Usage

Open `index.html` directly in a browser — no build step or server required.

## File Structure

```
nrg-ai-marketplace/
├── index.html     # HTML structure and layout
├── styles.css     # All styling and theming
├── data.js        # Use case data and color constants
├── app.js         # Application logic (search, filters, governance, analytics)
└── README.md
```

## Tech Stack

- Vanilla HTML, CSS, JavaScript — zero dependencies
- Google Fonts: DM Sans, Syne, JetBrains Mono
- SVG-based charts (no charting library required)

## Adding Use Cases

Use the **Submit Use Case** button in the app, or add entries directly to the `agents` array in `data.js`. Each entry follows this schema:

```js
{
  id: 13,
  name: "My Agent",
  icon: "🤖",
  owner: "Team Name",
  ownerTeam: "Business Unit",
  status: "experimental",        // experimental | pilot | approved | restricted | deprecated
  function: "finance",           // finance | commercial | trading | hr | it | ops | legal | retail
  model: "llm",                  // llm | ml | rpa | vision | hybrid
  risk: "low",                   // low | medium | high
  description: "...",
  inputs: "...",
  outputs: "...",
  integrations: ["SAP", "..."],
  tags: ["tag1", "tag2"],
  maturity: 50,                  // 0–100
  usageCount: 0,
  lastUpdated: "Jun 2025",
  value: "Business value statement",
  semanticKeywords: ["keyword1", "keyword2"]
}
```
