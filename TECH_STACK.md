# AgenticLog: Browser-Native Media Architecture

AgenticLog is a pure **Client-Side Agentic Workflow**. It eliminates the need for a Python backend (like FastAPI or Flask) by orchestrating complex media tasks directly in the user's browser using modern web APIs.

## Why No Python?
In traditional architectures, Python is used for media processing (e.g., `MoviePy`, `OpenCV`) because it’s CPU-intensive. AgenticLog shifts this to the client for:
1.  **Privacy**: Photos never leave the browser to touch a private server.
2.  **Scalability**: The user's device acts as the rendering farm.
3.  **Low Latency**: No heavy file uploads/downloads between a server and the client.

## The Agentic Pipeline

### 1. Vision Agent (Perception)
*   **Model**: `gemini-3-flash-preview`
*   **Function**: Scans uploaded JPG/PNG files (encoded as Base64). It identifies landmarks, specific buildings, architectural styles, and the ambient mood.
*   **Context**: This provides the "visual ground truth" for the rest of the pipeline.

### 2. Narrative Agent (Cognition & Research)
*   **Model**: `gemini-3-pro-preview`
*   **Tools**: **Google Search Grounding**.
*   **Function**: It takes the Vision Agent's output and performs real-time searches to find historical facts, current events, and cultural trivia about the locations.
*   **Output**: A synthesized documentary script (narrative) that is factually grounded in real-world data.

### 3. Voice Agent (Synthesis)
*   **Model**: `gemini-2.5-flash-preview-tts`
*   **Function**: Converts the researched script into high-fidelity audio.
*   **Output**: Multi-modal audio stream (PCM 24kHz) decoded by the browser's **Web Audio API**.

### 4. Directorial Engine (Rendering)
*   **Tech**: **HTML5 Canvas API** + **MediaRecorder API**.
*   **Function**:
    *   **Ken Burns Effect**: Programmatic pan-and-zoom logic applied during each animation frame.
    *   **CC Rendering**: Dynamic text wrapping and background box generation to simulate YouTube-style closed captions.
    *   **Video Encoding**: `canvas.captureStream()` combines the visual canvas with the `MediaStreamDestination` (synced audio) into a single `.webm` container.

## Frontend Stack
*   **Framework**: React 18.2 + TypeScript
*   **Styling**: Tailwind CSS
*   **AI SDK**: `@google/genai` (Native JavaScript/TypeScript bindings)