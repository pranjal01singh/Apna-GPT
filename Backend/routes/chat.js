import express from 'express';
import multer from "multer";
import path from "path";
import fs from "fs";
import Thread from '../models/Thread.js';
import Image from "../models/Image.js";
import getGeminiAPIResponse, { getGroqVisionResponse } from '../utils/gemini.js';
import pdf from "pdf-parse";
import mammoth from "mammoth";

const router = express.Router();

const uploadsDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadsDir);
    },
    filename: (req, file, cb) => {
        const safeName = file.originalname.replace(/\s+/g, "_");
        cb(null, `${Date.now()}_${safeName}`);
    },
});

const allowedMimeTypes = new Set([
    "image/png",
    "image/jpeg",
    "image/webp",
    "image/gif",
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "text/plain",
]);

const fileFilter = (req, file, cb) => {
    if (allowedMimeTypes.has(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error("Only images or documents are allowed"));
    }
};

const upload = multer({ storage, fileFilter });
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

//test

router.post('/test', async(req,res) => {
    try{
        const thread = new Thread({
            threadId: 'abc',
            title: 'Testing New Thread2'
        });
        const response = await thread.save();
        res.send(response);
    }
   
    catch(err){
        console.log(err);
        res.status(500).json({error: "failed to save in DB"});
    }
});

//get all threads
router.get('/thread', async(req,res) => {
    try {
        //most recent thread at top
        const threads = await Thread.find({}).sort({updatedAt: -1});
        res.json(threads);
    } catch (err) {
        console.log(err);
        res.status(500).json({error: "Failed to fetch threads"});
    }
});

// get single thread
router.get('/thread/:threadId', async(req,res) => {
    const { threadId } = req.params;
    try {
        const thread = await Thread.findOne({threadId});
        if(!thread){
            res.status(404).json({error: "Thread not found"});
        }
        res.json(thread.messages);
    } catch (err) {
        console.log(err);
        res.status(500).json({error: "failed to fetch chat"});
    }
});

//delete thread
router.delete("/thread/:threadId", async (req, res) => {
    const { threadId } = req.params;
    try {
        const deletedThread = await Thread.findOneAndDelete({ threadId });
        if (!deletedThread) {
            return res.status(404).json({ error: "Thread not found" });
        }
        res.status(200).json({ success: "Thread deleted successfully" });
    } catch (err) {
        console.log(err);
        res.status(500).json({ error: "Failed to delete thread" });
    }

});

// Chat 
router.post("/chat", async (req, res) => {
    const { threadId, message } = req.body;
    if(!threadId || !message){
        res.status(400).json({error: "missing required fields"});
    }
    try {
        let thread = await Thread.findOne({ threadId });
         if(!thread) {
            //create a new thread in Db
            thread = new Thread({
                threadId,
                title: message,
                messages: [{role: "user", content: message}]
            });
        } else {
            thread.messages.push({role: "user", content: message});
        }

        // AI response
        const aiReply = await getGeminiAPIResponse(message);

        // save AI reply
        thread.messages.push({
            role: "assistant",
            content: aiReply
        });
        thread.updatedAt = new Date();
        await thread.save();

        res.json({
            reply: aiReply
        });

    } catch (err) {
        console.log(err);
        res.status(500).json({
            error: "Chat failed"
        });
    }

});

// Edit a previous user message and regenerate assistant reply
router.post("/chat/edit", async (req, res) => {
    const { threadId, messageIndex, message } = req.body;
    if (!threadId || messageIndex === undefined || message === undefined) {
        return res.status(400).json({ error: "missing required fields" });
    }
    try {
        const thread = await Thread.findOne({ threadId });
        if (!thread) {
            return res.status(404).json({ error: "Thread not found" });
        }

        const idx = Number(messageIndex);
        if (!Number.isInteger(idx) || idx < 0 || idx >= thread.messages.length) {
            return res.status(400).json({ error: "Invalid message index" });
        }

        if (thread.messages[idx].role !== "user") {
            return res.status(400).json({ error: "Only user messages can be edited" });
        }

        thread.messages[idx].content = message;
        thread.messages = thread.messages.slice(0, idx + 1);

        const aiReply = await getGeminiAPIResponse(message);
        thread.messages.push({
            role: "assistant",
            content: aiReply
        });

        if (idx === 0) {
            thread.title = message;
        }

        thread.updatedAt = new Date();
        await thread.save();

        res.json({
            messages: thread.messages
        });
    } catch (err) {
        console.log(err);
        res.status(500).json({
            error: "Edit failed"
        });
    }
});

// Image upload
router.post("/upload", upload.single("image"), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: "No image uploaded" });
        }

        const url = `${req.protocol}://${req.get("host")}/uploads/${req.file.filename}`;
        const kind = req.file.mimetype?.startsWith("image/") ? "image" : "document";
        const image = await Image.create({
            filename: req.file.filename,
            url,
            mimeType: req.file.mimetype,
            size: req.file.size,
            kind,
        });

        res.status(201).json({ id: image._id, url, kind, filename: req.file.filename, mimeType: req.file.mimetype, size: req.file.size });
    } catch (err) {
        console.log(err);
        res.status(500).json({ error: "Failed to upload image" });
    }
});

const fileToDataUrl = (filePath, mimeType) => {
    const fileBuffer = fs.readFileSync(filePath);
    if (fileBuffer.length > MAX_IMAGE_BYTES) {
        throw new Error("Image too large for analysis");
    }
    const base64 = fileBuffer.toString("base64");
    return `data:${mimeType};base64,${base64}`;
};

router.post("/analyze-image", async (req, res) => {
    const { filename } = req.body;
    if (!filename) {
        return res.status(400).json({ error: "filename is required" });
    }
    try {
        const filePath = path.join(uploadsDir, filename);
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ error: "File not found" });
        }
        const fileRecord = await Image.findOne({ filename });
        const mimeType = fileRecord?.mimeType;
        if (!mimeType || !mimeType.startsWith("image/")) {
            return res.status(400).json({ error: "File is not an image" });
        }
        const imageUrl = fileToDataUrl(filePath, mimeType);
        const prompt = "Analyze this image and describe it briefly. If there is any text, extract it.";
        const analysis = await getGroqVisionResponse({ prompt, imageUrl });
        if (!analysis) {
            return res.status(500).json({ error: "No analysis generated by model" });
        }
        res.json({ analysis });
    } catch (err) {
        console.log(err);
        const message = err?.message === "Image too large for analysis"
            ? "Image too large for analysis. Please upload an image under 4MB."
            : err?.message || "Failed to analyze image";
        res.status(500).json({ error: message });
    }
});

const extractTextFromFile = async (filePath, mimeType) => {
    if (mimeType === "text/plain") {
        return fs.readFileSync(filePath, "utf8");
    }
    if (mimeType === "application/pdf") {
        const dataBuffer = fs.readFileSync(filePath);
        const data = await pdf(dataBuffer);
        return data.text || "";
    }
    if (mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
        const result = await mammoth.extractRawText({ path: filePath });
        return result.value || "";
    }
    throw new Error("Unsupported document type for analysis");
};

router.post("/analyze", async (req, res) => {
    const { filename } = req.body;
    if (!filename) {
        return res.status(400).json({ error: "filename is required" });
    }
    try {
        const filePath = path.join(uploadsDir, filename);
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ error: "File not found" });
        }
        const fileRecord = await Image.findOne({ filename });
        const mimeType = fileRecord?.mimeType;
        if (!mimeType) {
            return res.status(400).json({ error: "Unknown file type" });
        }
        const text = await extractTextFromFile(filePath, mimeType);
        if (!text.trim()) {
            return res.status(400).json({ error: "No readable text found in document" });
        }
        const prompt = `Summarize the following document and list key points:\\n\\n${text}`;
        const analysis = await getGeminiAPIResponse(prompt);
        res.json({ analysis: analysis || "No analysis generated." });
    } catch (err) {
        console.log(err);
        res.status(500).json({ error: "Failed to analyze document" });
    }
});

export default router;
