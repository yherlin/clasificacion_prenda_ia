import tensorflow as tf
import keras  # <- Impórtalo directo, sin el "from tensorflow"
import numpy as np
import os

# Fashion MNIST dataset class names
CLASS_NAMES = [
    'T-shirt/top', 'Trouser', 'Pullover', 'Dress', 'Coat',
    'Sandal', 'Shirt', 'Sneaker', 'Bag', 'Ankle boot'
]

def create_model():
    """Create the neural network model"""
    model = keras.Sequential([
        keras.layers.Flatten(input_shape=(28, 28)),
        keras.layers.Dense(128, activation='relu'),
        keras.layers.Dropout(0.2),  # Add dropout to reduce overfitting
        keras.layers.Dense(10, activation='softmax')
    ])
    
    model.compile(
        optimizer='adam',
        loss='sparse_categorical_crossentropy',
        metrics=['accuracy']
    )
    
    return model

def train_and_save_model():
    """Train the model on Fashion MNIST and save to file"""
    print("Loading Fashion MNIST dataset...")
    
    # Load Fashion MNIST dataset
    fashion_mnist = keras.datasets.fashion_mnist
    (train_images, train_labels), (test_images, test_labels) = fashion_mnist.load_data()
    
    # Normalize pixel values to [0, 1]
    train_images = train_images / 255.0
    test_images = test_images / 255.0
    
    print(f"Training data shape: {train_images.shape}")
    print(f"Training labels shape: {train_labels.shape}")
    print(f"Test data shape: {test_images.shape}")
    
    # Create and train model
    model = create_model()
    
    print("\nTraining model...")
    history = model.fit(
        train_images, train_labels,
        epochs=15,
        validation_data=(test_images, test_labels),
        verbose=1
    )
    
    # Evaluate model
    test_loss, test_acc = model.evaluate(test_images, test_labels, verbose=0)
    print(f"\nTest accuracy: {test_acc:.4f}")
    print(f"Test loss: {test_loss:.4f}")
    
    # Save model
    os.makedirs('model', exist_ok=True)
    model_path = 'model/clothing_model.h5'
    model.save(model_path)
    print(f"\nModel saved to {model_path}")
    
    # Print sample predictions
    print("\nSample predictions on test set:")
    predictions = model.predict(test_images[:5])
    for i, pred in enumerate(predictions):
        predicted_class = np.argmax(pred)
        print(f"  Image {i+1}: Predicted = {CLASS_NAMES[predicted_class]}, Actual = {CLASS_NAMES[test_labels[i]]}")
    
    return model

if __name__ == '__main__':
    train_and_save_model()