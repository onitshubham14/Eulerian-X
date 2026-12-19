<div align="center">
  <img src="docs/images/elurian.svg" width="104" alt="Elurian Reflections logo">
  <h1>Elurian Reflections</h1>
  <p><strong>Look back on your year. See the evidence. Decide what to change.</strong></p>
  <p>A local-first web app that connects journals, calendars, spending, activity, and project logs in an interactive knowledge graph.</p>
  <p>
    <img src="https://img.shields.io/badge/React-18-61DAFB?logo=react&amp;logoColor=white" alt="React 18">
    <img src="https://img.shields.io/badge/Local--first-Private_imports-287D56" alt="Local-first with private imports">
    <img src="https://img.shields.io/badge/Gemini-Optional-4285F4?logo=googlegemini&amp;logoColor=white" alt="Optional Gemini integration">
    <img src="https://img.shields.io/badge/Version-0.1.0-FF6A3D" alt="Version 0.1.0">
  </p>
  <p><a href="#quick-start">Quick start</a> · <a href="#walkthrough">Try the demo</a> · <a href="#privacy">Privacy</a> · <a href="public/datasets/sources.txt">Data sources</a></p>
</div>

## ✨ What you can do

- **Bring your records together.** Import dated notes, calendar events, transactions, activity logs, and retrospectives.
- **Explore the Eulerian graph.** Search for a term, drag a node, or select a connection to read the supporting passages.
- **Ask about the year.** Try “Which months drained me most?” and follow up with “What evidence supports that?” Check the cited dates and source locations.
- **Challenge a conclusion.** Mark a finding under review to turn its recommendation into an experiment that checks another explanation.
- **Plan the year ahead.** Select the experiments you want to try and trace each one back to its evidence.
- **Share your review.** Preview and export a Markdown story with supporting passages. Private records and chat messages stay out of the export.

<a id="quick-start"></a>
## 🚀 Run locally

You'll need Node.js 22 or later and npm. The default experience works without an API key.

From the project directory, run

```bash
npm ci
npm run dev
```

Open the URL printed by Vite and choose **Open live workbench**. To run the production build locally, use

```bash
npm run build
npm start
```

The production server defaults to [http://127.0.0.1:4173](https://eularianview.vercel.app/). Use the same browser and address to return to saved data.

<a id="walkthrough"></a>
## 🔎 Try the demo

A fresh workbench opens **136 public records from seven files**. They cover different people, organizations, and years. Choose a single example before drawing conclusions about a person or team.

| Public example | Records | What to explore |
| --- | ---: | --- |
| Journal, calendar & spending | 36 | Follow a purchase back to Samuel Pepys’s diary. The three events and three expenses were transcribed from the same journal. |
| Fitbit activity & sleep | 31 | Compare activity and sleep coverage. Six days have no sleep measurement. |
| England & Wales holidays | 10 | Find which months had the most public holidays in 2022. |
| Node.js releases | 56 | Inspect the timing of releases across 2022. |
| GitHub incident review | 3 | Check the combined incident duration against the April retrospective. |

**Try a privacy check in two minutes**

1. Choose **Journal, calendar & spending**. In **Reflections**, ask “How much spending was recorded?” The three entries total **576 old pence**.
2. Choose **View on graph** and inspect the hat purchase dated January 28, 1661.
3. In **Sources**, mark the hat expense private. Ask the question again. The remaining two expenses total **156 old pence**.
4. The diary also mentions the hat. Mark the January 28 journal entry private if you want that detail excluded everywhere.
5. In **Plan**, select an experiment and open **Story**. Inspect the evidence before exporting. With no selection, the story includes all proposed experiments.

See the [dataset notes](public/datasets/sources.txt) for provenance and the [evaluation guide](EVALUATION.md) for a separate import and challenge exercise.

## 🧩 How it works

```mermaid
flowchart TD
    A[Public examples or personal imports] --> B[(Browser storage)]
    B --> C{Shareable and in scope?}
    C -->|No| D[Available in Sources]
    C -->|Yes| E[Find shared words and dates]
    C -->|Yes| F[Calculate findings from records]
    C -->|Manual opt-in| G[Gemini extracts entities and quoted relationships]
    E --> H[Interactive Eulerian graph]
    G --> H
    H --> I[Questions and cited answers]
    F --> I
    I --> J[Review or challenge a finding]
    J --> K[Select next-year experiments]
    K --> L[Preview and export Markdown]
```

Local mode uses English keywords, graph connections, and calculations over structured fields. A shared date can point to a useful question. It cannot establish why an event happened. Uneven coverage can also make a well-documented month look unusually busy.

## 📂 Bring your own data

Choose **My workspace** and click **Add**. Imports start private. In **Sources**, mark the entries you want included as **Shareable**, then select the review year.

| Format | Import guidance |
| --- | --- |
| TXT or Markdown | Start each entry with `YYYY-MM-DD`. Use a filename containing `project` or `retro` for project records. |
| CSV | Use ISO dates. For spending totals, include `date,category,amount,currency`. For activity, use `date,activity,steps,minutes_asleep`. Leave missing measurements blank. |
| ICS | Calendar events use the start date, summary, description, and start/end values. Recurrence rules are not expanded. |
| JSON | Supply an object or array of objects with fields such as `date`, `title`, `text`, and `type`. |

The limits are **2 MB per file** and **3,000 records per workspace**. Undated entries remain in Sources. Yearly reviews require a date.

## 🤖 Enable Gemini (optional)

1. Copy [`.env.example`](.env.example) to `.env` if you don't already have one.
2. Set `GEMINI_API_KEY` and choose a `GEMINI_MODEL` available to your account.
3. Restart the server. Open **AI Settings** and enable Gemini for Reflections.
4. To extract entities and relationships, open **Graph** and review the count of shareable records before starting extraction.

The key stays on the Node server. Keep secrets out of version control. If a Gemini answer fails, the app falls back to local retrieval. Citation checks confirm that referenced records exist. Read the original passages to judge whether the interpretation holds up.

<a id="privacy"></a>
## 🔐 Privacy and AI processing

- **Storage.** Records and saved graphs live in unencrypted browser `localStorage`. Anyone with access to that browser profile may be able to read them. Personal imports and public examples use separate storage.
- **Visibility.** Private records are excluded from graph construction, findings, AI requests, plans, and exports. Privacy applies per record. Review duplicate mentions in other files.
- **Cloud use.** With Gemini enabled, questions, recent conversation, and retrieved shareable evidence can go to Google. Manual extraction sends shareable records individually. Avoid typing private details into cloud questions.
- **Sharing.** Exports include source passages. Changing privacy later cannot recall previous downloads or cloud requests. Changing records or years resets the conversation, challenges, and plan selections.
- **Hosting.** The app is designed for a single browser workspace. A shared deployment needs authentication, access controls, and API rate limits.

## 🛠️ Built with

- React, JavaScript, Vite, and Node.js
- React Flow and D3 for graph layout and interaction
- Google Gemini, Vercel AI SDK, and Zod for optional structured extraction
- Lucide React for icons

The graph layout, extraction, and evidence retrieval adapt [EulerianView](https://github.com/onitshubham14/EulerianView) for imported records. Elurian runs as a standalone web app and does not collect browser history. See the [original MIT license](EULERIANVIEW-LICENSE).

## 🤝 Contributing

Bug reports and pull requests are welcome. For an analysis issue, include a small anonymized input, the question you asked, and the result you expected. Run the checks before submitting changes.

```bash
npm test
npm run build
```
