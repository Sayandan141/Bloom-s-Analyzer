from pymongo import MongoClient
from flask import Flask, request, jsonify
from flask_cors import CORS
from datetime import datetime
import random
import torch
import pickle
from transformers import BertTokenizer, BertForSequenceClassification

# === MongoDB Setup ===
MONGO_URI= "mongodb+srv://bloomuser:GhEBnclfDQ4oXF4T@cluster0.qcs63.mongodb.net/retryWrites=true&w=majority&appName=Cluster0"
client = MongoClient(MONGO_URI)
db = client["bloom_analysis_db"]
history_collection = db["analysis_history"]

# === Flask App ===
app = Flask(__name__)
CORS(app)

# === Load ML Model ===
model = BertForSequenceClassification.from_pretrained("bloom_model")
tokenizer = BertTokenizer.from_pretrained("bloom_model")
with open("label_encoder.pkl", "rb") as f:
    label_encoder = pickle.load(f)
model.eval()  # Ensure model is in inference mode

# === Bloom Prediction ===
def predict_bloom_level(question):
    inputs = tokenizer(question, return_tensors="pt", truncation=True, padding=True)
    with torch.no_grad():
        outputs = model(**inputs)
    probs = torch.nn.functional.softmax(outputs.logits, dim=-1)
    pred_idx = torch.argmax(probs, dim=1).item()
    pred_label = label_encoder.inverse_transform([pred_idx])[0]
    confidence = probs[0][pred_idx].item()

    return pred_label, pred_idx + 1, [f"Predicted with {round(confidence * 100, 2)}% confidence."]

# === /analyze endpoint ===
@app.route("/analyze", methods=["POST"])
def analyze():
    data = request.get_json()
    questions = data.get("questions", [])
    topic = data.get("topic", "")
    results = []

    for question in questions:
        level, level_number, reasons = predict_bloom_level(question)
        results.append({
            "question": question,
            "level": level,
            "level_number": level_number,
            "reasons": reasons
        })

    # Calculate average confidence as a proxy for accuracy
    confidences = [float(r["reasons"][0].split()[2].replace('%', '')) for r in results if r["reasons"]]
    accuracy = round(sum(confidences) / len(confidences), 2) if confidences else 85.0

    entry = {
        "topic": topic,
        "questions": questions,
        "analysis": results,
        "accuracy": accuracy,
        "timestamp": datetime.now().isoformat()
    }

    history_collection.insert_one(entry)

    return jsonify({
        "results": results,
        "accuracy": accuracy
    })

# === /history endpoint ===
@app.route("/history", methods=["GET"])
def get_history():
    entries = list(history_collection.find({}, {"_id": 0}))
    entries.sort(key=lambda x: x.get("timestamp", ""), reverse=True)
    return jsonify(entries)

if __name__ == "__main__":
    app.run(debug=True)
