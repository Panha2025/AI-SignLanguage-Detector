const URL = "https://teachablemachine.withgoogle.com/models/qHjULTs8b/";
const CHARACTER_HOLD_MS = 2000;
let model;
let currentStream;
let facingMode = "user";
let isModelLoading = false;
let animationFrameId = null;
let uploadPredictionTimer = null;
let lastPredictionLabel = "";
let lastFpsTimestamp = performance.now();
let framesSinceUpdate = 0;
let sentenceBuffer = "";
let lastCaptureAt = 0;
let isDetectionStopped = false;

function updateModelLoader(state, title, text) {
    const loader = document.getElementById("model-loader");
    const loaderTitle = document.getElementById("model-loader-title");
    const loaderText = document.getElementById("model-loader-text");

    if (!loader) {
        return;
    }

    loader.classList.remove("model-loading", "model-ready", "model-error");
    loader.classList.add(`model-${state}`);

    if (loaderTitle) {
        loaderTitle.textContent = title;
    }
    if (loaderText) {
        loaderText.textContent = text;
    }
}

async function init() {
    if (model) {
        updateModelLoader("ready", "AI model ready", "Sign recognition is ready.");
        return;
    }

    if (isModelLoading) {
        return;
    }

    isModelLoading = true;
    updateModelLoader("loading", "Loading AI model", "Preparing sign recognition...");

    try {
        const modelURL = `${URL}model.json`;
        const metadataURL = `${URL}metadata.json`;
        model = await tmImage.load(modelURL, metadataURL);
        updateModelLoader("ready", "AI model ready", "Sign recognition is ready.");
        console.log("Sign language model loaded successfully.");
    } catch (error) {
        console.error("Failed to load Teachable Machine model.", error);
        updateModelLoader("error", "Model failed to load", "Check internet connection and model link.");
        alert("The sign language model could not be loaded. Please check the model link and try again.");
    } finally {
        isModelLoading = false;
    }
}

function getConfidenceColor(score) {
    if (score >= 90) {
        return "#16a34a";
    }
    if (score >= 70) {
        return "#2563eb";
    }
    if (score >= 50) {
        return "#d97706";
    }
    return "#dc2626";
}

function formatPredictionLabel(label) {
    return label === "_" ? "Space (_)" : label;
}

function normalizeCharacter(label) {
    return label === "_" ? " " : label;
}

function renderSentenceOutput(container) {
    if (!container) {
        return;
    }

    const cleaned = sentenceBuffer.replace(/\s+/g, " ").trim();
    container.textContent = cleaned || "Your saved word or phrase will appear here after you stop detection.";
}

function appendCharacterToSentence(label, elements) {
    const character = normalizeCharacter(label);
    sentenceBuffer += character;
    renderSentenceOutput(elements.sentenceOutput);
}

function updateConfidenceBar(score, elements) {
    elements.confidenceText.innerText = `Confidence: ${score}%`;
    if (elements.confidenceValue) {
        elements.confidenceValue.textContent = `${score}%`;
    }
    if (elements.confidenceFill) {
        elements.confidenceFill.style.width = `${score}%`;
    }
}

function speakSentence(text) {
    if (!("speechSynthesis" in window) || !text) {
        return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = 0.6;
    utterance.pitch = 1;
    utterance.volume = 1;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
}

async function postJson(url, data) {
    const response = await fetch(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(data)
    });

    if (!response.ok) {
        throw new Error(`Request failed: ${response.status}`);
    }

    return response.json();
}

function speakNextCue() {
    if (!("speechSynthesis" in window)) {
        return;
    }

    const utterance = new SpeechSynthesisUtterance("next");
    utterance.lang = "en-US";
    utterance.rate = 0.9;
    utterance.pitch = 1;
    utterance.volume = 0.85;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
}

function updateResult(label, probability, elements) {
    const { resultDisplay, resultText } = elements;
    const score = Math.round(probability * 100);
    const formattedLabel = formatPredictionLabel(label);

    resultDisplay.classList.remove("hidden");
    resultText.innerText = formattedLabel;
    resultText.style.color = getConfidenceColor(score);
    updateConfidenceBar(score, elements);
    lastPredictionLabel = label;
}

function showStatus(message, elements) {
    elements.resultDisplay.classList.remove("hidden");
    elements.resultText.innerText = message;
    elements.resultText.style.color = "";
    elements.confidenceText.innerText = "Waiting for a clear hand sign.";
    if (elements.confidenceValue) {
        elements.confidenceValue.textContent = "0%";
    }
    if (elements.confidenceFill) {
        elements.confidenceFill.style.width = "0%";
    }
    elements.cameraStatus.textContent = message;
}

function stopPredictionLoop() {
    if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
    }
}

function stopCamera() {
    stopPredictionLoop();

    if (currentStream) {
        currentStream.getTracks().forEach((track) => track.stop());
        currentStream = null;
    }
}

async function predictFromSource(source, elements) {
    if (!model) {
        await init();
    }

    if (!model) {
        return;
    }

    try {
        const prediction = await model.predict(source);
        const bestMatch = prediction.reduce((prev, curr) =>
            prev.probability > curr.probability ? prev : curr
        );
        updateResult(bestMatch.className, bestMatch.probability, elements);
    } catch (error) {
        console.error("Prediction error:", error);
        showStatus("Prediction failed", elements);
    }
}

function startLivePrediction(video, elements) {
    stopPredictionLoop();
    lastFpsTimestamp = performance.now();
    framesSinceUpdate = 0;
    lastCaptureAt = performance.now();

    const runPrediction = async () => {
        if (isDetectionStopped) {
            return;
        }

        if (
            !model ||
            video.readyState < 2 ||
            video.videoWidth === 0 ||
            video.videoHeight === 0
        ) {
            animationFrameId = requestAnimationFrame(runPrediction);
            return;
        }

        try {
            const prediction = await model.predict(video);
            const bestMatch = prediction.reduce((prev, curr) =>
                prev.probability > curr.probability ? prev : curr
            );
            const score = Math.round(bestMatch.probability * 100);

            if (
                bestMatch.className !== lastPredictionLabel ||
                elements.confidenceText.innerText === "Waiting for a clear hand sign."
            ) {
                updateResult(bestMatch.className, bestMatch.probability, elements);
            } else {
                updateConfidenceBar(score, elements);
                elements.resultText.style.color = getConfidenceColor(score);
            }

            const now = performance.now();
            if (now - lastCaptureAt >= CHARACTER_HOLD_MS) {
                appendCharacterToSentence(bestMatch.className, elements);
                speakNextCue();
                lastCaptureAt = now;
            }

            framesSinceUpdate += 1;
            if (now - lastFpsTimestamp >= 600) {
                const fps = Math.round((framesSinceUpdate * 1000) / (now - lastFpsTimestamp));
                elements.fpsCounter.textContent = `${fps} fps`;
                lastFpsTimestamp = now;
                framesSinceUpdate = 0;
            }
            elements.cameraStatus.textContent = "AI Active";
        } catch (error) {
            console.error("Live prediction error:", error);
        }

        animationFrameId = requestAnimationFrame(runPrediction);
    };

    animationFrameId = requestAnimationFrame(runPrediction);
}

function applySavedTheme(themeIcon) {
    const savedTheme = localStorage.getItem("signify-theme");
    const useDarkTheme = savedTheme ? savedTheme === "dark" : true;

    setTheme(useDarkTheme, themeIcon);
}

function setTheme(useDarkTheme, themeIcon) {
    document.documentElement.classList.toggle("dark", useDarkTheme);
    document.documentElement.classList.toggle("light", !useDarkTheme);
    localStorage.setItem("signify-theme", useDarkTheme ? "dark" : "light");

    if (themeIcon) {
        themeIcon.textContent = useDarkTheme ? "\u2600\uFE0F" : "\uD83C\uDF19";
    }
}

window.addEventListener("load", init);

document.addEventListener("DOMContentLoaded", () => {
    const btnCamera = document.getElementById("btn-camera");
    const btnStop = document.getElementById("btn-stop");
    const btnFlip = document.getElementById("btn-flip");
    const cameraActions = document.getElementById("camera-actions");
    const fileUpload = document.getElementById("file-upload");
    const webcamElement = document.getElementById("webcam");
    const previewImg = document.getElementById("preview-img");
    const placeholder = document.getElementById("placeholder-text");
    const resultDisplay = document.getElementById("result-display");
    const resultText = document.getElementById("mood-text");
    const confidenceText = document.getElementById("confidence-text");
    const confidenceFill = document.getElementById("confidence-fill");
    const confidenceValue = document.getElementById("confidence-value");
    const themeToggle = document.getElementById("theme-toggle");
    const themeIcon = document.getElementById("theme-icon");
    const mobileMenuToggle = document.getElementById("mobile-menu-toggle");
    const mobileMenu = document.getElementById("mobile-menu");
    const fpsCounter = document.getElementById("fps-counter");
    const cameraStatus = document.getElementById("camera-status");
    const sentenceOutput = document.getElementById("sentence-output");
    const feedbackForm = document.getElementById("feedback-form");
    const btnProPlan = document.getElementById("btn-pro-plan");
    const btnPremiumPlan = document.getElementById("btn-premium-plan");
    const elements = {
        resultDisplay,
        resultText,
        confidenceText,
        confidenceFill,
        confidenceValue,
        fpsCounter,
        cameraStatus,
        sentenceOutput
    };

    applySavedTheme(themeIcon);
    showStatus("Ready to detect", elements);
    renderSentenceOutput(sentenceOutput);
    btnStop.classList.add("hidden");
    btnFlip.classList.add("hidden");

    function resetSentenceSession() {
        isDetectionStopped = false;
        sentenceBuffer = "";
        lastCaptureAt = 0;
        renderSentenceOutput(sentenceOutput);
    }

    async function startWebcam() {
        stopCamera();
        lastPredictionLabel = "";
        resetSentenceSession();
        showStatus("Starting live camera...", elements);

        try {
            await init();

            currentStream = await navigator.mediaDevices.getUserMedia({
                video: {
                    facingMode: { ideal: facingMode }
                },
                audio: false
            });

            webcamElement.srcObject = currentStream;
            webcamElement.classList.remove("hidden");
            previewImg.classList.add("hidden");
            placeholder.classList.add("hidden");
            btnFlip.classList.remove("hidden");
            btnStop.classList.remove("hidden");
            cameraActions.classList.add("camera-active");

            webcamElement.onloadedmetadata = () => {
                webcamElement.play().catch((error) => {
                    console.error("Video playback failed:", error);
                });

                showStatus("Scanning live sign language...", elements);
                startLivePrediction(webcamElement, elements);
            };
        } catch (error) {
            console.error("Camera error:", error);
            showStatus("Camera access denied", elements);
            alert("Camera access was denied. Please allow camera permissions and try again.");
        }
    }

    btnCamera.addEventListener("click", startWebcam);

    if (btnStop) {
        btnStop.addEventListener("click", async () => {
            isDetectionStopped = true;
            stopCamera();
            btnStop.classList.add("hidden");
            btnFlip.classList.add("hidden");
            cameraActions.classList.remove("camera-active");
            elements.cameraStatus.textContent = "Detection stopped";
            const savedPhrase = sentenceBuffer.replace(/\s+/g, " ").trim();
            const fallbackOutput = elements.resultText.textContent.trim();
            const finalOutput = savedPhrase || (fallbackOutput && fallbackOutput !== "..." ? fallbackOutput : "");
            if (finalOutput) {
                elements.resultText.textContent = finalOutput;
                elements.resultText.style.color = "#38bdf8";
                elements.confidenceText.textContent = "Saved word or phrase ready.";
                if (!savedPhrase) {
                    sentenceBuffer = finalOutput;
                }
                renderSentenceOutput(sentenceOutput);
                speakSentence(finalOutput);
                try {
                    await postJson("/api/scan", {
                        result: finalOutput,
                        source: previewImg.classList.contains("hidden") ? "webcam" : "upload"
                    });
                } catch (error) {
                    console.error("Could not save scan result:", error);
                    alert("Result is ready, but it was not saved. Open the site with http://localhost:3000.");
                }
            } else {
                elements.resultText.textContent = "No word captured";
                elements.resultText.style.color = "";
                elements.confidenceText.textContent = "Try scanning a few clear signs before stopping.";
            }
        });
    }

    if (feedbackForm) {
        feedbackForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            const formData = new FormData(feedbackForm);

            try {
                await postJson("/api/feedback", {
                    name: formData.get("name"),
                    email: formData.get("email"),
                    message: formData.get("message")
                });
                alert("Feedback saved. Thank you.");
                feedbackForm.reset();
            } catch (error) {
                console.error("Could not save feedback:", error);
                alert("Feedback was not saved. Open the site with http://localhost:3000.");
            }
        });
    }

    async function savePremiumRequest(plan) {
        const email = prompt(`Enter your email for the ${plan} request:`);
        if (!email) {
            return;
        }

        try {
            await postJson("/api/premium", {
                plan,
                email
            });
            alert(`${plan} request saved.`);
        } catch (error) {
            console.error("Could not save premium request:", error);
            alert("Premium request was not saved. Open the site with http://localhost:3000.");
        }
    }

    if (btnProPlan) {
        btnProPlan.addEventListener("click", () => savePremiumRequest("Pro Plan"));
    }

    if (btnPremiumPlan) {
        btnPremiumPlan.addEventListener("click", () => savePremiumRequest("Premium Plan"));
    }

    btnFlip.addEventListener("click", async () => {
        facingMode = facingMode === "user" ? "environment" : "user";
        await startWebcam();
    });

    previewImg.addEventListener("load", async () => {
        clearTimeout(uploadPredictionTimer);
        lastPredictionLabel = "";
        resetSentenceSession();
        showStatus("Reading uploaded sign...", elements);

        uploadPredictionTimer = setTimeout(() => {
            predictFromSource(previewImg, elements);
        }, 120);
    });

    previewImg.addEventListener("error", () => {
        showStatus("Image could not load", elements);
        alert("The selected image could not be loaded.");
    });

    fileUpload.addEventListener("change", (event) => {
        const file = event.target.files[0];
        if (!file) {
            return;
        }

        stopCamera();
        clearTimeout(uploadPredictionTimer);
        lastPredictionLabel = "";
        resetSentenceSession();

        const reader = new FileReader();
        reader.onload = (loadEvent) => {
            previewImg.src = loadEvent.target.result;
            previewImg.classList.remove("hidden");
            webcamElement.classList.add("hidden");
            placeholder.classList.add("hidden");
            btnFlip.classList.add("hidden");
            btnStop.classList.remove("hidden");
            cameraActions.classList.remove("camera-active");
        };

        reader.readAsDataURL(file);
    });

    if (themeToggle) {
        themeToggle.addEventListener("click", () => {
            const useDarkTheme = !document.documentElement.classList.contains("dark");
            setTheme(useDarkTheme, themeIcon);
        });
    }

    if (mobileMenuToggle && mobileMenu) {
        mobileMenuToggle.addEventListener("click", () => {
            const isOpen = mobileMenu.classList.toggle("hidden") === false;
            mobileMenuToggle.classList.toggle("menu-open", isOpen);
            mobileMenuToggle.setAttribute("aria-expanded", String(isOpen));
            mobileMenuToggle.setAttribute("aria-label", isOpen ? "Close menu" : "Open menu");
        });

        mobileMenu.querySelectorAll("a").forEach((link) => {
            link.addEventListener("click", () => {
                mobileMenu.classList.add("hidden");
                mobileMenuToggle.classList.remove("menu-open");
                mobileMenuToggle.setAttribute("aria-expanded", "false");
                mobileMenuToggle.setAttribute("aria-label", "Open menu");
            });
        });
    }
});
