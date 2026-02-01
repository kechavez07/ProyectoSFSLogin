from fastapi import APIRouter, HTTPException, status
from app.schemas.user_schema import UserRegisterSchema, UserLoginSchema, UserResponseSchema
from app.schemas.token_schema import TokenResponseSchema
from app.services.auth_service import AuthService

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register", response_model=UserResponseSchema, status_code=status.HTTP_201_CREATED)
async def register(user_data: UserRegisterSchema):
    """
    Registra un nuevo usuario en el sistema
    
    - **email**: Email del usuario (debe ser único)
    - **username**: Nombre de usuario (3-50 caracteres)
    - **password**: Contraseña (mín. 8 caracteres)
    - **full_name**: Nombre completo (opcional)
    """
    user = await AuthService.register_user(user_data)
    return user


@router.post("/login", response_model=TokenResponseSchema)
async def login(login_data: UserLoginSchema):
    """
    Autentica un usuario y devuelve un token JWT
    
    - **email**: Email del usuario
    - **password**: Contraseña
    
    Respuesta incluye:
    - **access_token**: Token JWT para autenticación
    - **token_type**: Tipo de token (bearer)
    - **expires_in**: Tiempo de expiración en segundos
    """
    result = await AuthService.login_user(login_data)
    
    return {
        "access_token": result["access_token"],
        "token_type": result["token_type"],
        "expires_in": 1800  # 30 minutos
    }


@router.get("/health")
async def health_check():
    """
    Verifica que el servicio de autenticación esté funcionando
    """
    return {"status": "healthy", "service": "authentication"}
