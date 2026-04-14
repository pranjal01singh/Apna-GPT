import express from 'express';
import 'dotenv/config';
import cors from 'cors';
import mongoose from 'mongoose';
import dns from 'node:dns';
import path from "path";
import { fileURLToPath } from "url";
import chatRoutes from './routes/chat.js'
// import { GoogleGenerativeAI } from "@google/generative-ai";

const app = express();
const port = process.env.PORT || 8080;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dns.setServers(['8.8.8.8', '1.1.1.1']);

app.use(express.json());
app.use(cors());
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.use("/api", chatRoutes);

app.listen(port, () => {
    console.log(`server running on ${port}`);
    connectDB();
});
const connectDB = async() => {
    const uri = process.env.MONGODB_URI;

    if (!uri) {
        console.error("MONGODB_URI is not defined. Check your Backend/.env file.");
        process.exit(1);
    }

    try {
        await mongoose.connect(uri, {
            serverSelectionTimeoutMS: 10000,
        });
        console.log("Connected with Database!");
    } catch(err) {
        console.error("Failed to connect with Db", err);
        process.exit(1);
    }
}
// const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
// app.post("/test", async (req, res) => {
//     try {
//         const model = genAI.getGenerativeModel({
//             model: "gemini-2.5-flash"
//         });
//         const result = await model.generateContent("give factorial program");
//         const response = result.response.text();
//         res.send(response);
//     } catch (error) {
//         console.log(error);
//         res.status(500).json({ error: "Request failed" });
//     }
// });

