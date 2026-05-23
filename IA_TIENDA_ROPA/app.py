# app.py
import os
import base64
import cv2
import numpy as np
import tensorflow as tf
from flask import Flask, render_template, request, jsonify
import time
import sys

# Initialize Flask app
app = Flask(__name__)
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB limit

# Path to the trained model
MODEL_PATH = 'model/clothing_model.h5'

# Fashion MNIST class names
CLASS_NAMES = [
    'T-shirt/top', 'Pants', 'Pullover', 'Dress', 'Coat',
    'Sandal', 'Shirt', 'Sneaker', 'Bag', 'Boot'
]

# Load model with caching
model = None

def load_model():
    """Load the trained Keras model"""
    global model
    if model is None:
        try:
            model = tf.keras.models.load_model(MODEL_PATH)
            print("Model loaded successfully")
        except Exception as e:
            print(f"Error loading model: {e}")
            sys.exit(1)
    return model

def preprocess_image(image_array):
    """
    Preprocess image for Fashion MNIST model:
    - Convert to grayscale
    - Resize to 28x28
    - Normalize pixel values to [0,1]
    - Invert colors to match Fashion MNIST style (light on dark)
    - Reshape for model input
    """
    # Convert to grayscale if needed
    if len(image_array.shape) == 3:
        gray = cv2.cvtColor(image_array, cv2.COLOR_BGR2GRAY)
    else:
        gray = image_array
    
    # Resize to 28x28
    resized = cv2.resize(gray, (28, 28), interpolation=cv2.INTER_AREA)
    
    # Invert colors: Fashion MNIST has light objects on dark background
    # Assuming captured image has dark object on light background, we invert
    inverted = 255 - resized
    
    # Normalize to [0, 1]
    normalized = inverted.astype(np.float32) / 255.0
    
    # Reshape for model: (1, 28, 28, 1)
    input_data = normalized.reshape(1, 28, 28, 1)
    
    return input_data

@app.route('/')
def index():
    """Serve the main web page"""
    return render_template('index.html')

@app.route('/predict', methods=['POST'])
def predict():
    """
    Endpoint for clothing classification.
    Receives base64 image, processes it, returns prediction.
    """
    start_time = time.time()
    
    try:
        # Get JSON data from request
        data = request.get_json()
        if not data or 'image' not in data:
            return jsonify({'error': 'No image provided'}), 400
        
        image_data = data['image']
        
        # Decode base64 image
        # Remove data URL prefix if present
        if ',' in image_data:
            image_data = image_data.split(',')[1]
        
        # Decode base64 to bytes
        image_bytes = base64.b64decode(image_data)
        
        # Convert bytes to numpy array for OpenCV
        np_array = np.frombuffer(image_bytes, np.uint8)
        image = cv2.imdecode(np_array, cv2.IMREAD_COLOR)
        
        if image is None:
            return jsonify({'error': 'Invalid image data'}), 400
        
        # Preprocess the image
        processed_input = preprocess_image(image)
        
        # Load model and make prediction
        model = load_model()
        predictions = model.predict(processed_input, verbose=0)
        
        # Get predicted class and confidence
        predicted_idx = np.argmax(predictions[0])
        confidence = float(predictions[0][predicted_idx]) * 100
        garment_type = CLASS_NAMES[predicted_idx]
        
        processing_time = (time.time() - start_time) * 1000  # in milliseconds
        
        return jsonify({
            'garment': garment_type,
            'confidence': round(confidence, 2),
            'processing_time': round(processing_time, 2),
            'class_index': int(predicted_idx)
        })
    
    except Exception as e:
        print(f"Prediction error: {str(e)}")
        return jsonify({'error': 'Prediction failed', 'details': str(e)}), 500

@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({'status': 'healthy'})

if __name__ == '__main__':
    # Verify model exists before starting
    if not os.path.exists(MODEL_PATH):
        print(f"Model not found at {MODEL_PATH}. Please run model/train_model.py first.")
        sys.exit(1)
    
    # Preload model
    load_model()
    
    # Run Flask app
    app.run(
    host="0.0.0.0",
    port=5000,
    debug=True,
    ssl_context='adhoc'
)