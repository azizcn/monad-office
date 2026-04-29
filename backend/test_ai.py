import asyncio
import os
from dotenv import load_dotenv
import google.generativeai as genai

# Mock database and PERSONAS normally found in agent_manager
import agent_manager

async def test_gemini():
    load_dotenv()
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        print("❌ API KEY NOT FOUND")
        return
    
    genai.configure(api_key=api_key)
    model = genai.GenerativeModel("gemini-2.0-flash")
    
    print(f"Testing Gemini with key: {api_key[:10]}...")
    
    try:
        resp = await model.generate_content_async("Selam Bob, projenin backend tarafı nasıl gidiyor?")
        print(f"✅ Gemini Response: {resp.text}")
    except Exception as e:
        print(f"❌ Gemini Error: {e}")

if __name__ == "__main__":
    asyncio.run(test_gemini())
