import pandas as pd
from datasets import Dataset
from transformers import BertTokenizer, BertForSequenceClassification, Trainer, TrainingArguments
import torch
import pickle
from sklearn.preprocessing import LabelEncoder
from sklearn.model_selection import train_test_split

# Step 1: Load and map categories
bt_map = {
    "BT1": "Remember",
    "BT2": "Understand",
    "BT3": "Apply",
    "BT4": "Analyze",
    "BT5": "Evaluate",
    "BT6": "Create"
}

df = pd.read_csv(r"C:\Users\rik12\Desktop\NLP_Final_Year\nlp-app\src\blooms_taxonomy_dataset.csv")
df["bloom_level"] = df["Category"].map(bt_map)

# Step 2: Encode labels
label_encoder = LabelEncoder()
df["label"] = label_encoder.fit_transform(df["bloom_level"])

with open("label_encoder.pkl", "wb") as f:
    pickle.dump(label_encoder, f)

# Step 3: Split dataset
train_texts, val_texts, train_labels, val_labels = train_test_split(
    df["Questions"].tolist(),
    df["label"].tolist(),
    test_size=0.2,
    random_state=42
)

# Step 4: Tokenization
tokenizer = BertTokenizer.from_pretrained("bert-base-uncased")
train_encodings = tokenizer(train_texts, truncation=True, padding=True)
val_encodings = tokenizer(val_texts, truncation=True, padding=True)

class BloomDataset(torch.utils.data.Dataset):
    def __init__(self, encodings, labels):
        self.encodings = encodings
        self.labels = labels
    def __getitem__(self, idx):
        item = {key: torch.tensor(val[idx]) for key, val in self.encodings.items()}
        item["labels"] = torch.tensor(self.labels[idx])
        return item
    def __len__(self):
        return len(self.labels)

train_dataset = BloomDataset(train_encodings, train_labels)
val_dataset = BloomDataset(val_encodings, val_labels)

# Step 5: Model and Training Setup
model = BertForSequenceClassification.from_pretrained("bert-base-uncased", num_labels=6)

training_args = TrainingArguments(
    output_dir="./results",
    evaluation_strategy="epoch",
    per_device_train_batch_size=8,
    per_device_eval_batch_size=8,
    num_train_epochs=4,
    weight_decay=0.01,
    save_strategy="epoch",
    load_best_model_at_end=True,
)

trainer = Trainer(
    model=model,
    args=training_args,
    train_dataset=train_dataset,
    eval_dataset=val_dataset,
    tokenizer=tokenizer,
)

# Step 6: Train
trainer.train()

# Step 7: Save the model
model.save_pretrained("./bloom_model")
tokenizer.save_pretrained("./bloom_model")
