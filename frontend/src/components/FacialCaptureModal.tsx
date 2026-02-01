import React, { useRef, useEffect, useState } from 'react';
import { AlertCircle, Loader, CheckCircle } from 'lucide-react';
import { FaceDetector, FilesetResolver } from '@mediapipe/tasks-vision';

interface FacialCaptureModalProps {
  isOpen: boolean;
  onCapture: (imageBase64: string) => void;
  onClose: () => void;
  isLoading?: boolean;
  mode: 'capture' | 'verify';
  title?: string;
  description?: string;
}

interface FaceBox {
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number;
}

const FacialCaptureModal: React.FC<FacialCaptureModalProps> = ({
  isOpen,
  onCapture,
  onClose,
  isLoading = false,
  mode = 'capture',
  title = 'Captura Facial',
  description = 'Por favor, mire directamente a la cámara y parpadee 3 veces',
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const [cameraPermission, setCameraPermission] = useState<'pending' | 'granted' | 'denied'>('pending');
  const [blinkCount, setBlinkCount] = useState(0);
  const [isCaptured, setIsCaptured] = useState(false);
  const [error, setError] = useState('');
  const [capturedImage, setCapturedImage] = useState<string>('');
  const [instructions, setInstructions] = useState('Solicitando acceso a la cámara...');
  const [eyesClosed, setEyesClosed] = useState(false);
  const [faceDetected, setFaceDetected] = useState(false);
  const [faceBox, setFaceBox] = useState<FaceBox | null>(null);
  const [eyesDarkPercentage, setEyesDarkPercentage] = useState(0);
  const [diagnosticMessage, setDiagnosticMessage] = useState('');
  const prevEyesClosedRef = useRef(false);
  const faceDetectorRef = useRef<FaceDetector | null>(null);
  const stableBlinkCountRef = useRef(0);
  const prevOscuridadRef = useRef(0);
  const frameCountRef = useRef(0);

  // Solicitar acceso a la cámara
  useEffect(() => {
    if (!isOpen) return;

    const startCamera = async () => {
      try {
        setError('');
        setBlinkCount(0);
        setIsCaptured(false);
        setCapturedImage('');
        
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 1280 },
            height: { ideal: 960 },
          },
        });

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          setCameraPermission('granted');
          setInstructions('Cámara lista. Acércate a la cámara y parpadea 3 veces.');
        }
      } catch (err) {
        setCameraPermission('denied');
        setError('No se pudo acceder a la cámara. Por favor, verifica los permisos.');
        setInstructions('Error: No se pudo acceder a la cámara');
      }
    };

    startCamera();

    return () => {
      if (videoRef.current?.srcObject) {
        const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
        tracks.forEach(track => track.stop());
      }
    };
  }, [isOpen]);

  // Detección de rostros con MediaPipe Face Detection
  useEffect(() => {
    if (!isOpen || cameraPermission !== 'granted' || isCaptured) return;

    let animationFrameId: number;

    const initializeMediaPipe = async () => {
      try {
        console.log('[MediaPipe] Iniciando...');
        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
        );
        
        console.log('[MediaPipe] FilesetResolver cargado');
        
        faceDetectorRef.current = await FaceDetector.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite'
          },
          runningMode: 'VIDEO'
        });
        
        console.log('[MediaPipe] Face Detector initialized exitosamente');
      } catch (error) {
        console.error('[MediaPipe] Error inicializando:', error);
        setError('Error inicializando detección facial. Por favor recarga la página.');
      }
    };

    const detectFaceAndBlinks = async () => {
      if (!videoRef.current || !faceDetectorRef.current) {
        console.log('[Detect] Video o faceDetector no disponible');
        return;
      }

      const video = videoRef.current;
      
      // Validar que el video esté listo con dimensiones válidas
      if (video.videoWidth === 0 || video.videoHeight === 0) {
        console.log('[Detect] Video aún no está listo - esperando...');
        animationFrameId = requestAnimationFrame(detectFaceAndBlinks);
        return;
      }

      try {
        const detections = faceDetectorRef.current.detectForVideo(video, performance.now());
        console.log('[Detect] Detecciones obtenidas:', detections.detections?.length || 0);

        if (detections.detections && detections.detections.length > 0) {
          const detection = detections.detections[0];
          console.log('[Face] Detección encontrada');
          
          // Obtener bbox en coordenadas de video
          const video = videoRef.current;
          const bboxNorm = detection.boundingBox;
          
          if (bboxNorm) {
            let x = bboxNorm.originX;
            let y = bboxNorm.originY;
            let width = bboxNorm.width;
            let height = bboxNorm.height;
            
            // Verificar si las coordenadas ya están en píxeles o están normalizadas
            // Si están entre 0-1, multiplicar por dimensiones del video
            if (x >= 0 && x <= 1 && width >= 0 && width <= 1) {
              x = bboxNorm.originX * video.videoWidth;
              y = bboxNorm.originY * video.videoHeight;
              width = bboxNorm.width * video.videoWidth;
              height = bboxNorm.height * video.videoHeight;
            }
            
            // Validar que las coordenadas tengan sentido
            if (x < 0 || y < 0 || width <= 0 || height <= 0 || x >= video.videoWidth || y >= video.videoHeight) {
              console.log('[Face] Coordenadas inválidas - saltando');
              animationFrameId = requestAnimationFrame(detectFaceAndBlinks);
              return;
            }
            
            console.log(`[Face] BBox: x=${x.toFixed(0)}, y=${y.toFixed(0)}, w=${width.toFixed(0)}, h=${height.toFixed(0)}`);
            
            setFaceDetected(true);
            setFaceBox({
              x,
              y,
              width,
              height,
              confidence: detection.categories?.[0]?.score || 0.85
            });

            // Mostrar instrucciones apropiadas cuando se detecta rostro
            if (blinkCount === 0) {
              setInstructions('✓ Rostro detectado | Parpadea lentamente 3 veces para continuar');
            }

              // Dibujar recuadro en overlay canvas
            if (overlayCanvasRef.current) {
              overlayCanvasRef.current.width = video.videoWidth;
              overlayCanvasRef.current.height = video.videoHeight;
              const ctx = overlayCanvasRef.current.getContext('2d');
              if (ctx) {
                ctx.clearRect(0, 0, overlayCanvasRef.current.width, overlayCanvasRef.current.height);
                ctx.strokeStyle = '#22c55e';
                ctx.lineWidth = 3;
                
                // Solo dibujar si las coordenadas son válidas
                if (x >= 0 && y >= 0 && width > 0 && height > 0) {
                  ctx.rect(x, y, width, height);
                  ctx.stroke();
                }
              }
            }

            // Detectar parpadeos usando cambio de oscuridad entre frames
            if (canvasRef.current) {
              const canvas = canvasRef.current;
              const ctx = canvas.getContext('2d');
              if (!ctx) return;

              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
              ctx.drawImage(video, 0, 0);

              frameCountRef.current++;

              // Usar toda la región del rostro detectado para mejor detección
              const regionX = Math.max(0, x - width * 0.2);
              const regionY = Math.max(0, y);
              const regionWidth = Math.min(video.videoWidth - regionX, width * 1.4);
              const regionHeight = Math.min(video.videoHeight - regionY, height * 0.6);

              // Validar que la región sea válida
              if (regionWidth <= 0 || regionHeight <= 0) {
                console.log(`[Blink] Región inválida - saltando frame`);
                animationFrameId = requestAnimationFrame(detectFaceAndBlinks);
                return;
              }

              console.log(`[Blink] Frame: ${frameCountRef.current}, Region: ${regionWidth.toFixed(0)}x${regionHeight.toFixed(0)}`);

              try {
                const regionImageData = ctx.getImageData(regionX, regionY, regionWidth, regionHeight);
                const data = regionImageData.data;

                let sumaOscuridad = 0;
                let pixelsAnalizados = 0;

                // Analizar cada píxel
                for (let i = 0; i < data.length; i += 4) {
                  const r = data[i];
                  const g = data[i + 1];
                  const b = data[i + 2];
                  
                  // Calcular luminancia (0-255)
                  const luminancia = r * 0.299 + g * 0.587 + b * 0.114;
                  
                  // Invertir: 0 = blanco, 255 = negro
                  const oscuridad = 255 - luminancia;
                  sumaOscuridad += oscuridad;
                  pixelsAnalizados++;
                }

                // Oscuridad promedio (0-255)
                const oscuridadPromedio = pixelsAnalizados > 0 ? sumaOscuridad / pixelsAnalizados : 0;
                const oscuridadPorcentaje = (oscuridadPromedio / 255) * 100;

                setEyesDarkPercentage(Math.round(oscuridadPorcentaje));

                console.log(`[Blink] Oscuridad: ${oscuridadPorcentaje.toFixed(2)}% | Prev: ${prevOscuridadRef.current.toFixed(2)}`);

                // DETECTAR PARPADEO: cambio súbito en oscuridad
                // Cuando parpadeas, la región se oscurece rápidamente (ojos se cierran)
                // Luego se vuelve a aclarar (ojos abren)
                const cambioOscuridad = Math.abs(oscuridadPorcentaje - prevOscuridadRef.current);

                if (frameCountRef.current % 5 === 0) {
                  console.log(`[Blink] Cambio de oscuridad: ${cambioOscuridad.toFixed(2)}%`);
                }

                // Si hay un cambio grande de oscuridad a claro = parpadeo
                if (prevOscuridadRef.current > 50 && oscuridadPorcentaje < 40 && cambioOscuridad > 15) {
                  console.log('[BLINK DETECTADO!] Transición de claro a oscuro');
                  setDiagnosticMessage('👁️ Ojos cerrados - abriendo...');
                } else if (prevOscuridadRef.current < 40 && oscuridadPorcentaje > 50 && cambioOscuridad > 15) {
                  console.log('[PARPADEO CONFIRMADO!] Transición de oscuro a claro');
                  
                  stableBlinkCountRef.current += 1;
                  const newCount = stableBlinkCountRef.current;
                  
                  setBlinkCount(newCount);
                  console.log(`[✓ Blink Detected] Count: ${newCount}/3`);
                  
                  if (newCount >= 3) {
                    setInstructions('✅ ¡3 parpadeos detectados! Capturando imagen...');
                    setTimeout(() => captureImage(), 500);
                  } else {
                    setInstructions(`✓ Parpadeo #${newCount} detectado | Faltan ${3 - newCount} parpadeo(s) más`);
                  }
                } else if (
                  // Detectar parpadeo rápido: cambio muy grande y rápido
                  prevOscuridadRef.current < 35 && 
                  oscuridadPorcentaje > 55 && 
                  cambioOscuridad > 20
                ) {
                  console.log('[PARPADEO RÁPIDO DETECTADO!] Cambio > 20%');
                  
                  stableBlinkCountRef.current += 1;
                  const newCount = stableBlinkCountRef.current;
                  
                  setBlinkCount(newCount);
                  console.log(`[✓ Fast Blink] Count: ${newCount}/3`);
                  
                  if (newCount >= 3) {
                    setInstructions('✅ ¡3 parpadeos detectados! Capturando imagen...');
                    setTimeout(() => captureImage(), 500);
                  } else {
                    setInstructions(`✓ Parpadeo #${newCount} detectado | Faltan ${3 - newCount} parpadeo(s) más`);
                  }
                }

                // Establecer diagnóstico
                if (oscuridadPorcentaje < 30) {
                  setDiagnosticMessage('👀 Ojos abiertos - Parpadea lentamente');
                } else if (oscuridadPorcentaje < 50) {
                  setDiagnosticMessage('👁️ Cerrando ojos...');
                } else {
                  setDiagnosticMessage('👁️ Ojos cerrados - Abriendo...');
                }

                prevOscuridadRef.current = oscuridadPorcentaje;
                prevEyesClosedRef.current = oscuridadPorcentaje > 50;
                setEyesClosed(oscuridadPorcentaje > 50);

              } catch (e) {
                console.log('[Blink] Error al analizar imagen:', e);
              }
            }
          }
        } else {
          // No face detected
          console.log('[Face] Sin detecciones');
          setFaceDetected(false);
          setFaceBox(null);
          setEyesClosed(false);
          setEyesDarkPercentage(0);
          setDiagnosticMessage('');
          prevEyesClosedRef.current = false;

          if (overlayCanvasRef.current) {
            const ctx = overlayCanvasRef.current.getContext('2d');
            if (ctx) {
              ctx.clearRect(0, 0, overlayCanvasRef.current.width, overlayCanvasRef.current.height);
            }
          }
          
          // Solo mostrar mensaje de error cuando no hay rostro
          if (blinkCount === 0) {
            setInstructions('⚠️ No se detecta rostro. Acércate más a la cámara y mira directamente hacia ella.');
          }
        }
      } catch (error) {
        console.error('[Detect] Error in face detection:', error);
      }

      animationFrameId = requestAnimationFrame(detectFaceAndBlinks);
    };

    initializeMediaPipe().then(() => {
      if (faceDetectorRef.current) {
        animationFrameId = requestAnimationFrame(detectFaceAndBlinks);
      }
    });

    return () => {
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
    };
  }, [isOpen, cameraPermission, isCaptured]);

  const captureImage = () => {
    if (videoRef.current && canvasRef.current && !faceDetected) {
      setError('No hay rostro detectado. No se puede capturar.');
      return;
    }

    if (videoRef.current && canvasRef.current) {
      const context = canvasRef.current.getContext('2d');
      if (context) {
        canvasRef.current.width = videoRef.current.videoWidth;
        canvasRef.current.height = videoRef.current.videoHeight;
        context.drawImage(videoRef.current, 0, 0);
        
        const imageBase64 = canvasRef.current.toDataURL('image/jpeg').split(',')[1];
        setCapturedImage(canvasRef.current.toDataURL('image/jpeg'));
        setIsCaptured(true);
        setInstructions('✅ Imagen capturada correctamente');
        
        onCapture(imageBase64);
      }
    }
  };

  const handleRetake = () => {
    setBlinkCount(0);
    setIsCaptured(false);
    setCapturedImage('');
    setEyesClosed(false);
    setEyesDarkPercentage(0);
    setDiagnosticMessage('');
    prevEyesClosedRef.current = false;
    prevOscuridadRef.current = 0;
    frameCountRef.current = 0;
    stableBlinkCountRef.current = 0;
    setFaceDetected(false);
    setFaceBox(null);
    setInstructions('Cámara lista. Acércate a la cámara y parpadea lentamente 3 veces.');
  };

  const handleClose = () => {
    if (videoRef.current?.srcObject) {
      const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
      tracks.forEach(track => track.stop());
    }
    onClose();
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="bg-background rounded-3xl w-full max-w-3xl p-8 border border-border max-h-[90vh] overflow-y-auto">
        {/* Encabezado */}
        <div className="mb-8 text-center">
          <h2 className="text-3xl font-bold mb-3">{title}</h2>
          <p className="text-muted-foreground text-base">{description}</p>
        </div>

        {/* Video con detección */}
        <div className="relative mb-8 rounded-2xl overflow-hidden bg-black aspect-video flex items-center justify-center border-2 border-coral/30">
          {!isCaptured ? (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              {/* Overlay con detección de rostro */}
              <canvas
                ref={overlayCanvasRef}
                className="absolute inset-0 w-full h-full"
              />
            </>
          ) : (
            <img src={capturedImage} alt="Captura facial" className="w-full h-full object-cover" />
          )}
          
          {cameraPermission === 'pending' && (
            <div className="absolute inset-0 bg-black/75 flex items-center justify-center">
              <div className="text-center">
                <Loader className="w-16 h-16 text-coral animate-spin mx-auto mb-4" />
                <p className="text-white text-base">Solicitando acceso a cámara...</p>
              </div>
            </div>
          )}

          {/* Canvas oculto para captura */}
          <canvas ref={canvasRef} className="hidden" />

          {/* Indicador de parpadeos */}
          {!isCaptured && cameraPermission === 'granted' && (
            <div className="absolute top-6 right-6 bg-black/80 text-white px-6 py-3 rounded-xl text-lg font-bold border border-coral/50 backdrop-blur">
              Parpadeos: <span className="text-coral">{blinkCount}/3</span>
            </div>
          )}

          {/* Indicador de humedad ocular / oscuridad de ojos */}
          {!isCaptured && cameraPermission === 'granted' && faceDetected && (
            <div className="absolute bottom-6 right-6 bg-black/80 text-white px-4 py-2 rounded-lg text-sm border border-blue-500/50 backdrop-blur">
              <div className="flex items-center gap-2">
                <div className="w-32 h-4 bg-gray-700 rounded-full overflow-hidden">
                  <div 
                    className={`h-full transition-all ${eyesDarkPercentage < 30 ? 'bg-green-500' : eyesDarkPercentage < 50 ? 'bg-yellow-500' : 'bg-red-500'}`}
                    style={{ width: `${Math.min(eyesDarkPercentage, 100)}%` }}
                  ></div>
                </div>
                <span className="text-xs">{eyesDarkPercentage}%</span>
              </div>
            </div>
          )}

          {/* Mensaje de diagnóstico - consejos para el usuario */}
          {!isCaptured && cameraPermission === 'granted' && faceDetected && diagnosticMessage && (
            <div className="absolute bottom-6 left-6 bg-black/80 text-white px-4 py-3 rounded-lg text-sm border border-yellow-500/50 backdrop-blur max-w-xs">
              {diagnosticMessage}
            </div>
          )}

          {/* Indicador de rostro detectado */}
          {!isCaptured && cameraPermission === 'granted' && (
            <div className="absolute top-6 left-6 bg-black/80 text-white px-6 py-3 rounded-xl text-sm border backdrop-blur"
              style={{borderColor: faceDetected ? '#22c55e' : '#f97316'}}>
              {faceDetected ? (
                <span className="flex items-center gap-2 text-green-500">
                  <span className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></span>
                  Rostro detectado ✓
                </span>
              ) : (
                <span className="flex items-center gap-2 text-orange-500">
                  <span className="w-3 h-3 bg-orange-500 rounded-full animate-pulse"></span>
                  Sin rostro
                </span>
              )}
            </div>
          )}

          {/* Indicador de éxito */}
          {isCaptured && (
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
              <CheckCircle className="w-24 h-24 text-green-500 animate-bounce" />
            </div>
          )}
        </div>

        {/* Mensaje de estado */}
        <div className="mb-8 p-4 bg-secondary/50 rounded-xl text-center border border-border">
          <p className="text-base text-foreground font-medium">{instructions}</p>
          
          {/* Instrucciones detalladas si no detecta parpadeos */}
          {faceDetected && blinkCount === 0 && !isCaptured && (
            <div className="mt-4 pt-4 border-t border-border text-sm text-muted-foreground">
              <p className="mb-2"><strong>💡 Consejos para detectar parpadeos:</strong></p>
              <ul className="text-left space-y-1 text-xs">
                <li>✓ Asegúrate de que haya buena iluminación en tu cara</li>
                <li>✓ Mira fijo a la cámara y parpadea lentamente</li>
                <li>✓ El parpadeo debe ser natural, no muy rápido ni muy lento</li>
                <li>✓ Mantén el rostro dentro del recuadro verde</li>
              </ul>
            </div>
          )}

          {/* Progreso de parpadeos detectados */}
          {faceDetected && blinkCount > 0 && !isCaptured && (
            <div className="mt-4 pt-4 border-t border-border">
              <div className="flex gap-2 justify-center">
                {[1, 2, 3].map(i => (
                  <div 
                    key={i} 
                    className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm ${
                      i <= blinkCount 
                        ? 'bg-green-500/20 border-2 border-green-500 text-green-500' 
                        : 'bg-gray-700/20 border-2 border-gray-600 text-gray-400'
                    }`}
                  >
                    {i <= blinkCount ? '✓' : i}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Error */}
        {error && (
          <div className="mb-8 p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-3">
            <AlertCircle className="w-6 h-6 text-red-500 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-red-500">{error}</p>
          </div>
        )}

        {/* Botones */}
        <div className="flex gap-4">
          {!isCaptured ? (
            <>
              <button
                onClick={handleClose}
                className="flex-1 px-6 py-3 border border-border rounded-xl text-foreground hover:bg-secondary transition-colors font-medium"
              >
                Cancelar
              </button>
              {cameraPermission === 'denied' && (
                <button
                  onClick={handleClose}
                  className="flex-1 px-6 py-3 bg-coral text-white rounded-xl font-semibold hover:bg-coral/80 transition-colors"
                >
                  Cerrar
                </button>
              )}
            </>
          ) : (
            <>
              <button
                onClick={handleRetake}
                className="flex-1 px-6 py-3 border border-border rounded-xl text-foreground hover:bg-secondary transition-colors font-medium"
              >
                Reintentar
              </button>
              <button
                onClick={handleClose}
                disabled={isLoading}
                className="flex-1 px-6 py-3 bg-coral text-white rounded-xl font-semibold hover:bg-coral/80 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3"
              >
                {isLoading ? (
                  <>
                    <Loader className="w-5 h-5 animate-spin" />
                    Procesando...
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-5 h-5" />
                    Continuar
                  </>
                )}
              </button>
            </>
          )}
        </div>

        {/* Nota de privacidad */}
        <p className="mt-6 text-xs text-muted-foreground text-center">
          {mode === 'capture'
            ? 'Tu imagen facial se guardará de forma segura para futuras verificaciones.'
            : 'Tu imagen será verificada y no se almacenará.'}
        </p>
      </div>
    </div>
  );
};

export default FacialCaptureModal;
