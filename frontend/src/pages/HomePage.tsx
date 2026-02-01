import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, PartyPopper, Sparkles, Home, ArrowRight } from "lucide-react";

const HomePage = () => {
  const navigate = useNavigate();
  const [showContent, setShowContent] = useState(false);
  const [confetti, setConfetti] = useState<Array<{ id: number; left: number; delay: number; color: string }>>([]);

  useEffect(() => {
    // Mostrar contenido con delay
    setTimeout(() => setShowContent(true), 100);

    // Generar confetti
    const colors = ["#ef5a3c", "#fbbf24", "#34d399", "#60a5fa", "#a78bfa", "#f472b6"];
    const newConfetti = Array.from({ length: 50 }, (_, i) => ({
      id: i,
      left: Math.random() * 100,
      delay: Math.random() * 2,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));
    setConfetti(newConfetti);
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-secondary to-background relative overflow-hidden">
      {/* Confetti */}
      {confetti.map((piece) => (
        <div
          key={piece.id}
          className="absolute top-0 w-3 h-3 rounded-sm animate-confetti"
          style={{
            left: `${piece.left}%`,
            backgroundColor: piece.color,
            animationDelay: `${piece.delay}s`,
          }}
        />
      ))}

      {/* Círculos decorativos de fondo */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full bg-coral/5 blur-3xl animate-float" />
      <div className="absolute bottom-1/4 right-1/4 w-80 h-80 rounded-full bg-coral/10 blur-3xl animate-float-slow" />

      {/* Partículas brillantes */}
      {[...Array(15)].map((_, i) => (
        <Sparkles
          key={i}
          className="absolute text-coral/30 animate-twinkle"
          style={{
            top: `${Math.random() * 100}%`,
            left: `${Math.random() * 100}%`,
            width: `${Math.random() * 20 + 10}px`,
            animationDelay: `${Math.random() * 3}s`,
          }}
        />
      ))}

      {/* Contenido principal */}
      <div className="relative z-10 flex flex-col items-center justify-center min-h-screen px-4">
        {/* Icono de éxito */}
        <div
          className={`mb-8 transition-all duration-700 ${
            showContent ? "opacity-100 scale-100" : "opacity-0 scale-0"
          }`}
        >
          <div className="relative">
            <div className="w-32 h-32 rounded-full bg-gradient-to-br from-coral to-coral-dark flex items-center justify-center animate-pulse-glow">
              <CheckCircle2 className="w-16 h-16 text-white animate-success-bounce" />
            </div>
            {/* Anillo giratorio */}
            <div className="absolute inset-0 -m-4 border-4 border-dashed border-coral/30 rounded-full animate-rotate-slow" />
          </div>
        </div>

        {/* Iconos de fiesta */}
        <div
          className={`flex gap-4 mb-6 transition-all duration-700 delay-200 ${
            showContent ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"
          }`}
        >
          <PartyPopper className="w-8 h-8 text-coral animate-bounce-subtle" />
          <Sparkles className="w-8 h-8 text-coral animate-bounce-subtle animation-delay-200" />
          <PartyPopper className="w-8 h-8 text-coral animate-bounce-subtle animation-delay-400" style={{ transform: "scaleX(-1)" }} />
        </div>

        {/* Título */}
        <h1
          className={`font-display text-5xl md:text-7xl font-bold text-center mb-4 transition-all duration-700 delay-300 ${
            showContent ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"
          }`}
        >
          <span className="bg-gradient-to-r from-coral via-coral-light to-coral bg-clip-text text-transparent animate-gradient-shift bg-[length:200%_auto]">
            ¡ÉXITO!
          </span>
        </h1>

        {/* Subtítulo */}
        <h2
          className={`font-display text-2xl md:text-4xl text-foreground text-center mb-6 transition-all duration-700 delay-400 ${
            showContent ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"
          }`}
        >
          Entraste a mi aplicación
        </h2>

        {/* Mensaje */}
        <p
          className={`text-muted-foreground text-lg md:text-xl text-center max-w-md mb-10 transition-all duration-700 delay-500 ${
            showContent ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"
          }`}
        >
          ¡Bienvenido! Estás listo para explorar un mundo de posibilidades creativas.
        </p>

        {/* Card de bienvenida */}
        <div
          className={`bg-card/80 backdrop-blur-sm border border-border rounded-2xl p-8 max-w-lg w-full shadow-xl transition-all duration-700 delay-600 ${
            showContent ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"
          }`}
        >
          <div className="flex items-center gap-4 mb-6">
            <div className="w-14 h-14 rounded-full bg-gradient-to-br from-coral to-coral-dark flex items-center justify-center">
              <Home className="w-7 h-7 text-white" />
            </div>
            <div>
              <h3 className="font-display text-xl font-semibold text-foreground">Tu Dashboard</h3>
              <p className="text-muted-foreground text-sm">Explora todas las funcionalidades</p>
            </div>
          </div>

          <div className="space-y-4">
            {["Proyectos creativos", "Colaboraciones", "Configuración"].map((item, i) => (
              <button
                key={item}
                className={`w-full p-4 rounded-xl bg-secondary hover:bg-muted flex items-center justify-between group transition-all duration-300 hover:scale-[1.02] hover:shadow-md opacity-0 animate-fade-in animation-fill-both`}
                style={{ animationDelay: `${700 + i * 100}ms` }}
              >
                <span className="font-medium text-foreground">{item}</span>
                <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-coral group-hover:translate-x-1 transition-all duration-300" />
              </button>
            ))}
          </div>
        </div>

        {/* Botón de cerrar sesión */}
        <button
          onClick={() => navigate("/")}
          className={`mt-8 px-8 py-3 rounded-full bg-transparent border-2 border-coral text-coral font-semibold hover:bg-coral hover:text-white transition-all duration-300 hover:scale-105 hover:shadow-lg hover:shadow-coral/30 opacity-0 animate-fade-in animation-delay-800 animation-fill-both`}
        >
          Cerrar sesión
        </button>
      </div>
    </div>
  );
};

export default HomePage;
