from fastapi import HTTPException, status
from app.database import db
from app.core.security import hash_password, verify_password, create_access_token
from app.schemas.user_schema import UserRegisterSchema, UserLoginSchema
from app.utils.validators import validate_email, validate_password_strength, validate_username
from datetime import timedelta, datetime, timezone
import uuid


class AuthService:
    """
    Servicio de autenticación que maneja toda la lógica de negocio relacionada
    con el registro y login de usuarios
    """
    
    @staticmethod
    async def register_user(user_data: UserRegisterSchema) -> dict:
        """
        Registra un nuevo usuario en la base de datos
        
        Args:
            user_data: Datos del usuario a registrar
            
        Returns:
            Datos del usuario creado
            
        Raises:
            HTTPException: Si el usuario ya existe o los datos no son válidos
        """
        # Validaciones
        if not validate_email(user_data.email):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email inválido"
            )
        
        if not validate_username(user_data.username):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Nombre de usuario inválido (3-50 caracteres, solo letras, números y guiones bajos)"
            )
        
        is_valid, message = validate_password_strength(user_data.password)
        if not is_valid:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=message
            )
        
        # Verificar si el usuario ya existe
        existing_user = db.collection("users").where("email", "==", user_data.email).stream()
        if list(existing_user):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="El email ya está registrado"
            )
        
        # Crear nuevo usuario
        user_id = str(uuid.uuid4())
        now = datetime.now(timezone.utc)
        
        user_dict = {
            "user_id": user_id,
            "email": user_data.email,
            "username": user_data.username,
            "full_name": user_data.full_name or "",
            "hashed_password": hash_password(user_data.password),
            "is_active": True,
            "two_factor_enabled": False,
            "facial_recognition_enabled": False,
            "created_at": now,
            "updated_at": now
        }
        
        # Guardar en Firestore
        db.collection("users").document(user_id).set(user_dict)
        
        # Retornar sin la contraseña hasheada
        user_dict.pop("hashed_password")
        return user_dict
    
    @staticmethod
    async def login_user(login_data: UserLoginSchema) -> dict:
        """
        Autentica un usuario y genera un token JWT
        
        Args:
            login_data: Credenciales del usuario
            
        Returns:
            Token de acceso y datos del usuario
            
        Raises:
            HTTPException: Si las credenciales son inválidas
        """
        # Buscar usuario por email
        user_query = db.collection("users").where("email", "==", login_data.email).stream()
        user_docs = list(user_query)
        
        if not user_docs:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Credenciales inválidas"
            )
        
        user_data = user_docs[0].to_dict()
        
        # Verificar contraseña
        if not verify_password(login_data.password, user_data.get("hashed_password", "")):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Credenciales inválidas"
            )
        
        # Verificar si el usuario está activo
        if not user_data.get("is_active", False):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Usuario inactivo"
            )
        
        # Crear token JWT
        access_token = create_access_token(
            data={"sub": user_data["user_id"], "email": user_data["email"]}
        )
        
        return {
            "access_token": access_token,
            "token_type": "bearer",
            "user": {
                "user_id": user_data["user_id"],
                "email": user_data["email"],
                "username": user_data["username"],
                "full_name": user_data.get("full_name", ""),
                "two_factor_enabled": user_data.get("two_factor_enabled", False),
                "facial_recognition_enabled": user_data.get("facial_recognition_enabled", False)
            }
        }
