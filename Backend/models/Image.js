import mongoose from "mongoose";

const ImageSchema = new mongoose.Schema({
  kind: {
    type: String,
    enum: ["image", "document"],
    default: "image",
  },
  filename: {
    type: String,
    required: true,
  },
  url: {
    type: String,
    required: true,
  },
  mimeType: {
    type: String,
    required: true,
  },
  size: {
    type: Number,
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

export default mongoose.model("Image", ImageSchema);
