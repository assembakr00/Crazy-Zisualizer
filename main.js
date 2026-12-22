const file = document.getElementById("file");
const audio = document.getElementById("audio");
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

file.onchange = () => {
    if (!file.files.length) return;

    audio.src = URL.createObjectURL(file.files[0]);
};

let audioCtx;
let analyzer;
let data;
let animationFrameId = null;

function draw() {
    analyzer.getByteFrequencyData(data);

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const barWidth = canvas.width / data.length;

    for (let i = 0; i < data.length; i++) {
        const height = (data[i] / 255) * canvas.height;
        ctx.fillStyle = `hsl(${Math.random() * 360}, 100%, 50%)`;

        ctx.fillRect(
            i * barWidth,
            canvas.height - height,
            barWidth - 1,
            height
        );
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