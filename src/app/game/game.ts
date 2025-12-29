import { Component, signal, computed, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

interface MathQuestion {
  type: 'math';
  num1: number;
  num2: number;
  operator: '+' | '-';
  correctAnswer: number;
  options: number[];
}

interface CommunicationQuestion {
  type: 'communication';
  question: string;
  questionType: 'form-sentence' | 'spelling' | 'complete' | 'order';
  correctAnswer: string;
  options: string[];
  words?: string[]; // Para ordenar palabras
}

type Question = MathQuestion | CommunicationQuestion;

interface Premio {
  id: string;
  nombre: string;
  puntos: number;
  icono: string;
  descripcion: string;
}

@Component({
  selector: 'app-game',
  imports: [CommonModule, FormsModule],
  templateUrl: './game.html',
  styleUrl: './game.css',
})
export class Game implements OnDestroy {
  // Estado del juego
  playerName = signal('');
  showNameInput = signal(true);
  showModeSelection = signal(false);
  showSectionSelection = signal(false);
  gameMode = signal<'recompensas' | 'practicas' | ''>('');
  selectedSection = signal<string>('');
  score = signal(0);
  level = signal(1);
  lives = signal(3);
  currentQuestion = signal<Question | null>(null);
  selectedAnswer = signal<number | string | null>(null);
  isCorrect = signal<boolean | null>(null);
  gameStarted = signal(false);
  gameOver = signal(false);
  showCelebration = signal(false);
  celebrationMessage = signal('');
  
  // Sistema de Recompensas
  showRewardsModal = signal(false);
  showPremiosModal = signal(false);
  rewardAttempts = signal(3);
  rewardScore = signal(0);
  rewardCooldownEnd = signal<Date | null>(null);
  rewardTimer = signal<string>('');
  rewardTimerInterval: any = null;
  premiosReclamados = signal<string[]>([]); // IDs de premios reclamados
  
  // Input temporal para el nombre
  nameInput = '';

  // Secciones disponibles
  sections = [
    { id: 'matematicas', name: 'Matemáticas', icon: '🔢', color: '#667eea', available: true },
    { id: 'comunicacion', name: 'Comunicación', icon: '📚', color: '#4ECDC4', available: true },
    { id: 'ingles', name: 'Inglés', icon: '🌍', color: '#FF6B6B', available: false },
    { id: 'basico', name: 'Lo Básico', icon: '⭐', color: '#F7DC6F', available: false },
    { id: 'arte', name: 'Arte', icon: '🎨', color: '#BB8FCE', available: false }
  ];

  // Premios disponibles
  premios: Premio[] = [
    // Premios de 100 puntos
    { id: 'chocolate', nombre: 'Chocolate en Barra', puntos: 100, icono: '🍫', descripcion: 'Delicioso chocolate' },
    { id: 'galletas', nombre: 'Galletas', puntos: 100, icono: '🍪', descripcion: 'Galletas dulces' },
    { id: 'caramelo', nombre: 'Caramelos', puntos: 100, icono: '🍬', descripcion: 'Caramelos de colores' },
    { id: 'chupeta', nombre: 'Chupeta', puntos: 100, icono: '🍭', descripcion: 'Chupeta de sabores' },
    // Premios de 200 puntos
    { id: 'helado', nombre: 'Helado', puntos: 200, icono: '🍦', descripcion: 'Helado cremoso' },
    { id: 'pastel', nombre: 'Pastel', puntos: 200, icono: '🎂', descripcion: 'Pastel de cumpleaños' },
    { id: 'jugo', nombre: 'Jugo Natural', puntos: 200, icono: '🧃', descripcion: 'Jugo refrescante' },
    { id: 'paleta', nombre: 'Paleta de Hielo', puntos: 200, icono: '🍡', descripcion: 'Paleta fría' },
    // Premios de 500 puntos
    { id: 'carro1', nombre: 'Carro de Juguete Rojo', puntos: 500, icono: '🚗', descripcion: 'Carro deportivo rojo' },
    { id: 'carro2', nombre: 'Carro de Juguete Azul', puntos: 500, icono: '🚙', descripcion: 'Carro todo terreno azul' },
    { id: 'carro3', nombre: 'Carro de Juguete Verde', puntos: 500, icono: '🚕', descripcion: 'Carro de carrera verde' },
    { id: 'carro4', nombre: 'Carro de Juguete Amarillo', puntos: 500, icono: '🚐', descripcion: 'Carro familiar amarillo' }
  ];

  // Colores vibrantes para niños
  colors = [
    '#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', 
    '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E2'
  ];

  // Mensajes motivacionales
  messages = [
    '¡Excelente! 🌟',
    '¡Muy bien! 🎉',
    '¡Genial! ⭐',
    '¡Perfecto! 🎊',
    '¡Increíble! 🚀',
    '¡Fantástico! 💫'
  ];

  // Computed para el color actual
  currentColor = computed(() => {
    return this.colors[this.score() % this.colors.length];
  });

  // Computed para el nombre de la sección seleccionada
  selectedSectionName = computed(() => {
    const section = this.sections.find(s => s.id === this.selectedSection());
    return section ? section.name : '';
  });

  playGame() {
    if (this.nameInput.trim()) {
      this.playerName.set(this.nameInput.trim());
      this.showNameInput.set(false);
      this.showModeSelection.set(true);
      this.loadRewardsData();
    }
  }

  hasSeenRewardsModal(): boolean {
    const key = `hasSeenRewardsModal_${this.playerName()}`;
    return localStorage.getItem(key) === 'true';
  }

  markRewardsModalAsSeen() {
    const key = `hasSeenRewardsModal_${this.playerName()}`;
    localStorage.setItem(key, 'true');
  }

  selectMode(mode: 'recompensas' | 'practicas') {
    this.gameMode.set(mode);
    this.showModeSelection.set(false);
    
    if (mode === 'recompensas') {
      // Mostrar el modal solo si no lo ha visto antes
      if (!this.hasSeenRewardsModal()) {
        this.showRewardsModal.set(true);
      } else {
        // Si ya lo vio, ir directo a selección de secciones
        this.showSectionSelection.set(true);
      }
    } else {
      this.showSectionSelection.set(true);
    }
  }

  closeRewardsModal() {
    // Marcar que ya vio el modal
    this.markRewardsModalAsSeen();
    this.showRewardsModal.set(false);
    this.showSectionSelection.set(true);
  }

  canPlayRewards(): boolean {
    // Si no tiene intentos, no puede jugar
    if (this.rewardAttempts() <= 0) {
      return false;
    }
    
    // Si hay cooldown activo, verificar si ya pasó
    if (this.rewardCooldownEnd()) {
      const now = new Date();
      const cooldownEnd = new Date(this.rewardCooldownEnd()!);
      // Si el cooldown ya pasó, puede jugar
      if (now >= cooldownEnd) {
        // Reiniciar intentos si el cooldown pasó
        this.resetRewardsAt6AM();
        return true;
      }
      // Si el cooldown no ha pasado, no puede jugar
      return false;
    }
    
    // Si no hay cooldown, puede jugar
    return true;
  }

  loadRewardsData() {
    const saved = localStorage.getItem(`rewards_${this.playerName()}`);
    if (saved) {
      try {
        const data = JSON.parse(saved);
        console.log('Cargando datos guardados:', data);
        this.rewardAttempts.set(data.attempts || 3);
        this.rewardScore.set(data.score || 0);
        this.premiosReclamados.set(data.premiosReclamados || []);
        console.log('Datos cargados - Puntos:', this.rewardScore(), 'Intentos:', this.rewardAttempts(), 'Premios reclamados:', this.premiosReclamados());
        if (data.cooldownEnd) {
          const cooldownDate = new Date(data.cooldownEnd);
          const now = new Date();
          // Si el cooldown ya pasó, reiniciar
          if (now >= cooldownDate) {
            this.resetRewardsAt6AM();
          } else {
            this.rewardCooldownEnd.set(cooldownDate);
          }
        } else {
          // Si no hay cooldown guardado, no establecer uno (puede jugar)
          this.rewardCooldownEnd.set(null);
        }
      } catch (error) {
        console.error('Error al cargar datos:', error);
        // Si hay error, inicializar valores por defecto
        this.rewardAttempts.set(3);
        this.rewardScore.set(0);
        this.rewardCooldownEnd.set(null);
        this.premiosReclamados.set([]);
      }
    } else {
      // Usuario nuevo: puede jugar de inmediato
      console.log('Usuario nuevo, inicializando valores por defecto');
      this.rewardAttempts.set(3);
      this.rewardScore.set(0);
      this.rewardCooldownEnd.set(null); // Sin cooldown inicial
      this.premiosReclamados.set([]);
    }
    
    this.startRewardsTimer();
  }

  saveRewardsData() {
    const data = {
      attempts: this.rewardAttempts(),
      score: this.rewardScore(),
      cooldownEnd: this.rewardCooldownEnd()?.toISOString(),
      hasSeenModal: true, // También guardar que vio el modal
      premiosReclamados: this.premiosReclamados() // Guardar premios reclamados
    };
    const key = `rewards_${this.playerName()}`;
    localStorage.setItem(key, JSON.stringify(data));
    console.log('Datos guardados en localStorage:', key, data);
    // Verificar que se guardó correctamente
    const saved = localStorage.getItem(key);
    if (saved) {
      const parsed = JSON.parse(saved);
      console.log('Verificación - Datos guardados correctamente:', parsed);
    } else {
      console.error('ERROR: No se pudo guardar en localStorage');
    }
    // También guardar por separado para verificación rápida
    this.markRewardsModalAsSeen();
  }

  startRewardsTimer() {
    if (this.rewardTimerInterval) {
      clearInterval(this.rewardTimerInterval);
    }
    
    this.updateRewardsTimer();
    this.rewardTimerInterval = setInterval(() => {
      this.updateRewardsTimer();
    }, 1000);
  }

  updateRewardsTimer() {
    if (!this.rewardCooldownEnd()) {
      this.rewardTimer.set('');
      return;
    }
    
    const now = new Date();
    const cooldownEnd = new Date(this.rewardCooldownEnd()!);
    const diff = cooldownEnd.getTime() - now.getTime();
    
    if (diff <= 0) {
      // Reiniciar intentos a las 6:00 AM
      this.resetRewardsAt6AM();
      this.rewardTimer.set('');
      return;
    }
    
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);
    
    this.rewardTimer.set(`${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`);
  }

  resetRewardsAt6AM() {
    const now = new Date();
    const resetTime = new Date();
    resetTime.setHours(6, 0, 0, 0);
    resetTime.setMinutes(0);
    resetTime.setSeconds(0);
    resetTime.setMilliseconds(0);
    
    // Si ya pasaron las 6:00 AM hoy, resetear para mañana
    if (now.getHours() >= 6) {
      resetTime.setDate(resetTime.getDate() + 1);
    }
    
    this.rewardAttempts.set(3);
    this.rewardCooldownEnd.set(resetTime);
    this.saveRewardsData();
    this.startRewardsTimer();
  }

  selectSection(sectionId: string) {
    const section = this.sections.find(s => s.id === sectionId);
    if (section && section.available) {
      // Verificar si puede jugar en modo recompensas
      if (this.gameMode() === 'recompensas' && !this.canPlayRewards()) {
        return; // No permitir jugar si no puede
      }
      
      // Recargar datos de recompensas antes de iniciar el juego
      if (this.gameMode() === 'recompensas') {
        this.loadRewardsData();
      }
      
      this.selectedSection.set(sectionId);
      this.showSectionSelection.set(false);
      this.startGame();
    }
  }

  saveProgressAndExit() {
    // Guardar progreso antes de salir (solo en modo recompensas y si tiene intentos restantes)
    if (this.gameMode() === 'recompensas') {
      if (this.rewardAttempts() > 0) {
        // Asegurar que rewardScore tenga todos los puntos acumulados
        // Los puntos ya se están sumando en tiempo real durante el juego a rewardScore
        // Solo necesitamos guardar el estado actual
        console.log('Guardando progreso - Puntos totales:', this.rewardScore(), 'Intentos:', this.rewardAttempts());
        this.saveRewardsData();
        console.log('Progreso guardado correctamente');
      } else {
        console.log('No se puede guardar: intentos agotados');
      }
    }
    this.gameStarted.set(false);
    this.backToSections();
  }

  exitGame() {
    // Salir del juego
    if (this.gameMode() === 'recompensas') {
      // En modo recompensas: guardar progreso antes de salir
      this.saveProgressAndExit();
    } else {
      // Modo prácticas: salir sin guardar nada (es solo práctica)
      this.gameStarted.set(false);
      this.backToSections();
    }
  }

  // Guardar automáticamente al salir del juego
  ngOnDestroy() {
    if (this.rewardTimerInterval) {
      clearInterval(this.rewardTimerInterval);
    }
    // Guardar progreso al destruir el componente
    if (this.gameMode() === 'recompensas' && this.rewardAttempts() > 0) {
      this.saveRewardsData();
    }
  }

  startGame() {
    this.gameStarted.set(true);
    this.gameOver.set(false);
    this.level.set(1);
    this.lives.set(3);
    
    // Inicializar según el modo
    if (this.gameMode() === 'recompensas') {
      // En modo recompensas, el score de la partida actual empieza en 0
      // pero el rewardScore acumulado se mantiene
      this.score.set(0);
    } else {
      this.score.set(0);
    }
    
    this.generateQuestion();
  }

  generateQuestion() {
    const section = this.selectedSection();
    
    if (section === 'matematicas') {
      this.generateMathQuestion();
    } else if (section === 'comunicacion') {
      this.generateCommunicationQuestion();
    }
  }

  generateMathQuestion() {
    const level = this.level();
    let num1: number, num2: number, operator: '+' | '-';
    
    // Aumenta la dificultad según el nivel, pero máximo 50
    if (level <= 3) {
      // Nivel 1-3: Sumas con números hasta 30
      operator = '+';
      num1 = Math.floor(Math.random() * 30) + 1;
      num2 = Math.floor(Math.random() * 30) + 1;
      // Asegurar que la suma no pase de 50
      if (num1 + num2 > 50) {
        const maxNum1 = 50 - num2;
        if (maxNum1 > 0) {
          num1 = Math.floor(Math.random() * maxNum1) + 1;
        } else {
          num2 = Math.floor(Math.random() * 30) + 1;
          num1 = Math.floor(Math.random() * (50 - num2)) + 1;
        }
      }
    } else if (level <= 6) {
      // Nivel 4-6: Sumas y restas con números hasta 50
      operator = Math.random() > 0.5 ? '+' : '-';
      if (operator === '+') {
        num1 = Math.floor(Math.random() * 50) + 1;
        num2 = Math.floor(Math.random() * (50 - num1)) + 1;
      } else {
        num1 = Math.floor(Math.random() * 50) + 1;
        num2 = Math.floor(Math.random() * num1) + 1;
      }
    } else {
      // Nivel 7+: Sumas y restas más difíciles, máximo 50
      operator = Math.random() > 0.5 ? '+' : '-';
      if (operator === '+') {
        num1 = Math.floor(Math.random() * 50) + 1;
        num2 = Math.floor(Math.random() * (50 - num1)) + 1;
      } else {
        num1 = Math.floor(Math.random() * 50) + 1;
        num2 = Math.floor(Math.random() * num1) + 1;
      }
    }

    const correctAnswer = operator === '+' ? num1 + num2 : num1 - num2;
    const options = this.generateOptions(correctAnswer);

    this.currentQuestion.set({
      type: 'math',
      num1,
      num2,
      operator,
      correctAnswer,
      options
    });
    
    this.selectedAnswer.set(null);
    this.isCorrect.set(null);
    this.showCelebration.set(false);
  }

  generateCommunicationQuestion() {
    const level = this.level();
    const questionTypes: Array<'form-sentence' | 'spelling' | 'complete' | 'order'> = 
      level <= 3 ? ['spelling', 'complete'] : 
      level <= 6 ? ['form-sentence', 'spelling', 'complete'] : 
      ['form-sentence', 'spelling', 'complete', 'order'];
    
    const questionType = questionTypes[Math.floor(Math.random() * questionTypes.length)];
    
    let question: CommunicationQuestion;

    switch (questionType) {
      case 'spelling':
        question = this.generateSpellingQuestion(level);
        break;
      case 'complete':
        question = this.generateCompleteQuestion(level);
        break;
      case 'form-sentence':
        question = this.generateFormSentenceQuestion(level);
        break;
      case 'order':
        question = this.generateOrderQuestion(level);
        break;
    }

    this.currentQuestion.set(question);
    this.selectedAnswer.set(null);
    this.isCorrect.set(null);
    this.showCelebration.set(false);
  }

  generateSpellingQuestion(level: number): CommunicationQuestion {
    const words = [
      { correct: 'árbol', wrong: ['arvol', 'árvol', 'arból'] },
      { correct: 'casa', wrong: ['caza', 'cassa', 'kasa'] },
      { correct: 'perro', wrong: ['pero', 'pero', 'pero'] },
      { correct: 'escuela', wrong: ['escuela', 'escuela', 'escuela'] },
      { correct: 'libro', wrong: ['libro', 'libro', 'libro'] },
      { correct: 'amigo', wrong: ['amigo', 'amigo', 'amigo'] },
      { correct: 'feliz', wrong: ['felis', 'feliz', 'felis'] },
      { correct: 'jugar', wrong: ['jugar', 'jugar', 'jugar'] },
      { correct: 'estudiar', wrong: ['estudiar', 'estudiar', 'estudiar'] },
      { correct: 'hermoso', wrong: ['hermoso', 'hermoso', 'hermoso'] },
      { correct: 'familia', wrong: ['familia', 'familia', 'familia'] },
      { correct: 'comida', wrong: ['comida', 'comida', 'comida'] },
      { correct: 'agua', wrong: ['agua', 'agua', 'agua'] },
      { correct: 'sol', wrong: ['sol', 'sol', 'sol'] },
      { correct: 'luna', wrong: ['luna', 'luna', 'luna'] }
    ];

    // Usar solo las primeras 2 que tienen errores válidos
    const word = words[Math.floor(Math.random() * 2)];
    const uniqueWrong = [...new Set(word.wrong)].filter(w => w !== word.correct);
    const options = [word.correct, ...uniqueWrong.slice(0, 3)].sort(() => Math.random() - 0.5);

    return {
      type: 'communication',
      question: '¿Cuál palabra está escrita correctamente?',
      questionType: 'spelling',
      correctAnswer: word.correct,
      options: options
    };
  }

  generateCompleteQuestion(level: number): CommunicationQuestion {
    const sentences = [
      { sentence: 'El perro ___ en el parque.', options: ['juega', 'jugar', 'jugando', 'jugó'], correct: 'juega' },
      { sentence: 'Mi mamá ___ muy buena cocinera.', options: ['es', 'está', 'ser', 'estar'], correct: 'es' },
      { sentence: 'Los niños ___ en la escuela.', options: ['estudian', 'estudiar', 'estudiando', 'estudió'], correct: 'estudian' },
      { sentence: 'El gato ___ en el jardín.', options: ['duerme', 'dormir', 'durmiendo', 'durmió'], correct: 'duerme' },
      { sentence: 'Nosotros ___ al parque los domingos.', options: ['vamos', 'ir', 'yendo', 'fuimos'], correct: 'vamos' },
      { sentence: 'La maestra ___ muy amable.', options: ['es', 'está', 'ser', 'estar'], correct: 'es' },
      { sentence: 'Yo ___ mi tarea todos los días.', options: ['hago', 'hacer', 'haciendo', 'hice'], correct: 'hago' },
      { sentence: 'Ellos ___ fútbol en el recreo.', options: ['juegan', 'jugar', 'jugando', 'jugaron'], correct: 'juegan' }
    ];

    const item = sentences[Math.floor(Math.random() * sentences.length)];
    const wrongOptions = item.options.filter(opt => opt !== item.correct);
    const options = [item.correct, ...wrongOptions].sort(() => Math.random() - 0.5);

    return {
      type: 'communication',
      question: item.sentence,
      questionType: 'complete',
      correctAnswer: item.correct,
      options: options.slice(0, 4)
    };
  }

  generateFormSentenceQuestion(level: number): CommunicationQuestion {
    const sentences = [
      { words: ['El', 'perro', 'juega', 'en', 'el', 'parque'], correct: 'El perro juega en el parque' },
      { words: ['Mi', 'mamá', 'cocina', 'muy', 'bien'], correct: 'Mi mamá cocina muy bien' },
      { words: ['Los', 'niños', 'estudian', 'en', 'la', 'escuela'], correct: 'Los niños estudian en la escuela' },
      { words: ['El', 'gato', 'duerme', 'en', 'el', 'jardín'], correct: 'El gato duerme en el jardín' },
      { words: ['Yo', 'juego', 'con', 'mis', 'amigos'], correct: 'Yo juego con mis amigos' },
      { words: ['La', 'maestra', 'es', 'muy', 'amable'], correct: 'La maestra es muy amable' },
      { words: ['Nosotros', 'vamos', 'al', 'parque'], correct: 'Nosotros vamos al parque' },
      { words: ['El', 'sol', 'brilla', 'muy', 'fuerte'], correct: 'El sol brilla muy fuerte' }
    ];

    const item = sentences[Math.floor(Math.random() * sentences.length)];
    const shuffled = [...item.words].sort(() => Math.random() - 0.5);
    
    // Crear opciones incorrectas
    const wrongOptions = [
      shuffled.join(' '),
      [...item.words].reverse().join(' '),
      item.words.slice(1).concat(item.words[0]).join(' ')
    ];

    const options = [item.correct, ...wrongOptions].sort(() => Math.random() - 0.5);

    return {
      type: 'communication',
      question: '¿Cuál es la oración correcta?',
      questionType: 'form-sentence',
      correctAnswer: item.correct,
      options: options.slice(0, 4),
      words: shuffled
    };
  }

  generateOrderQuestion(level: number): CommunicationQuestion {
    const sentences = [
      { words: ['El', 'perro', 'juega', 'en', 'el', 'parque'], correct: 'El perro juega en el parque' },
      { words: ['Mi', 'mamá', 'cocina', 'muy', 'bien'], correct: 'Mi mamá cocina muy bien' },
      { words: ['Los', 'niños', 'estudian', 'en', 'la', 'escuela'], correct: 'Los niños estudian en la escuela' },
      { words: ['El', 'gato', 'duerme', 'en', 'el', 'jardín'], correct: 'El gato duerme en el jardín' }
    ];

    const item = sentences[Math.floor(Math.random() * sentences.length)];
    const shuffled = [...item.words].sort(() => Math.random() - 0.5);

    // Crear opciones basadas en diferentes ordenamientos
    const wrongOptions = [
      [...item.words].reverse().join(' '),
      item.words.slice(1).concat(item.words[0]).join(' '),
      [item.words[0], item.words[2], item.words[1], ...item.words.slice(3)].join(' ')
    ];

    const options = [item.correct, ...wrongOptions].sort(() => Math.random() - 0.5);

    return {
      type: 'communication',
      question: 'Ordena las palabras para formar una oración correcta:',
      questionType: 'order',
      correctAnswer: item.correct,
      options: options.slice(0, 4),
      words: shuffled
    };
  }

  generateOptions(correct: number): number[] {
    const options = [correct];
    while (options.length < 4) {
      const wrong = correct + Math.floor(Math.random() * 20) - 10;
      if (wrong !== correct && wrong >= 0 && !options.includes(wrong)) {
        options.push(wrong);
      }
    }
    // Mezclar opciones
    return options.sort(() => Math.random() - 0.5);
  }

  selectAnswer(answer: number | string) {
    if (this.selectedAnswer() !== null) return;
    
    this.selectedAnswer.set(answer);
    const question = this.currentQuestion();
    if (!question) return;

    let correct: boolean;
    if (question.type === 'math') {
      correct = answer === question.correctAnswer;
    } else {
      correct = answer === question.correctAnswer;
    }
    
    this.isCorrect.set(correct);

    if (correct) {
      // Sumar puntos normalmente en ambos modos
      this.score.set(this.score() + 10);
      
      if (this.gameMode() === 'recompensas') {
        // En modo recompensas, también sumar al score acumulado
        this.rewardScore.set(this.rewardScore() + 10);
        this.saveRewardsData();
      }
      
      // Generar mensaje de celebración antes de mostrarlo
      this.celebrationMessage.set(this.getRandomMessage());
      this.showCelebration.set(true);
      
      // Subir de nivel cada 5 respuestas correctas
      if (this.score() % 50 === 0) {
        this.level.set(this.level() + 1);
      }

      // Siguiente pregunta después de 1 segundo
      setTimeout(() => {
        this.generateQuestion();
      }, 1500);
    } else {
      this.lives.set(this.lives() - 1);
      
      if (this.lives() <= 0) {
        // Manejar fin del juego
        if (this.gameMode() === 'recompensas') {
          // Penalización en modo recompensas
          this.rewardScore.set(Math.max(0, this.rewardScore() - 10));
          this.rewardAttempts.set(this.rewardAttempts() - 1);
          
          // Si pierde los 3 intentos, NO guardar el progreso
          if (this.rewardAttempts() <= 0) {
            // Resetear puntos si pierde los 3 intentos
            this.rewardScore.set(0);
            // Iniciar cooldown hasta las 6:00 AM del día siguiente
            const nextDay = new Date();
            nextDay.setDate(nextDay.getDate() + 1);
            nextDay.setHours(6, 0, 0, 0);
            nextDay.setMinutes(0);
            nextDay.setSeconds(0);
            nextDay.setMilliseconds(0);
            this.rewardCooldownEnd.set(nextDay);
          }
          
          // Guardar progreso solo si aún tiene intentos
          if (this.rewardAttempts() > 0) {
            this.saveRewardsData();
          }
        }
        
        setTimeout(() => {
          this.gameOver.set(true);
          this.gameStarted.set(false);
        }, 1500);
      } else {
        // Siguiente pregunta después de mostrar el error
        setTimeout(() => {
          this.generateQuestion();
        }, 1500);
      }
    }
  }

  getRandomMessage(): string {
    const name = this.playerName();
    const baseMessage = this.messages[Math.floor(Math.random() * this.messages.length)];
    return name ? `${baseMessage} ${name}!` : baseMessage;
  }

  restartGame() {
    this.gameOver.set(false);
    this.startGame();
  }

  backToStart() {
    if (this.rewardTimerInterval) {
      clearInterval(this.rewardTimerInterval);
    }
    this.gameOver.set(false);
    this.gameStarted.set(false);
    this.showSectionSelection.set(false);
    this.showModeSelection.set(false);
    this.showNameInput.set(true);
    this.nameInput = '';
    this.playerName.set('');
    this.selectedSection.set('');
    this.gameMode.set('');
  }

  backToSections() {
    this.gameOver.set(false);
    this.gameStarted.set(false);
    this.showSectionSelection.set(true);
  }

  backToModes() {
    this.gameOver.set(false);
    this.gameStarted.set(false);
    this.showSectionSelection.set(false);
    this.showModeSelection.set(true);
  }

  showRewardsModalAgain() {
    // Permitir ver el modal de nuevo si el usuario lo desea
    this.showRewardsModal.set(true);
  }

  openPremiosModal() {
    this.showPremiosModal.set(true);
  }

  closePremiosModal() {
    this.showPremiosModal.set(false);
  }

  // Verificar si un premio está disponible según los puntos
  isPremioAvailable(premio: Premio): boolean {
    return this.rewardScore() >= premio.puntos;
  }

  // Verificar si se puede reclamar un premio (solo verifica si tiene puntos suficientes)
  // Los premios se pueden reclamar múltiples veces sin límite
  canReclamarPremio(premio: Premio): boolean {
    return this.isPremioAvailable(premio);
  }

  // Reclamar un premio
  reclamarPremio(premio: Premio) {
    if (!this.canReclamarPremio(premio)) {
      return; // No se puede reclamar
    }

    // Restar los puntos del premio de los puntos totales
    const puntosAntes = this.rewardScore();
    const puntosDespues = Math.max(0, puntosAntes - premio.puntos);
    this.rewardScore.set(puntosDespues);
    
    // NO agregar a la lista de reclamados - permite reclamar múltiples veces
    // Los premios se pueden reclamar sin límite siempre que se tengan puntos
    
    // Guardar los datos actualizados
    this.saveRewardsData();
    
    // Mostrar mensaje de éxito
    console.log(`¡Premio reclamado! ${premio.nombre} - Puntos restados: ${premio.puntos}`);
    console.log(`Puntos antes: ${puntosAntes}, Puntos después: ${puntosDespues}`);
    
    // Crear mensaje para WhatsApp
    const fecha = new Date().toLocaleDateString('es-ES', { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
    
    const mensaje = `🎉 *Premio Reclamado* 🎉

👤 *Jugador:* ${this.playerName()}
🎁 *Premio:* ${premio.nombre} ${premio.icono}
⭐ *Puntos del Premio:* ${premio.puntos} puntos
🏆 *Puntos Totales Restantes:* ${puntosDespues} puntos
📅 *Fecha:* ${fecha}

¡Gracias por jugar! 🚀`;

    // Codificar el mensaje para URL
    const mensajeCodificado = encodeURIComponent(mensaje);
    
    // Número de WhatsApp (sin espacios ni signos)
    const numeroWhatsApp = '51949171788';
    
    // Crear URL de WhatsApp
    const urlWhatsApp = `https://wa.me/${numeroWhatsApp}?text=${mensajeCodificado}`;
    
    // Abrir WhatsApp en una nueva ventana
    window.open(urlWhatsApp, '_blank');
    
    // Mostrar confirmación visual
    alert(`¡Felicidades! Has reclamado: ${premio.nombre} 🎉\n\nSe han restado ${premio.puntos} puntos de tu total.\nPuntos restantes: ${puntosDespues}\n\nSe abrirá WhatsApp para enviar la confirmación.`);
  }

  // Obtener premios agrupados por puntos
  getPremiosByPuntos(puntos: number): Premio[] {
    return this.premios.filter(p => p.puntos === puntos);
  }
}
