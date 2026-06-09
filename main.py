import os
import json
import asyncio
from typing import Optional
from fastapi import FastAPI, UploadFile, File, Form
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from google import genai
from google.genai import types
from pydantic import BaseModel

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

API_KEY = os.environ.get("GEMINI_API_KEY")
if not API_KEY:
    raise RuntimeError("GEMINI_API_KEY environment variable is required")
client = genai.Client(api_key=API_KEY)

app.mount("/static", StaticFiles(directory="static"), name="static")
app.mount("/samples", StaticFiles(directory="samples"), name="samples")

@app.get("/")
async def root():
    from fastapi.responses import RedirectResponse
    return RedirectResponse(url="/static/index.html")

EXPECTED_WARNING = "GOVERNMENT WARNING: (1) According to the Surgeon General, women should not drink alcoholic beverages during pregnancy because of the risk of birth defects. (2) Consumption of alcoholic beverages impairs your ability to drive a car or operate machinery, and may cause health problems."

class ExpectedInfo(BaseModel):
    brand_name: str
    class_type: str
    alcohol_content: str
    net_contents: str

class LabelInfo(BaseModel):
    brand_name: str
    class_type: str
    alcohol_content: str
    net_contents: str
    government_warning_exact_text: str

def parse_with_gemini(contents, mime_type, text_prompt, schema):
    response = client.models.generate_content(
        #model='gemini-3.5-flash',
        model='gemini-3.1-flash-lite',

        contents=[
            types.Part.from_bytes(data=contents, mime_type=mime_type) if mime_type else "",
            text_prompt
        ],
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=schema,
            temperature=0.0
        ),
    )
    return json.loads(response.text)

def fuzzy_match(expected, actual):
    if not expected:
        return None
    return expected.lower() in actual.lower() or actual.lower() in expected.lower()

@app.post("/api/analyze")
async def analyze_label(
    label_file: UploadFile = File(...),
    expected_text: str = Form(""),
    expected_file: Optional[UploadFile] = File(None)
):
    try:
        label_contents = await label_file.read()
        
        # 1. Parse Label (Actual)
        actual_prompt = "Extract the following information from this alcohol label. The government_warning_exact_text MUST be the exact text found on the label for the government warning, including all capitalization, punctuation, and newlines. If a field is not present, use an empty string."
        actual_data = parse_with_gemini(label_contents, label_file.content_type, actual_prompt, LabelInfo)
        
        # 2. Parse Expected
        expected_data = {
            "brand_name": "",
            "class_type": "",
            "alcohol_content": "",
            "net_contents": ""
        }
        
        has_expected_input = bool(expected_text.strip()) or (expected_file is not None and expected_file.filename)
        
        if has_expected_input:
            exp_prompt = "Extract the alcohol label application information from the provided data. Return empty strings if a field is not found."
            if expected_file and expected_file.filename:
                exp_contents = await expected_file.read()
                expected_data = parse_with_gemini(exp_contents, expected_file.content_type, exp_prompt + "\n" + expected_text, ExpectedInfo)
            else:
                expected_data = parse_with_gemini(None, None, exp_prompt + "\nData: " + expected_text, ExpectedInfo)
                
        # 3. Compare
        warning_actual = actual_data.get("government_warning_exact_text", "")
        warning_actual_clean = " ".join(warning_actual.split())
        warning_expected_clean = " ".join(EXPECTED_WARNING.split())
        
        warning_valid = warning_actual_clean == warning_expected_clean
        caps_valid = "GOVERNMENT WARNING:" in warning_actual
        if warning_valid and not caps_valid:
            warning_valid = False

        results = {
            "expected": expected_data if has_expected_input else None,
            "actual": actual_data,
            "comparison": {
                "brand_name": fuzzy_match(expected_data.get("brand_name"), actual_data.get("brand_name")),
                "class_type": fuzzy_match(expected_data.get("class_type"), actual_data.get("class_type")),
                "alcohol_content": fuzzy_match(expected_data.get("alcohol_content"), actual_data.get("alcohol_content")),
                "net_contents": fuzzy_match(expected_data.get("net_contents"), actual_data.get("net_contents")),
                "warning_valid": warning_valid,
                "warning_details": {
                    "expected": EXPECTED_WARNING,
                    "actual": warning_actual
                }
            }
        }
        
        return JSONResponse(content=results)
        
    except Exception as e:
        import traceback
        traceback.print_exc()
        return JSONResponse(status_code=500, content={"error": str(e)})

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
