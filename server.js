const express = require("express");
const axios = require("axios");
const cors = require("cors");
const { spawn } = require("yt-dlp-exec"); // use yt-dlp-exec
const path = require("path");

const app = express();
app.use(cors());

// API keys rotation
const API_KEYS = [
    "AIzaSyCKalRjdai_kTTy9EDJXUMcxTZWgTAtJ4Y",
    "AIzaSyCeidOGnq2B7YqYqOcTnyppzdsup8ExYA",
    "AIzaSyA8u1ouSeByriv4gQMaPDqcD-I3qYfkKkU",
    "AIzaSyBWNZ8AH57qIpzLx0-2vLPQJJ3c-Y553og",
    "AIzaSyBuydWvV3vKXAP23b71-Lyu0wj2q7U48oc"
];
let keyIndex = 0;
function getNextKey() {
    const key = API_KEYS[keyIndex];
    keyIndex = (keyIndex + 1) % API_KEYS.length;
    return key;
}

// Search endpoint
app.get("/search", async (req, res) => {
    const query = req.query.q;
    if (!query) return res.status(400).json({ error: "Missing query" });
    try {
        const apiKey = getNextKey();
        const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=20&q=${encodeURIComponent(query)}&key=${apiKey}`;
        const { data } = await axios.get(url);
        res.json(data.items);
    } catch (err) {
        res.status(500).json({ error: "Search failed", details: err.message });
    }
});

// Stream MP4 directly
app.get("/download/mp4", (req, res) => {
    const videoId = req.query.id;
    if (!videoId) return res.status(400).send("Missing video ID");

    const videoUrl = `https://www.youtube.com/watch?v=${videoId}`;

    // get the video title
    const titleProcess = spawn(videoUrl, { dumpSingleJson: true, flatPlaylist: true });
    let title = videoId;

    titleProcess.stdout.on("data", (data) => {
        try {
            const info = JSON.parse(data.toString());
            title = info.title.replace(/[\/\\?%*:|"<>]/g, "_");
        } catch {}
    });

    titleProcess.on("close", () => {
        res.setHeader("Content-Disposition", `attachment; filename="${title}.mp4"`);

        // Stream mp4 directly
        const downloadProcess = spawn(videoUrl, {
            format: "bestvideo+bestaudio/best",
            mergeOutputFormat: "mp4",
            output: "-"
        });

        downloadProcess.stdout.pipe(res);

        downloadProcess.stderr.on("data", (data) => {
            console.error(data.toString());
        });

        downloadProcess.on("close", () => {
            res.end();
        });
    });
});

// Stream MP3 directly
app.get("/download/mp3", (req, res) => {
    const videoId = req.query.id;
    if (!videoId) return res.status(400).send("Missing video ID");

    const videoUrl = `https://www.youtube.com/watch?v=${videoId}`;
    let title = videoId;

    const titleProcess = spawn(videoUrl, { dumpSingleJson: true, flatPlaylist: true });
    titleProcess.stdout.on("data", (data) => {
        try {
            const info = JSON.parse(data.toString());
            title = info.title.replace(/[\/\\?%*:|"<>]/g, "_");
        } catch {}
    });

    titleProcess.on("close", () => {
        res.setHeader("Content-Disposition", `attachment; filename="${title}.mp3"`);

        // Stream mp3 directly
        const downloadProcess = spawn(videoUrl, {
            extractAudio: true,
            audioFormat: "mp3",
            output: "-"
        });

        downloadProcess.stdout.pipe(res);

        downloadProcess.stderr.on("data", (data) => {
            console.error(data.toString());
        });

        downloadProcess.on("close", () => {
            res.end();
        });
    });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`✅ Server running on port ${PORT}`));
