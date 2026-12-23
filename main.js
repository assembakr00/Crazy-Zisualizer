const file = document.getElementById("file");
const audio = document.getElementById("audio");
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const dropZone = document.getElementById("drop-zone");
const fileName = document.getElementById("file-name");
const sensitivity = document.getElementById("sensitivity");
const glow = document.getElementById("glow");
const colorMode = document.getElementById("color-mode");

colorMode.onchange = () => {
    document.body.classList.toggle("ghosty", colorMode.value === "ghosty");
};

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
            fileName.textContent = savedFile.result.name;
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
    fileName.textContent = audioFile.name;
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
    const elapsed = Math.floor(audio.currentTime / 10);
    const ringCount = colorMode.value === "ghosty" ? 6 + elapsed : Math.min(30, 6 + elapsed);
    const chaos = colorMode.value === "ghosty" ? 1 + elapsed * 0.08 : 1 + Math.min(elapsed * 0.08, 1.5);

    for (let ring = 0; ring < ringCount; ring++) {
        ctx.beginPath();

        if (colorMode.value === "ghosty") {
            const lineY = ((ring + 0.5) / ringCount) * canvas.height;

            for (const direction of [-1, 1]) {
                for (let i = 0; i < data.length / 2; i++) {
                    const x = centerX + direction * (i / (data.length / 2)) * centerX;
                    const value = data[(i + ring * 12) % data.length] / 255;
                    const y = lineY + (value - 0.5) * canvas.height * sensitivity.value * chaos;

                    if (i === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                }
            }

            ctx.strokeStyle = "rgba(245, 242, 230, 0.75)";
        } else {
            const baseRadius = size * (0.22 + (ring / ringCount) * 0.23);

            for (let i = 0; i < data.length; i++) {
                const angle = (i / data.length) * Math.PI * 2;
                const value = data[(i + ring * 12) % data.length] / 255;
                const radius = baseRadius + value * size * 0.035 * chaos * sensitivity.value;
                const x = centerX + Math.cos(angle) * radius;
                const y = centerY + Math.sin(angle) * radius;

                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }

            ctx.closePath();
            ctx.strokeStyle = `hsl(${Math.random() * 360}, 100%, 50%)`;
        }

        ctx.lineWidth = 2;
        ctx.shadowColor = ctx.strokeStyle;
        ctx.shadowBlur = glow.checked ? 14 : 0;
        ctx.stroke();
    }

    ctx.shadowBlur = 0;
    animationFrameId = requestAnimationFrame(draw);
}

audio.onplay = () => {
    if (!audioCtx) {
        audioCtx = new AudioContext(); 
        const source = audioCtx.createMediaElementSource(audio);
        analyzer = audioCtx.createAnalyser();

        source.connect(analyzer);
        analyzer.connect(audioCtx.destination);

        analyzer.fftSize = 2048;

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