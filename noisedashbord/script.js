// script.js (FIXED - Full replacement)
// ---------------------------
// Frontend controller for ALM (file upload, recording, analysis, Flow Mode - real-time)
// Replace your old script.js with this file.

'use strict';

// ---------------- DOM Elements ----------------
const audioFileInput = document.getElementById('audioFile');
const chooseFileBtn = document.getElementById('chooseFileBtn');
const recordButton = document.getElementById('recordButton');
const recordModes = document.getElementById('recordModes');
const snapModeBtn = document.getElementById('snapModeBtn');
// const flowModeBtn = document.getElementById('flowModeBtn'); // optional (link to flow page)
const analyzeBtn = document.getElementById('analyzeBtn');
const questionInput = document.getElementById('questionInput');
const audioPlayer = document.getElementById('audioPlayer');
const waveformVisual = document.getElementById('waveformVisual');
const waveformBars = document.getElementById('waveformBars');
const fileInfo = document.getElementById('fileInfo');
const fileName = document.getElementById('fileName');
const initialMessage = document.getElementById('initialMessage');
const loadingMessage = document.getElementById('loadingMessage');
const analysisResults = document.getElementById('analysisResults');
const sceneDescriptionBox = document.getElementById('sceneDescriptionBox');
const eventsCount = document.getElementById('eventsCount');
const eventsGrid = document.getElementById('eventsGrid');
const sceneType = document.getElementById('sceneType');
const languageContext = document.getElementById('languageContext');
const confidenceLevel = document.getElementById('confidenceLevel');
const confidenceMeter = document.getElementById('confidenceMeter');
const spectrogramCanvas = document.getElementById('spectrogramCanvas');
const errorMessage = document.getElementById('errorMessage');
const progressBar = document.getElementById('progressBar');
const steps = document.querySelectorAll('.step');
const tabs = document.querySelectorAll('.tab');
const tabContents = document.querySelectorAll('.tab-content');
const demoQuestions = document.querySelectorAll('.demo-question');
const analysisDetails = document.getElementById('analysisDetails');
const exportSection = document.getElementById('exportSection');
const detailDuration = document.getElementById('detailDuration');
const detailSpeech = document.getElementById('detailSpeech');
const detailNonSpeech = document.getElementById('detailNonSpeech');
const detailEmotion = document.getElementById('detailEmotion');
const detailCultural = document.getElementById('detailCultural');
const detailNoise = document.getElementById('detailNoise');
const exportPdfBtn = document.getElementById('exportPdfBtn');
const exportJsonBtn = document.getElementById('exportJsonBtn');
const exportTextBtn = document.getElementById('exportTextBtn');

// Flow Mode Elements (may exist on flowmode.html)
const flowCanvas = document.getElementById('flowCanvas');
const flowLog = document.getElementById('flowLog');
const startFlowBtn = document.getElementById('startFlowBtn');
const stopFlowBtn = document.getElementById('stopFlowBtn');
const exportFlowBtn = document.getElementById('exportFlowBtn');

// ---------------- State Variables ----------------
let isRecording = false;
let mediaRecorder = null;
let audioChunks = [];
let flowModeActive = false;
let flowData = [];
let flowTime = 0;

// WebAudio / Flow Mode runtime variables
let flowAudioCtx = null;
let flowAnalyser = null;
let flowSource = null;
let flowDataArray = null;
let flowAnimationId = null;
let flowStream = null;
let detectionIntervalId = null;

// ---------------- Initialization ----------------
document.addEventListener('DOMContentLoaded', function() {
    console.log('ALM Application Initializing...');
    setupEventListeners();

    if (spectrogramCanvas) initSpectrogram();
    if (flowCanvas) initFlowModePlaceholder();

    updateProgress(1);
    console.log('ALM Application Ready!');
});

// ---------------- Event Listeners Setup ----------------
function setupEventListeners() {
    console.log('Setting up event listeners...');

    if (chooseFileBtn && audioFileInput) {
        chooseFileBtn.addEventListener('click', () => audioFileInput.click());
        audioFileInput.addEventListener('change', handleFileSelect);
    }

    if (recordButton) recordButton.addEventListener('click', toggleRecording);
    if (snapModeBtn) snapModeBtn.addEventListener('click', () => startRecording('snap'));
    if (analyzeBtn) analyzeBtn.addEventListener('click', analyzeAudio);

    demoQuestions.forEach(question => {
        question.addEventListener('click', function() {
            questionInput.value = this.getAttribute('data-question') || '';
            console.log('Demo question selected:', questionInput.value);
        });
    });

    tabs.forEach(tab => {
        tab.addEventListener('click', function() {
            const tabId = this.getAttribute('data-tab');
            switchTab(tabId);
        });
    });

    if (exportPdfBtn) exportPdfBtn.addEventListener('click', exportPdf);
    if (exportJsonBtn) exportJsonBtn.addEventListener('click', exportJson);
    if (exportTextBtn) exportTextBtn.addEventListener('click', exportText);

    // Flow mode controls (only if present)
    if (startFlowBtn) startFlowBtn.addEventListener('click', startFlowMode);
    if (stopFlowBtn) stopFlowBtn.addEventListener('click', stopFlowMode);
    if (exportFlowBtn) exportFlowBtn.addEventListener('click', exportFlowData);
}

// ---------------- File Handling ----------------
function handleFileSelect(event) {
    const file = event.target.files[0];
    if (!file) return;

    console.log('File selected:', file.name);

    if (!file.type.startsWith('audio/')) {
        showError('Please select a valid audio file.');
        return;
    }

    fileName.textContent = file.name;
    fileInfo.style.display = 'flex';

    const audioURL = URL.createObjectURL(file);
    audioPlayer.src = audioURL;
    audioPlayer.style.display = 'block';

    showWaveform();
    updateProgress(2);
    hideElement(initialMessage);
    hideElement(errorMessage);

    console.log('File loaded successfully');
}

// ---------------- Recording (Snap Mode) ----------------
function toggleRecording() {
    console.log('Toggle recording clicked, current state:', isRecording);
    if (!isRecording) {
        showRecordingOptions();
    } else {
        stopRecording();
    }
}

function showRecordingOptions() {
    if (!recordModes || !recordButton) return;
    recordModes.style.display = 'flex';
    recordButton.innerHTML = '<i class="fas fa-microphone"></i> Choose Mode';
    recordButton.classList.add('recording');
}

function startRecording(mode = 'snap') {
    console.log('Starting recording in mode:', mode);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        showError('Your browser does not support audio recording.');
        return;
    }

    navigator.mediaDevices.getUserMedia({
        audio: {
            sampleRate: 44100,
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true
        }
    }).then(stream => {
        mediaRecorder = new MediaRecorder(stream);
        audioChunks = [];

        mediaRecorder.ondataavailable = event => {
            audioChunks.push(event.data);
        };

        mediaRecorder.onstop = () => {
            const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
            const audioURL = URL.createObjectURL(audioBlob);

            audioPlayer.src = audioURL;
            audioPlayer.style.display = 'block';

            showWaveform();

            fileName.textContent = `recording_${Date.now()}.webm`;
            fileInfo.style.display = 'flex';

            // Stop all tracks
            stream.getTracks().forEach(track => track.stop());

            updateProgress(2);
            hideElement(initialMessage);
            console.log('Recording processed successfully');

            if (mode === 'snap') {
                setTimeout(analyzeAudio, 800);
            }
        };

        mediaRecorder.onerror = e => {
            console.error('MediaRecorder error:', e);
            showError('Recording error: ' + (e.error ? e.error.message : 'unknown'));
        };

        mediaRecorder.start();
        isRecording = true;

        if (recordButton) {
            recordButton.innerHTML = '<i class="fas fa-square"></i> Stop Recording';
            recordButton.classList.add('recording');
        }
        if (recordModes) recordModes.style.display = 'none';

        console.log('Recording started');
    }).catch(error => {
        console.error('Error accessing microphone:', error);
        showError('Could not access microphone. Please check permissions and use HTTPS.');
    });
}

function stopRecording() {
    if (mediaRecorder && isRecording) {
        mediaRecorder.stop();
        isRecording = false;
        if (recordButton) {
            recordButton.innerHTML = '<i class="fas fa-microphone"></i> Start Recording';
            recordButton.classList.remove('recording');
        }
    }
}

// ---------------- Waveform (visual only) ----------------
function showWaveform() {
    if (!waveformVisual || !waveformBars) return;
    waveformVisual.style.display = 'block';
    waveformBars.innerHTML = '';

    for (let i = 0; i < 50; i++) {
        const bar = document.createElement('div');
        bar.classList.add('waveform-bar');
        bar.style.setProperty('--i', i);
        bar.style.height = `${Math.random() * 80 + 20}%`;
        waveformBars.appendChild(bar);
    }
}

// ---------------- Analysis (mock) ----------------
function analyzeAudio() {
    console.log('Starting audio analysis...');

    if (!audioPlayer.src || audioPlayer.src === '') {
        showError('Please upload or record an audio file first.');
        return;
    }
    if (!questionInput.value.trim()) {
        showError('Please enter a question for analysis.');
        return;
    }

    showElement(loadingMessage);
    hideElement(analysisResults);
    hideElement(analysisDetails);
    hideElement(exportSection);
    hideElement(errorMessage);

    updateProgress(3);

    setTimeout(() => {
        hideElement(loadingMessage);
        showElement(analysisResults);
        showElement(analysisDetails);
        showElement(exportSection);
        updateProgress(4);
        generateMockResults();
        switchTab('overview');
        updateSpectrogram();
    }, 1400);
}

function generateMockResults() {
    const mockData = {
        description: "This audio contains a mix of speech and environmental sounds. The primary speaker is a male voice speaking in English with a slight American accent. Background sounds include light traffic noise and occasional bird chirping, suggesting an urban park setting.",
        events: [
            { label: "Speech", icon: "fas fa-comments", confidence: 92 },
            { label: "Traffic", icon: "fas fa-car", confidence: 78 },
            { label: "Birds", icon: "fas fa-dove", confidence: 85 },
            { label: "Wind", icon: "fas fa-wind", confidence: 65 },
            { label: "Footsteps", icon: "fas fa-shoe-prints", confidence: 45 },
            { label: "Music", icon: "fas fa-music", confidence: 30 }
        ],
        sceneType: "Urban Park",
        languageContext: "English (American accent)",
        confidence: 87,
        details: {
            duration: "00:45",
            speech: "Yes, English",
            nonSpeech: "5 events detected",
            emotion: "Neutral to positive",
            cultural: "Western urban environment",
            noise: "Low to moderate"
        }
    };

    sceneDescriptionBox.textContent = mockData.description;
    eventsCount.textContent = `${mockData.events.length} audio elements detected`;
    eventsGrid.innerHTML = '';
    mockData.events.forEach(event => {
        const eventItem = document.createElement('div');
        eventItem.classList.add('event-item');
        eventItem.innerHTML = `
            <i class="${event.icon}"></i>
            <div class="event-label">${event.label}</div>
            <div class="event-confidence">${event.confidence}%</div>
        `;
        eventsGrid.appendChild(eventItem);
    });

    sceneType.textContent = mockData.sceneType;
    languageContext.textContent = mockData.languageContext;
    confidenceLevel.textContent = `${mockData.confidence}%`;
    confidenceMeter.style.width = `${mockData.confidence}%`;

    detailDuration.textContent = mockData.details.duration;
    detailSpeech.textContent = mockData.details.speech;
    detailNonSpeech.textContent = mockData.details.nonSpeech;
    detailEmotion.textContent = mockData.details.emotion;
    detailCultural.textContent = mockData.details.cultural;
    detailNoise.textContent = mockData.details.noise;

    console.log('Mock results displayed');
}

// ---------------- Spectrogram (static placeholder & mock update) ----------------
function initSpectrogram() {
    if (!spectrogramCanvas) return;
    const ctx = spectrogramCanvas.getContext('2d');
    ctx.fillStyle = '#f8f9fa';
    ctx.fillRect(0, 0, spectrogramCanvas.width, spectrogramCanvas.height);

    ctx.fillStyle = '#6c757d';
    ctx.font = '16px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('Spectrogram will appear after analysis', spectrogramCanvas.width / 2, spectrogramCanvas.height / 2);
    console.log('Spectrogram initialized');
}

function updateSpectrogram() {
    if (!spectrogramCanvas) return;
    const ctx = spectrogramCanvas.getContext('2d');
    const width = spectrogramCanvas.width;
    const height = spectrogramCanvas.height;

    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, width, height);

    for (let x = 0; x < width; x++) {
        for (let y = 0; y < height; y++) {
            const intensity = Math.sin(x * 0.05) * Math.cos(y * 0.02) +
                Math.sin(x * 0.1 + y * 0.05) * 0.5 +
                Math.random() * 0.2;

            const r = Math.floor((intensity + 1) / 2 * 255);
            const g = Math.floor((1 - Math.abs(intensity)) * 255);
            const b = Math.floor((1 - intensity) * 255);

            ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
            ctx.fillRect(x, y, 1, 1);
        }
    }

    ctx.fillStyle = 'white';
    ctx.font = '12px Arial';
    ctx.textAlign = 'left';
    ctx.fillText('Frequency (Hz)', 10, 20);
    ctx.fillText('Time (s)', spectrogramCanvas.width - 60, spectrogramCanvas.height - 10);
    console.log('Spectrogram updated');
}

// ---------------- Tab & Progress Helpers ----------------
function switchTab(tabId) {
    tabs.forEach(tab => tab.classList.toggle('active', tab.getAttribute('data-tab') === tabId));
    tabContents.forEach(content => content.classList.toggle('active', content.id === `${tabId}Tab`));
}

function updateProgress(stepNumber) {
    if (!progressBar) return;
    progressBar.style.width = `${(stepNumber - 1) * 33.33}%`;
    steps.forEach((step, index) => step.classList.toggle('active', index < stepNumber));
}

function showError(message) {
    if (!errorMessage) return;
    errorMessage.innerHTML = `<i class="fas fa-exclamation-triangle"></i> ${message}`;
    errorMessage.style.display = 'flex';
    console.error(message);
}

function showElement(el) { if (el) el.style.display = 'block'; }
function hideElement(el) { if (el) el.style.display = 'none'; }

// ---------------- Export Helpers ----------------
function exportPdf() {
    alert('PDF export functionality would be implemented here.');
}

function exportJson() {
    if (!analysisResults || analysisResults.style.display === 'none') {
        alert('No analysis results to export. Please analyze audio first.');
        return;
    }

    const exportData = {
        timestamp: new Date().toISOString(),
        description: sceneDescriptionBox.textContent,
        sceneType: sceneType.textContent,
        languageContext: languageContext.textContent,
        confidence: confidenceLevel.textContent
    };

    const dataStr = JSON.stringify(exportData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(dataBlob);
    link.download = `alm-analysis-${Date.now()}.json`;
    link.click();
}

function exportText() {
    alert('Text export functionality would be implemented here.');
}

// ---------------- FLOW MODE: Real-time capture & heatmap ----------------

// Put a friendly placeholder text in flow canvas until user starts
function initFlowModePlaceholder() {
    if (!flowCanvas) return;
    const ctx = flowCanvas.getContext('2d');
    ctx.fillStyle = '#0a0e17';
    ctx.fillRect(0, 0, flowCanvas.width, flowCanvas.height);

    ctx.fillStyle = '#4cc9f0';
    ctx.font = 'bold 16px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('Live Audio Heatmap - Click Start to Begin', flowCanvas.width / 2, flowCanvas.height / 2);
}

// Start Flow Mode: request mic, create analyser, start RAF loop + detection timer
async function startFlowMode() {
    if (!flowCanvas || flowModeActive) return;

    // Request microphone permission
    try {
        flowStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
        console.error('Microphone access error:', err);
        showError('Microphone access denied or unavailable for Flow Mode.');
        return;
    }

    // Create AudioContext + analyser
    flowAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
    flowAnalyser = flowAudioCtx.createAnalyser();
    flowAnalyser.fftSize = 2048; // good resolution
    flowSource = flowAudioCtx.createMediaStreamSource(flowStream);
    flowSource.connect(flowAnalyser);

    const bufferLength = flowAnalyser.frequencyBinCount;
    flowDataArray = new Uint8Array(bufferLength);

    // UI update
    flowModeActive = true;
    flowData = [];
    flowTime = 0;

    if (startFlowBtn) {
        startFlowBtn.disabled = true;
        startFlowBtn.innerHTML = '<i class="fas fa-pause"></i> Running';
        startFlowBtn.classList.add('recording');
    }
    if (stopFlowBtn) stopFlowBtn.disabled = false;

    if (flowLog) {
        flowLog.innerHTML = '';
        addFlowLog('Flow Mode Started - capturing microphone');
    }

    // Start the RAF draw loop
    drawFlowSpectrogram();

    // Start detection event generator every ~1s (you can adjust)
    detectionIntervalId = setInterval(() => {
        if (Math.random() < 0.18) generateDetectionEvent();
    }, 900);

    console.log('Flow Mode started');
}

// Draw loop: shift canvas left 1px and paint new column from analyser data
function drawFlowSpectrogram() {
    if (!flowModeActive || !flowCanvas || !flowAnalyser) return;
    const ctx = flowCanvas.getContext('2d');
    const width = flowCanvas.width;
    const height = flowCanvas.height;

    // get frequency data
    flowAnalyser.getByteFrequencyData(flowDataArray);

    // shift canvas 1px left
    const imageData = ctx.getImageData(1, 0, width - 1, height);
    ctx.putImageData(imageData, 0, 0);

    // draw new rightmost column
    for (let y = 0; y < height; y++) {
        // map canvas y (0..height) to frequency bin index
        const binIndex = Math.floor((1 - y / height) * flowDataArray.length);
        const value = flowDataArray[binIndex] / 255; // 0..1
        const color = heatmapColor(value);
        ctx.fillStyle = color;
        ctx.fillRect(width - 1, y, 1, 1);
    }

    // overlay small labels (optional)
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '10px Arial';
    ctx.fillText('Frequency →', 8, 14);

    // schedule next frame
    flowAnimationId = requestAnimationFrame(drawFlowSpectrogram);
}

// Stop Flow Mode
function stopFlowMode() {
    if (!flowModeActive) return;

    flowModeActive = false;

    // stop RAF
    if (flowAnimationId) {
        cancelAnimationFrame(flowAnimationId);
        flowAnimationId = null;
    }

    // stop detection generator
    if (detectionIntervalId) {
        clearInterval(detectionIntervalId);
        detectionIntervalId = null;
    }

    // stop and release mic tracks
    if (flowStream) {
        flowStream.getTracks().forEach(t => t.stop());
        flowStream = null;
    }

    // close AudioContext
    if (flowAudioCtx && flowAudioCtx.state !== 'closed') {
        flowAudioCtx.close().catch(e => console.warn(e));
        flowAudioCtx = null;
    }

    if (startFlowBtn) {
        startFlowBtn.disabled = false;
        startFlowBtn.innerHTML = '<i class="fas fa-play"></i> Start';
        startFlowBtn.classList.remove('recording');
    }
    if (stopFlowBtn) stopFlowBtn.disabled = true;

    if (flowLog) addFlowLog('Flow Mode Stopped');

    // draw stopped placeholder
    if (flowCanvas) {
        const ctx = flowCanvas.getContext('2d');
        ctx.fillStyle = '#0a0e17';
        ctx.fillRect(0, 0, flowCanvas.width, flowCanvas.height);
        ctx.fillStyle = '#6c757d';
        ctx.font = '16px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('Flow Mode Stopped - Click Start to Resume', flowCanvas.width / 2, flowCanvas.height / 2);
    }

    console.log('Flow Mode stopped');
}

// ---------------- Heatmap & Detection helpers ----------------
function heatmapColor(value) {
    // value: 0..1 -> return rgb string (blue -> green -> yellow -> red)
    const v = Math.max(0, Math.min(1, value));
    const h = (1 - v) * 240; // hsl hue 240 (blue) -> 0 (red)
    return `hsl(${h}, 100%, ${30 + v * 40}%)`;
}

function generateDetectionEvent() {
    const events = [
        { type: 'speech', message: 'Speech detected (English)', confidence: randomInt(70, 99) },
        { type: 'noise', message: 'Background noise level: Low', confidence: randomInt(75, 95) },
        { type: 'event', message: 'Non-speech event: Door closing', confidence: randomInt(65, 90) },
        { type: 'emotion', message: 'Emotional tone: Neutral', confidence: randomInt(70, 95) },
        { type: 'music', message: 'Music detected', confidence: randomInt(60, 90) },
        { type: 'vehicle', message: 'Vehicle sound detected', confidence: randomInt(65, 90) },
        { type: 'animal', message: 'Animal sound: Dog barking', confidence: randomInt(60, 90) },
        { type: 'multiple', message: 'Multiple speakers detected', confidence: randomInt(75, 95) }
    ];
    const evt = events[Math.floor(Math.random() * events.length)];
    addFlowLog(`${evt.message} [${evt.confidence}%]`);
    flowData.push({ timestamp: new Date().toISOString(), type: evt.type, message: evt.message, confidence: evt.confidence });
}

function addFlowLog(message) {
    if (!flowLog) return;
    const timestamp = new Date().toLocaleTimeString();
    const entry = document.createElement('div');
    entry.style.padding = '10px 12px';
    entry.style.borderBottom = '1px solid rgba(255,255,255,0.06)';
    entry.style.fontSize = '0.92rem';
    entry.style.color = '#fff';
    entry.style.background = 'rgba(255,255,255,0.02)';
    entry.style.borderRadius = '6px';
    entry.style.marginBottom = '6px';
    entry.innerHTML = `<div style="color:#4cc9f0; font-weight:600; margin-bottom:3px;">[${timestamp}]</div><div>${message}</div>`;
    flowLog.prepend(entry);

    // limit entries
    while (flowLog.children.length > 40) flowLog.removeChild(flowLog.lastChild);

    // auto-scroll to top
    flowLog.scrollTop = 0;
}

function exportFlowData() {
    if (!flowData || flowData.length === 0) {
        alert('No flow data to export. Start Flow Mode first.');
        return;
    }
    const exportData = { exportTime: new Date().toISOString(), sessionDuration: `${Math.floor(flowTime)}s`, totalEvents: flowData.length, events: flowData };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `flow-mode-data-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    addFlowLog('Data exported successfully');
    console.log('Flow data exported');
}

// ---------------- Utility ----------------
function randomInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }