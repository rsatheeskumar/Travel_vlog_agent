# AgenticLog Technical Architecture

This application uses a pure **Client-Side Agentic Workflow**. Unlike traditional "AI apps" that rely on a Python backend (FastAPI/Flask) to handle heavy media processing, AgenticLog orchestrates everything directly in the browser.

## The Agentic Stack

### 1. Visual Agent (Perception)
- **Model**: `gemini-3-flash-preview`
- **Role**: Analyzes each uploaded image. It identifies landmarks, architectural styles, natural features, and the emotional mood of the photo.
- **Tech**: Base64 image encoding transmitted via the `@google/genai` SDK.

### 2. Narrative Agent (Research & Planning)
- **Model**: `gemini-3-pro-preview`
- **Role**: This is the "Brain". It takes the raw visual descriptions and uses the **Google Search Tool** to find historical facts, cultural significance, and interesting trivia about the identified locations.
- **Output**: Synthesizes a grounded, evocative documentary script (max 120 words).

### 3. Voice Agent (Synthesis)
- **Model**: `gemini-2.5-flash-preview-tts`
- **Role**: Transforms the script into cinematic audio.
- **Output**: Returns a raw 24kHz 16-bit PCM audio stream which is decoded on-the-fly via the browser's Web Audio API.

### 4. Directorial Engine (Rendering)
- **Tech**: **HTML5 Canvas API** + **MediaRecorder API**
- **Logic**: No Python libraries like `MoviePy` are used. Instead:
  - The Canvas API renders the image sequence with "Ken Burns" pan-and-zoom effects.
  - Captions are drawn programmatically in a "CC" style.
  - The `captureStream()` method grabs the video frames from the canvas.
  - `MediaStreamDestination` syncs the synthesized audio with the video frames.
  - `MediaRecorder` encodes the final result into a `.webm` file in your browser's memory.

## Why no Python?
By removing the Python backend:
1. **Privacy**: Your photos never touch a private server; they go directly from your browser to Google's API.
2. **Speed**: No waiting for file uploads/downloads between your server and the client.
3. **Scale**: The "rendering server" is the user's own computer.