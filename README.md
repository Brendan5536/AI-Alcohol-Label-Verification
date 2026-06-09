# AI Alcohol Label Verification

Small FastAPI prototype for checking alcohol label artwork against expected application data.


## Demo

Sample Cloud Run link: `https://alcohol-labeler-260696882656.us-central1.run.app/static/index.html`

## Run Locally

```bash
pip install -r requirements.txt
export GEMINI_API_KEY="your-api-key"
uvicorn main:app --reload --port 8001
```

Open: `http://127.0.0.1:8001`

## What It Does

- Upload a label image and extract key label fields with Gemini.
- Optionally compare against pasted/uploaded expected application data.
- Checks brand name, class/type, alcohol content, net contents, and the required government warning text.
- Supports batch review with CSV upload, image matching, editable rows, and readable result summaries.
- Includes a sample CSV at `samples/sample-batch.csv`.

## Approach

The backend is a simple FastAPI app. The frontend is plain HTML/CSS/JS served from `static/`. Gemini is used for image/text extraction, and the app compares extracted values against expected values with simple fuzzy matching plus stricter warning-text validation.

Tools used: FastAPI, Google Gemini, vanilla HTML/CSS/JS, Docker, Cloud Run for deployment; Codex, Antigravity 2.0 and Claude Code for development. 

## Decision Trade-Offs

**Upsides:** 
- Fast to build
- Single endpoint
- No database
- 3.1 Flash Lite is fast & cheap
- Simple UI

**Downsides:** 
- Lack of authentication
- Batch jobs run sequentially (for cost/demo reasons)
- 3.1 Flash Lite can be dumb
- AI slop UI

## Assumptions / Limitations
- Prototype only; no persistence, auth, or COLA integration.
- Batch processing is sequential in the browser.
- Does not verify font size, bold styling, or placement of warning text.
- CSV parsing is basic and intended for the provided schema, can be changed easily to match proper COLA formatting.
