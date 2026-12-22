const file = document.getElementById("file");
const audio = document.getElementById("audio");
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const dropZone = document.getElementById("drop-zone");

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}

resizeCanvas();
window.onresize = resizeCanvas;

let db;

const dbRequest = indexedDB.open("audio-visualizer", 1);

dbRequest.onupgradeneeded = () => {
    dbRequest.result.createObjectStore("files");
};

dbRequest.onsuccess = () => {
    db = dbRequest.result;
    const savedFile = db.transaction("files").objectStore("files").get("last-file");

    savedFile.onsuccess = () => {
        if (savedFile.result) {
            audio.src = URL.createObjectURL(savedFile.result);
        }
    };
    savedFile.onerror = () => console.error("Could not restore the last audio file:", savedFile.error);

    file.onchange = () => useAudioFile(file.files[0]);
    dropZone.ondragover = (event) => event.preventDefault();
    dropZone.ondrop = (event) => {
        event.preventDefault();
        const audioFile = event.dataTransfer.files[0];
        if (audioFile?.type.startsWith("audio/")) useAudioFile(audioFile);
    };
};
dbRequest.onerror = () => console.error("Could not open audio storage:", dbRequest.error);

function useAudioFile(audioFile) {
    if (!audioFile) return;

    audio.src = URL.createObjectURL(audioFile);
    const save = db.transaction("files", "readwrite");
    save.objectStore("files").put(audioFile, "last-file");
    save.onerror = () => console.error("Could not save the audio file:", save.error);
}

let audioCtx;
let analyzer;
let data;
let animationFrameId = null;

function draw() {
    analyzer.getByteFrequencyData(data);

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const size = Math.min(canvas.width, canvas.height);
    const radius = size * 0.32;

    for (let i = 0; i < data.length; i++) {
        const angle = (i / data.length) * Math.PI * 2;
        const length = (data[i] / 255) * size * 0.15;
        ctx.strokeStyle = `hsl(${Math.random() * 360}, 100%, 50%)`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(centerX + Math.cos(angle) * radius, centerY + Math.sin(angle) * radius);
        ctx.lineTo(centerX + Math.cos(angle) * (radius + length), centerY + Math.sin(angle) * (radius + length));
        ctx.stroke();
    }

    animationFrameId = requestAnimationFrame(draw);
}

audio.onplay = () => {
    if (!audioCtx) {
        audioCtx = new AudioContext(); 
        const source = audioCtx.createMediaElementSource(audio);
        analyzer = audioCtx.createAnalyser();

        source.connect(analyzer);
        analyzer.connect(audioCtx.destination);

        analyzer.fftSize = 256;

        data = new Uint8Array(analyzer.frequencyBinCount);

        console.log(data);
    }

    audioCtx.resume();
    if (animationFrameId === null) {
        animationFrameId = requestAnimationFrame(draw);
    }
};

audio.onpause = () => {
    if (animationFrameId !== null) {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
    }
};