// static/js/main.js
// DOM Elements
const video = document.getElementById('webcam');
const canvas = document.getElementById('canvas');
const captureBtn = document.getElementById('captureBtn');
const openCameraBtn = document.getElementById('openCameraBtn');
const autoToggleBtn = document.getElementById('autoCaptureToggle');
const resultContainer = document.getElementById('predictionResult');
const confidenceBar = document.getElementById('confidenceBar');
const confidencePercent = document.getElementById('confidencePercent');
const procTimeSpan = document.getElementById('procTime');
const loadingSpinner = document.getElementById('loadingSpinner');
const historyList = document.getElementById('historyList');
const clearHistoryBtn = document.getElementById('clearHistoryBtn');
const capturePreview = document.getElementById('capturePreview');
const captureTimestamp = document.getElementById('captureTimestamp');
const statsContainer = document.getElementById('statsContainer');
const darkModeToggle = document.getElementById('darkModeToggle');
const soundToggle = document.getElementById('soundToggle');
const exportHistoryBtn = document.getElementById('exportHistoryBtn');

// Global state
let stream = null;
let autoCaptureInterval = null;
let predictionHistory = []; // stores {garment, confidence, timestamp, classIndex}
let classCounts = {}; // for statistics dashboard
let isAutoMode = false;

// Class names mapping
const classNames = [
    'T-shirt/top', 'Pants', 'Pullover', 'Dress', 'Coat',
    'Sandal', 'Shirt', 'Sneaker', 'Bag', 'Boot'
];

// Helper: Beep sound using Web Audio
function playBeep() {
    if (!soundToggle.checked) return;
    try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        oscillator.frequency.value = 880;
        gainNode.gain.value = 0.2;
        oscillator.start();
        gainNode.gain.exponentialRampToValueAtTime(0.00001, audioCtx.currentTime + 0.3);
        oscillator.stop(audioCtx.currentTime + 0.3);
        audioCtx.resume();
    } catch(e) { console.warn("Audio not supported"); }
}

// Update UI stats (session counts per garment)
function updateStatisticsDashboard() {
    const total = predictionHistory.length;
    if (total === 0) {
        statsContainer.innerHTML = `<div class="col-12 text-center text-secondary py-3">No predictions yet. Capture garments to see analytics.</div>`;
        return;
    }
    
    let html = '';
    for (let i = 0; i < classNames.length; i++) {
        const count = classCounts[i] || 0;
        const percent = ((count / total) * 100).toFixed(1);
        if (count > 0 || percent > 0) {
            html += `
                <div class="col-md-6 col-sm-6 mb-2">
                    <div class="stats-card-mini">
                        <div class="small text-secondary">${classNames[i]}</div>
                        <div class="fw-bold fs-6">${count} <span class="small text-secondary">(${percent}%)</span></div>
                        <div class="progress" style="height: 3px;">
                            <div class="progress-bar bg-primary" style="width: ${percent}%"></div>
                        </div>
                    </div>
                </div>
            `;
        }
    }
    if (html === '') html = '<div class="col-12 text-center">—</div>';
    statsContainer.innerHTML = `<div class="row g-2 w-100">${html}</div>`;
}

// Add prediction to history and update stats
function addToHistory(garment, confidence, classIndex) {
    const timestamp = new Date();
    const timeStr = timestamp.toLocaleTimeString();
    predictionHistory.unshift({ garment, confidence, timestamp: timestamp, classIndex, timeStr });
    // Limit history to 20 items
    if (predictionHistory.length > 25) predictionHistory.pop();
    
    // update class counts
    classCounts[classIndex] = (classCounts[classIndex] || 0) + 1;
    updateStatisticsDashboard();
    renderHistoryList();
}

// Render prediction history
function renderHistoryList() {
    if (predictionHistory.length === 0) {
        historyList.innerHTML = `<div class="text-center text-secondary p-4">No predictions yet</div>`;
        return;
    }
    let html = '';
    predictionHistory.forEach(item => {
        html += `
            <div class="history-item">
                <div>
                    <span class="garment-badge">${item.garment}</span>
                    <div class="small text-secondary mt-1">${item.timeStr}</div>
                </div>
                <div class="fw-semibold text-success">${item.confidence}%</div>
            </div>
        `;
    });
    historyList.innerHTML = html;
}

// Clear history
clearHistoryBtn.addEventListener('click', () => {
    predictionHistory = [];
    classCounts = {};
    updateStatisticsDashboard();
    renderHistoryList();
    if (resultContainer) {
        resultContainer.innerHTML = `<div class="text-center py-3 text-secondary"><i class="bi bi-robot fs-1"></i><p class="mt-2 mb-0">History cleared</p></div>`;
        confidenceBar.style.width = "0%";
        confidencePercent.innerText = "0%";
    }
});

// Capture current frame and send to backend
async function captureAndPredict() {
    if (!video.srcObject || !video.videoWidth) {
        console.warn("Camera not active");
        return false;
    }
    
    // Draw video frame to canvas
    const ctx = canvas.getContext('2d');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.save();
    ctx.scale(-1, 1);
    ctx.drawImage(video, -canvas.width, 0, canvas.width, canvas.height);
    ctx.restore();
    
    // Get image as base64
    const imageData = canvas.toDataURL('image/jpeg', 0.85);
    
    // Show preview thumbnail
    const previewImg = document.createElement('img');
    previewImg.src = imageData;
    previewImg.style.width = '100%';
    previewImg.style.height = '100%';
    previewImg.style.objectFit = 'cover';
    capturePreview.innerHTML = '';
    capturePreview.appendChild(previewImg);
    captureTimestamp.innerText = new Date().toLocaleTimeString();
    
    // Add flash animation
    const cameraDiv = document.querySelector('.camera-container');
    cameraDiv.classList.add('capture-flash');
    setTimeout(() => cameraDiv.classList.remove('capture-flash'), 300);
    
    // Show loading
    loadingSpinner.style.display = 'inline-block';
    captureBtn.disabled = true;
    
    try {
        const response = await fetch('/predict', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ image: imageData })
        });
        
        const data = await response.json();
        if (response.ok && data.garment) {
            // Update result display
            resultContainer.innerHTML = `
                <div class="text-center">
                    <div class="display-6 fw-bold mb-2">${data.garment}</div>
                    <div class="badge bg-primary bg-opacity-25 text-primary px-3 py-2">AI Classified</div>
                </div>
            `;
            confidenceBar.style.width = `${data.confidence}%`;
            confidencePercent.innerText = `${data.confidence}%`;
            procTimeSpan.innerText = `${data.processing_time} ms`;
            
            // Add to history
            addToHistory(data.garment, data.confidence, data.class_index);
            playBeep();
        } else {
            throw new Error(data.error || "Prediction failed");
        }
    } catch (error) {
        console.error(error);
        resultContainer.innerHTML = `<div class="alert alert-danger m-0">Error: ${error.message}</div>`;
        confidenceBar.style.width = "0%";
        confidencePercent.innerText = "0%";
    } finally {
        loadingSpinner.style.display = 'none';
        captureBtn.disabled = false;
    }
    return true;
}

// Auto capture mode
function startAutoCapture() {
    if (autoCaptureInterval) clearInterval(autoCaptureInterval);
    autoCaptureInterval = setInterval(() => {
        if (video.srcObject && video.videoWidth > 0) {
            captureAndPredict();
        }
    }, 2800);
    autoToggleBtn.innerHTML = '<i class="bi bi-pause-circle"></i> Stop Auto';
    autoToggleBtn.classList.remove('btn-outline-secondary');
    autoToggleBtn.classList.add('btn-warning');
    isAutoMode = true;
}

function stopAutoCapture() {
    if (autoCaptureInterval) {
        clearInterval(autoCaptureInterval);
        autoCaptureInterval = null;
    }
    autoToggleBtn.innerHTML = '<i class="bi bi-play-circle"></i> Auto';
    autoToggleBtn.classList.remove('btn-warning');
    autoToggleBtn.classList.add('btn-outline-secondary');
    isAutoMode = false;
}

autoToggleBtn.addEventListener('click', () => {
    if (!video.srcObject) {
        alert("Please open camera first");
        return;
    }
    if (isAutoMode) {
        stopAutoCapture();
    } else {
        startAutoCapture();
    }
});

// Open camera
async function initCamera() {

    try {

        // Verificar soporte
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {

            alert("Your browser does not support camera access.");

            console.error("mediaDevices API not supported");

            return;
        }

        // detener stream anterior
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
        }

        // abrir cámara
        stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false
        });

        // mostrar cámara
        video.srcObject = stream;

        // habilitar captura
        captureBtn.disabled = false;

        // cambiar texto botón
        openCameraBtn.innerHTML =
            '<i class="bi bi-camera-video-off-fill"></i> Restart';

        console.log("Camera started successfully");

    } catch (err) {

        console.error("Camera error:", err);

        alert("Could not access webcam.\n\n" + err.message);
    }
}

openCameraBtn.addEventListener('click', initCamera);

// Capture button click
captureBtn.addEventListener('click', () => {
    if (!video.srcObject) {
        alert("Camera not opened.");
        initCamera();
    } else {
        captureAndPredict();
    }
});

// Dark Mode Toggle
darkModeToggle.addEventListener('click', () => {
    const htmlAttr = document.documentElement.getAttribute('data-bs-theme');
    const newTheme = htmlAttr === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-bs-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    const icon = darkModeToggle.querySelector('i');
    if (newTheme === 'dark') {
        icon.classList.remove('bi-sun-fill');
        icon.classList.add('bi-moon-stars-fill');
    } else {
        icon.classList.remove('bi-moon-stars-fill');
        icon.classList.add('bi-sun-fill');
    }
});

// Export to CSV
exportHistoryBtn.addEventListener('click', () => {
    if (predictionHistory.length === 0) {
        alert("No history to export");
        return;
    }
    let csvRows = [["Timestamp", "Garment Type", "Confidence (%)"]];
    predictionHistory.forEach(item => {
        csvRows.push([item.timestamp.toLocaleString(), item.garment, item.confidence]);
    });
    const csvContent = csvRows.map(row => row.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `clothing_predictions_${new Date().toISOString().slice(0,19)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
});

// Initialize theme from localStorage
const savedTheme = localStorage.getItem('theme');
if (savedTheme) {
    document.documentElement.setAttribute('data-bs-theme', savedTheme);
} else {
    document.documentElement.setAttribute('data-bs-theme', 'dark');
}
if (document.documentElement.getAttribute('data-bs-theme') === 'light') {
    darkModeToggle.querySelector('i').classList.remove('bi-moon-stars-fill');
    darkModeToggle.querySelector('i').classList.add('bi-sun-fill');
}

// Preload camera permissions optional
console.log("AI Fashion Classifier ready");