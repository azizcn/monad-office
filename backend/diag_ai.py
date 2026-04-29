import asyncio
import os
from dotenv import load_dotenv
import google.generativeai as genai

async def test_gemini():
    load_dotenv()
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        print("❌ API KEY NOT FOUND")
        return
    
    genai.configure(api_key=api_key)
    # Try gemini-1.5-flash first as it's more widely available
    model_name = "gemini-1.5-flash"
    model = genai.GenerativeModel(model_name)
    
    print(f"Testing Gemini ({model_name}) with key: {api_key[:10]}...")
    
    try:
        resp = await model.generate_content_async("Selam!")
        print(f"✅ Gemini Response: {resp.text}")
    except Exception as e:
        print(f"❌ Gemini Error: {e}")
        # Try 2.0-flash as well
        print("\nTrying gemini-2.0-flash...")
        try:
            model2 = genai.GenerativeModel("gemini-2.0-flash")
            resp2 = await model2.generate_content_async("Selam!")
            print(f"✅ Gemini 2.0 Response: {resp2.text}")
        except Exception as e2:
            print(f"❌ Gemini 2.0 Error: {e2}")

if __name__ == "__main__":
    asyncio.run(test_gemini())
