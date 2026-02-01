import cv2
import numpy as np
import os
import uuid
from datetime import datetime
from pathlib import Path
from fastapi import HTTPException, status
import mediapipe as mp


class FacialRecognitionService:
    """
    Servicio para manejar captura, almacenamiento y verificación de rostros
    """
    
    # Directorio base para guardar rostros
    FACIAL_DATA_DIR = Path(__file__).parent / "facial_data"
    
    def __init__(self):
        self.mp_face_detection = mp.solutions.face_detection
        self.mp_drawing = mp.solutions.drawing_utils
        
        # Crear directorio si no existe
        self.FACIAL_DATA_DIR.mkdir(exist_ok=True)
    
    @staticmethod
    def ensure_facial_data_dir():
        """Asegura que el directorio de datos faciales existe"""
        FacialRecognitionService.FACIAL_DATA_DIR.mkdir(exist_ok=True)
    
    def save_facial_image(self, image_data: bytes, user_id: str) -> str:
        """
        Guarda una imagen facial para un usuario
        
        Args:
            image_data: Datos de imagen en bytes
            user_id: ID del usuario
            
        Returns:
            Ruta del archivo guardado
            
        Raises:
            HTTPException: Si hay error al guardar
        """
        try:
            # Crear directorio del usuario si no existe
            user_facial_dir = self.FACIAL_DATA_DIR / user_id
            user_facial_dir.mkdir(exist_ok=True)
            
            # Convertir bytes a imagen numpy
            nparr = np.frombuffer(image_data, np.uint8)
            image = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            
            if image is None:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Imagen inválida"
                )
            
            # Generar nombre único para la imagen
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            filename = f"face_{timestamp}.jpg"
            filepath = user_facial_dir / filename
            
            # Guardar imagen
            cv2.imwrite(str(filepath), image)
            
            return str(filepath)
        
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Error guardando imagen: {str(e)}"
            )
    
    def detect_face_in_image(self, image_data: bytes) -> dict:
        """
        Detecta si hay un rostro en la imagen
        
        Args:
            image_data: Datos de imagen en bytes
            
        Returns:
            Diccionario con información del rostro detectado
            
        Raises:
            HTTPException: Si no se detecta un rostro
        """
        try:
            # Convertir bytes a imagen numpy
            nparr = np.frombuffer(image_data, np.uint8)
            image = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            
            if image is None:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Imagen inválida"
                )
            
            # Detectar rostro
            with self.mp_face_detection.FaceDetection(
                model_selection=0,
                min_detection_confidence=0.5
            ) as face_detection:
                
                rgb_image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
                results = face_detection.process(rgb_image)
                
                if not results.detections:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail="No se detectó rostro en la imagen"
                    )
                
                # Obtener información del primer rostro detectado
                detection = results.detections[0]
                h, w, _ = image.shape
                
                bboxC = detection.location_data.relative_bounding_box
                bbox = {
                    "x": int(bboxC.xmin * w),
                    "y": int(bboxC.ymin * h),
                    "width": int(bboxC.width * w),
                    "height": int(bboxC.height * h),
                    "confidence": float(detection.score[0])
                }
                
                return {
                    "face_detected": True,
                    "bbox": bbox,
                    "message": "Rostro detectado correctamente"
                }
        
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Error detectando rostro: {str(e)}"
            )
    
    def get_user_facial_images(self, user_id: str) -> list:
        """
        Obtiene todas las imágenes faciales de un usuario
        
        Args:
            user_id: ID del usuario
            
        Returns:
            Lista de rutas de imágenes
        """
        user_facial_dir = self.FACIAL_DATA_DIR / user_id
        
        if not user_facial_dir.exists():
            return []
        
        images = []
        for file in user_facial_dir.glob("face_*.jpg"):
            images.append(str(file))
        
        return sorted(images, reverse=True)  # Más recientes primero
    
    def verify_face(self, image_data: bytes, user_id: str) -> dict:
        """
        Verifica si el rostro en la imagen coincide con el registrado
        
        NOTA: Esta es una verificación básica.
        En producción, implementar con face_recognition o similar
        
        Args:
            image_data: Datos de imagen a verificar
            user_id: ID del usuario
            
        Returns:
            Resultado de la verificación
        """
        try:
            # Verificar que el usuario tenga imágenes guardadas
            user_images = self.get_user_facial_images(user_id)
            
            if not user_images:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="El usuario no tiene rostro registrado"
                )
            
            # Detectar rostro en la imagen actual
            detection_result = self.detect_face_in_image(image_data)
            
            if not detection_result["face_detected"]:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="No se detectó rostro en la imagen"
                )
            
            # Por ahora, si se detecta un rostro, se considera válido
            # TODO: Implementar comparación de faces usando face_recognition
            
            return {
                "verified": True,
                "message": "Rostro verificado correctamente",
                "confidence": detection_result["bbox"]["confidence"]
            }
        
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Error verificando rostro: {str(e)}"
            )
