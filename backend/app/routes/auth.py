from fastapi import APIRouter, HTTPException, status
from app.schemas.user_schema import UserRegisterSchema, UserLoginSchema, UserResponseSchema, RegistrationFlowResponseSchema, LoginFlowResponseSchema
from app.schemas.token_schema import TokenResponseSchema
from app.services.auth_service import AuthService

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register", response_model=RegistrationFlowResponseSchema, status_code=status.HTTP_201_CREATED)
async def register(user_data: UserRegisterSchema):
    """
    Registra un nuevo usuario en el sistema
    
    - **email**: Email del usuario (debe ser único)
    - **username**: Nombre de usuario (3-50 caracteres)
    - **password**: Contraseña (mín. 8 caracteres)
    - **full_name**: Nombre completo (opcional)
    
    Respuesta incluye indicación para capturar facial en el siguiente paso
    """
    user = await AuthService.register_user(user_data)
    return {
        **user,
        "message": "Usuario registrado correctamente. Por favor, capture una foto facial para completar el proceso.",
        "next_step": "facial_capture"
    }


@router.post("/login", response_model=LoginFlowResponseSchema)
async def login(login_data: UserLoginSchema):
    """
    Autentica un usuario y devuelve un token JWT
    
    - **email**: Email del usuario
    - **password**: Contraseña
    
    Respuesta incluye:
    - **access_token**: Token JWT para autenticación
    - **token_type**: Tipo de token (bearer)
    - **expires_in**: Tiempo de expiración en segundos
    - **next_step**: facial_verification (indica que debe verificar rostro)
    """
    result = await AuthService.login_user(login_data)
    user_data = result.get("user_data", {})
    
    return {
        "access_token": result["access_token"],
        "token_type": result["token_type"],
        "expires_in": 1800,  # 30 minutos
        "user_id": user_data.get("user_id", ""),
        "message": "Credenciales válidas. Por favor, verifique su identidad facial.",
        "next_step": "facial_verification",
        "facial_recognition_enabled": user_data.get("facial_recognition_enabled", False)
    }


@router.get("/health")
async def health_check():
    """
    Verifica que el servicio de autenticación esté funcionando
    """
    return {"status": "healthy", "service": "authentication"}
