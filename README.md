# Signify AI

## Introduction
Signify AI is a web-based sign language recognition application that uses Artificial Intelligence to detect and interpret hand gestures in real time. The system is designed to recognize sign language characters through a live webcam feed or uploaded images, then convert those recognized signs into readable text. It aims to make communication more accessible, efficient, and inclusive for people who use sign language.

## Problem
Communication between people who use sign language and those who do not can sometimes be difficult, especially in everyday situations where no interpreter is available. This communication gap can create barriers in education, social interaction, and access to services. There is a need for a simple and interactive tool that can help translate sign gestures into text in real time.

## Solution
This project provides an AI-powered sign language scanner that detects hand signs using a trained image classification model. The application processes live camera input or uploaded sign images, predicts the corresponding character, and builds words or short phrases from detected signs. It also includes speech output for translated text, feedback collection, scan history storage, premium request handling, and an admin dashboard for monitoring saved data.

## Features
- Real-time sign language detection using a webcam
- Image upload support for sign recognition
- Recognition of letters A-Z, digits 0-9, and the space sign (`_`)
- Live character-by-character text generation
- Speech synthesis for detected words or phrases
- Camera flip support for mobile and tablet devices
- Scan history storage using a lightweight backend
- Feedback form for user suggestions and evaluation
- Premium plan request form
- Admin dashboard for viewing feedback, scan history, and premium requests
- CSV export for stored data

## Technologies Used

### Frontend
- **HTML5**  
  Used to structure the web pages, including the landing page, scanner interface, feedback form, and admin dashboard.

- **CSS3**  
  Used for custom styling, responsive layout design, animations, and the overall visual appearance of the application.

- **JavaScript**  
  Handles the main client-side functionality, including webcam access, image upload handling, AI model interaction, prediction flow, UI updates, speech output, and API requests.

- **Tailwind CSS (CDN version)**  
  Used alongside custom CSS to speed up interface styling and responsive layout development.

### Artificial Intelligence / Machine Learning
- **Teachable Machine**  
  Used to train the sign language recognition model. It provides a simple way to build and export an image classification model for hand sign detection.

- **TensorFlow.js**  
  Runs the trained AI model directly in the browser, allowing predictions to happen on the client side without requiring a cloud-based ML server.

- **Teachable Machine Image Library**  
  Used to load and interact with the exported Teachable Machine image model in JavaScript.

### Browser APIs
- **MediaDevices API**  
  Used to access the user’s webcam for real-time sign detection.

- **Speech Synthesis API**  
  Used to convert detected text into spoken audio so users can hear the output.

- **Fetch API**  
  Used to send feedback, scan history, and premium request data from the frontend to the backend.

### Backend
- **Node.js**  
  Used to create a lightweight local server that serves project files and handles API requests.

- **HTTP Module**  
  Used to create the backend server without external frameworks.

- **File System (`fs`) Module**  
  Used to store and retrieve application data such as feedback, scan history, and premium requests in `data.json`.

- **Path Module**  
  Used for safe file path handling on the server.

### Data Storage
- **JSON File Storage**  
  Application data is stored in `data.json`, making the system simple and easy to manage without a database.

## How to Use
1. Open the project in your browser through the local Node.js server.
2. Allow camera access to start live sign detection, or upload an image.
3. Show a sign in front of the camera or choose an image containing a sign.
4. Wait for the AI model to recognize the gesture.
5. View the predicted character on screen.
6. Continue signing to build a word or phrase.
7. Stop detection to finalize and hear the translated result.

## Project Structure
- `index.html` - Main user interface for sign language scanning
- `admin.html` - Admin dashboard for viewing stored data
- `style.css` - Custom styling and layout
- `script.js` - Frontend logic, AI prediction flow, speech, and API integration
- `server.js` - Local Node.js server and API routes
- `data.json` - Stores feedback, scan history, and premium requests
- `model/` - Exported AI model files
- `assets/` - Static assets used by the application

## Conclusion
Signify AI demonstrates how Artificial Intelligence can be used to improve accessibility and communication through sign language recognition. By combining real-time image classification, browser-based AI, speech output, and lightweight data management, the project offers a practical foundation for inclusive communication technology.
