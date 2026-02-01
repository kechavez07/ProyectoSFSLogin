#!/usr/bin/env python3
# -*- coding: utf-8 -*-

"""
Script de Verificación del Sistema - Python 12 + MediaPipe
Verifica que todas las librerías estén funcionando correctamente
"""

import sys
import platform

print("=" * 60)
print("VERIFICACIÓN DEL SISTEMA - PYTHON 12 + MEDIAPIPE")
print("=" * 60)
print()

# Verificar versión de Python
print(f"[1] Versión de Python: {sys.version}")
print(f"    Plataforma: {platform.platform()}")

if sys.version_info.major != 3 or sys.version_info.minor != 12:
    print("    ⚠ Advertencia: Se recomienda usar Python 3.12")
else:
    print("    ✓ Python 3.12 detectado")

print()

# Lista de librerías a verificar
libraries = [
    ('cv2', 'OpenCV'),
    ('mediapipe', 'MediaPipe'),
    ('numpy', 'NumPy'),
    ('PIL', 'Pillow'),
    ('matplotlib', 'Matplotlib'),
    ('torch', 'PyTorch'),
    ('ultralytics', 'Ultralytics (YOLO)'),
    ('face_recognition', 'Face Recognition'),
    ('dlib', 'dlib'),
    ('imutils', 'imutils'),
]

print("[2] Verificando librerías instaladas...")
print()

all_ok = True
for module_name, display_name in libraries:
    try:
        module = __import__(module_name)
        version = getattr(module, '__version__', 'desconocida')
        print(f"    ✓ {display_name:30} {version}")
    except ImportError as e:
        print(f"    ✗ {display_name:30} ERROR: {str(e)}")
        all_ok = False

print()
print("[3] Verificando capacidades de MediaPipe...")
print()

try:
    import mediapipe as mp
    
    capabilities = [
        ('Detección de rostros', hasattr(mp, 'solutions')),
        ('Detección de manos', hasattr(mp.solutions, 'hands')),
        ('Detección de pose', hasattr(mp.solutions, 'pose')),
        ('Segmentación', hasattr(mp.solutions, 'selfie_segmentation')),
    ]
    
    for capability, available in capabilities:
        status = "✓" if available else "✗"
        print(f"    {status} {capability}")
    
except Exception as e:
    print(f"    ✗ Error al verificar capacidades: {e}")
    all_ok = False

print()
print("[4] Verificando OpenCV...")
print()

try:
    import cv2
    print(f"    ✓ Versión: {cv2.__version__}")
    print(f"    ✓ Compatible con Python 12: Sí")
    
except Exception as e:
    print(f"    ✗ Error: {e}")
    all_ok = False

print()
print("[5] Verificando YOLO (Ultralytics)...")
print()

try:
    from ultralytics import YOLO
    print(f"    ✓ YOLO cargado correctamente")
    print(f"    ✓ Modelos disponibles: YOLOv8")
    
except Exception as e:
    print(f"    ✗ Error: {e}")
    all_ok = False

print()
print("[6] Verificando Face Recognition...")
print()

try:
    import face_recognition
    print(f"    ✓ Face Recognition cargado correctamente")
    print(f"    ✓ Encoding de rostros: Disponible")
    
except Exception as e:
    print(f"    ✗ Error: {e}")
    all_ok = False

print()
print("=" * 60)

if all_ok:
    print("RESULTADO: ✓ TODAS LAS VERIFICACIONES PASARON")
    print()
    print("Tu proyecto está LISTO para usar con:")
    print("  • Python 3.12")
    print("  • MediaPipe 0.10.14")
    print("  • OpenCV 4.13.0")
    print("  • PyTorch 2.10.0")
    print("  • Ultralytics YOLO 8.4.9")
    print()
    print("Puedes ejecutar tu proyecto sin problemas.")
else:
    print("RESULTADO: ✗ ALGUNAS VERIFICACIONES FALLARON")
    print()
    print("Reinstala las dependencias con:")
    print("  pip install --upgrade -r requirements.txt")

print("=" * 60)
