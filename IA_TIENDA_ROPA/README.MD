# README.md
# AI Clothing Classifier - Warehouse Intelligence

# README.md
# Clasificador de ropa con IA - Inteligencia de almacén

Aplicación web inteligente para la clasificación de prendas en tiempo real mediante visión artificial y TensorFlow.

Diseñada para que las empresas de moda automaticen la clasificación de inventario mediante webcam.

## Características
- Captura de webcam en vivo y clasificación en tiempo real (modelo Fashion-MNIST)
- 10 categorías de ropa: Camiseta, Pantalones, Jersey, Vestido, Abrigo, Sandalia, Camisa, Zapatillas, Bolso, Botas
- Visualización del porcentaje de confianza y tiempo de procesamiento
- Historial de predicciones con panel de análisis de sesión
- Modo oscuro/claro, modo de captura automática, exportación a CSV, retroalimentación sonora
- Punto final de la API REST `/predict`

## Tecnologías utilizadas
- **Frontend:** HTML5, Bootstrap 5, JavaScript (WebRTC, Fetch API)
- **Backend:** Python, Flask, OpenCV, NumPy
- **IA:** TensorFlow / Keras (Red neuronal: Flatten + Dense 128 + Dropout + Softmax)

## Instalación

1. Clonar el repositorio:
```bash
git clone https://github.com/yherlin/
cd clothing_classifier_ai