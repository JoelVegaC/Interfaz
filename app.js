// MAQUIPRO · STARTER PARA EL ESTUDIANTE
// Conserva el diseño HTML/CSS. Completa las secciones marcadas como TODO.
// Todas las acciones son simuladas: nunca controles maquinaria real.
const $ = id => document.getElementById(id);
let tasks=[];
function notify(message){
 const toast=$("toast");toast.textContent=message;toast.classList.add("show");
 setTimeout(()=>toast.classList.remove("show"),2400);
}
function renderTasks(){
 $("taskCount").textContent=`${tasks.length} tareas`;
 const list=$("taskList");list.innerHTML="";
 if(!tasks.length){list.innerHTML='<p class="hint">Todavía no hay tareas registradas.</p>';return}
 tasks.forEach(t=>{const row=document.createElement("div");row.className="taskrow";row.textContent=t;list.appendChild(row)});
}
function executeAction(action,source="Interfaz"){
 const allowed=["Abrir puerta","Cerrar puerta","Iniciar carga","Pausar operación","Detener equipos","Confirmar tarea","Cancelar acción"];
 if(!allowed.includes(action)){notify("Acción no válida");return}
 if(!updateSimulation(action))return;
 tasks.push(`${action} · ${source} · ${new Date().toLocaleTimeString("es-ES")}`);
 renderTasks();notify(`Acción registrada: ${action}`);
}
document.querySelectorAll("[data-action]").forEach(b=>b.addEventListener("click",()=>executeAction(b.dataset.action,"Botón")));
document.querySelectorAll(".tab").forEach(tab=>tab.addEventListener("click",()=>{
 document.querySelectorAll(".tab").forEach(t=>t.classList.toggle("active",t===tab));
 document.querySelectorAll(".modepanel").forEach(p=>p.classList.remove("active"));
 $(tab.dataset.tab==="voice"?"voicePanel":"handsPanel").classList.add("active");
}));

// A · VOZ
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition;
let voiceActive = false;
let voiceError = false;

// Guardamos el estado de la simulación sin cambiar los componentes del profesor.
let doorState = "cerrada";
let operationState = "detenida";
let pendingTask = "";
function updateSimulation(action) {
 if (action === "Confirmar tarea") {
  if (!pendingTask) { notify("No hay una tarea pendiente"); return false; }
  notify("Tarea confirmada: " + pendingTask);
  pendingTask = "";
 } else if (action === "Cancelar acción") {
  pendingTask = "";
 } else {
  if (action === "Abrir puerta") doorState = "abierta";
  if (action === "Cerrar puerta") doorState = "cerrada";
  if (action === "Iniciar carga") operationState = "en marcha";
  if (action === "Pausar operación") operationState = "pausada";
  if (action === "Detener equipos") operationState = "detenida";
  pendingTask = action;
 }
 $("taskCount").title = "Puerta: " + doorState + ". Operación: " + operationState +
  ". Tarea pendiente: " + (pendingTask || "ninguna");
 return true;
}
function interpretVoice(text) {
 const command = text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"")
  .replace(/[.,!?¿¡]/g,"").trim().replace(/\s+/g," ");
 const commands = {
  "abrir puerta":"Abrir puerta", "cerrar puerta":"Cerrar puerta",
  "iniciar carga":"Iniciar carga", "pausar":"Pausar operación",
  "pausar operacion":"Pausar operación", "detener maquina":"Detener equipos",
  "detener equipos":"Detener equipos", "confirmar tarea":"Confirmar tarea"
 };
 if (commands[command]) {
  executeAction(commands[command],"Voz");
 } else {
  $("voiceStatus").textContent = "Comando no reconocido";
  notify("Comando no reconocido. Utiliza una de las frases indicadas.");
 }
}
function stopVoice() {
 const wasActive = voiceActive;
 voiceActive = false;
 if (recognition && wasActive) recognition.abort();
 $("micBtn").classList.remove("listening");
 $("micBtn").setAttribute("aria-label","Activar reconocimiento de voz");
 $("stateVoice").textContent = "Voz: detenida";
}
if (!SpeechRecognition) {
 $("voiceStatus").textContent = "Este navegador no admite voz. Utiliza los botones.";
 $("stateVoice").textContent = "Voz: no compatible";
 $("micBtn").disabled = true;
} else {
 recognition = new SpeechRecognition();
 recognition.lang = "es-ES";
 recognition.continuous = true;
 recognition.interimResults = false;
 $("micBtn").addEventListener("click", () => {
  if (voiceActive) {
   stopVoice();
   $("voiceStatus").textContent = "Reconocimiento detenido";
   return;
  }
  voiceError = false;
  voiceActive = true;
  $("voiceStatus").textContent = "Activando micrófono...";
  $("micBtn").classList.add("listening");
  $("micBtn").setAttribute("aria-label","Detener reconocimiento de voz");
  try { recognition.start(); }
  catch (error) {
   stopVoice();
   $("voiceStatus").textContent = "No se pudo iniciar. Vuelve a intentarlo.";
  }
 });
 recognition.addEventListener("start", () => {
  $("voiceStatus").textContent = "Escuchando";
  $("stateVoice").textContent = "Voz: escuchando";
 });
 recognition.addEventListener("result", event => {
  for (let i=event.resultIndex; i<event.results.length; i++) {
   if (event.results[i].isFinal) {
    const text = event.results[i][0].transcript;
    $("voiceTranscript").textContent = text;
    $("voiceStatus").textContent = "Escuchando";
    interpretVoice(text);
   }
  }
 });
 recognition.addEventListener("error", event => {
  voiceError = true;
  stopVoice();
  const messages = {
   "not-allowed":"Permiso de micrófono denegado. Puedes usar los botones.",
   "service-not-allowed":"Servicio de voz bloqueado. Puedes usar los botones.",
   "audio-capture":"No hay micrófono disponible. Puedes usar los botones.",
   "network":"Error de conexión del servicio de voz. Puedes usar los botones.",
   "no-speech":"No se ha detectado voz. Pulsa para intentarlo otra vez.",
   "aborted":"Reconocimiento detenido"
  };
  $("voiceStatus").textContent = messages[event.error] || "Error de voz: " + event.error;
  $("stateVoice").textContent = "Voz: detenida";
 });
 recognition.addEventListener("end", () => {
  voiceActive = false;
  stopVoice();
  if (!voiceError) $("voiceStatus").textContent = "Reconocimiento detenido";
 });
}

// B · CÁMARA Y MEDIAPIPE
let handLandmarker;
let stream;
let cameraActive = false;
let cameraRequest = 0;
let frameId;
let lastVideoTime = -1;
let lastAnalysis = 0;
let wristHistory = [];
let lastActionTime = -2000;
let currentGesture = "";
let gestureStart = 0;
const video = $("cameraVideo");
const canvas = $("handCanvas");
const context = canvas.getContext("2d");

// El CSS original usa display:block para el vídeo, incluso con hidden.
video.style.display = "none";
canvas.style.display = "none";
$("voiceTranscript").parentElement.nextElementSibling.textContent +=
 " El navegador puede enviar el audio a un servicio externo. No lo guardamos.";
$("handStatus").textContent =
 "Cámara apagada. Usamos el vídeo para detectar manos en el navegador, sin guardarlo.";

async function startCamera() {
 if (cameraActive || $("startCamera").disabled) return;
 const request = ++cameraRequest;
 $("startCamera").disabled = true;
 $("stopCamera").disabled = false;
 $("handStatus").textContent = "Solicitando cámara y cargando MediaPipe...";
 try {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia)
   throw new Error("Abre la página desde localhost o HTTPS y utiliza un navegador compatible.");
  // Pedimos el sensor solo después de pulsar el botón.
  const cameraStream = await navigator.mediaDevices.getUserMedia({
   video: {width: {ideal:640}, height:{ideal:480}}, audio:false
  });
  if (request !== cameraRequest) {
   cameraStream.getTracks().forEach(track=>track.stop());
   return;
  }
  stream = cameraStream;
  $("stateCamera").textContent = "Cámara: activa, cargando detector";
  if (!handLandmarker) {
   const {FilesetResolver, HandLandmarker} = await import(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32/vision_bundle.mjs");
   if (request !== cameraRequest) return;
   const vision = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32/wasm");
   if (request !== cameraRequest) return;
   handLandmarker = await HandLandmarker.createFromOptions(vision, {
    baseOptions: {
     modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task"
    },
    runningMode:"VIDEO", numHands:2
   });
  }
  if (request !== cameraRequest) return;
  video.srcObject = stream;
  await video.play();
  if (request !== cameraRequest) return;
  cameraActive = true;
  lastVideoTime = -1;
  lastAnalysis = 0;
  wristHistory = [];
  currentGesture = "";
  video.hidden = false; canvas.hidden = false;
  video.style.display = "block"; canvas.style.display = "block";
  $("cameraPlaceholder").hidden = true;
  $("stateCamera").textContent = "Cámara: activa";
  $("handStatus").textContent = "Cámara activa. Muestra una mano.";
  frameId = requestAnimationFrame(analyzeFrame);
 } catch (error) {
  if (request !== cameraRequest) return;
  stopCamera();
  const denied = error.name === "NotAllowedError";
  $("handStatus").textContent = denied ?
   "Permiso de cámara denegado. Puedes utilizar los botones." :
   "No se pudo activar la cámara o cargar el modelo. " + error.message;
 }
}
function stopCamera() {
 cameraRequest++;
 cameraActive = false;
 cancelAnimationFrame(frameId);
 if (stream) stream.getTracks().forEach(track=>track.stop());
 stream = null;
 video.pause();
 video.srcObject = null;
 video.hidden = true; canvas.hidden = true;
 video.style.display = "none"; canvas.style.display = "none";
 context.clearRect(0,0,canvas.width,canvas.height);
 $("cameraPlaceholder").hidden = false;
 $("startCamera").disabled = false;
 $("stopCamera").disabled = true;
 $("stateCamera").textContent = "Cámara: apagada";
 $("handStatus").textContent = "Cámara apagada. Se han liberado sus pistas.";
 wristHistory = [];
 currentGesture = "";
}
function distance(a,b) { return Math.hypot(a.x-b.x,a.y-b.y); }
function extended(hand,tip,pip) {
 return distance(hand[tip],hand[0]) > distance(hand[pip],hand[0])*1.15;
}
function handBox(hand) {
 return {
  left:Math.min(...hand.map(p=>p.x)), right:Math.max(...hand.map(p=>p.x)),
  top:Math.min(...hand.map(p=>p.y)), bottom:Math.max(...hand.map(p=>p.y))
 };
}
function joinedHands(hands) {
 if (hands.length !== 2) return false;
 const a=handBox(hands[0]), b=handBox(hands[1]);
 const centerX=(hands[0][0].x+hands[1][0].x)/2;
 const centerY=(hands[0][0].y+hands[1][0].y)/2;
 // Exigimos centro, cercanía y solapamiento. Ver dos manos no es suficiente.
 return centerX>.3 && centerX<.7 && centerY>.2 && centerY<.85 &&
  distance(hands[0][0],hands[1][0])<.25 &&
  Math.min(a.right,b.right)>Math.max(a.left,b.left) &&
  Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top);
}
function getGesture(hands,now) {
 if (!hands.length) { wristHistory=[]; return ""; }
 if (joinedHands(hands)) return "Manos juntas / cruzadas";
 // No ejecutamos gestos individuales si hay dos manos separadas.
 if (hands.length!==1) { wristHistory=[]; return ""; }
 const hand=hands[0];
 // La vista está en espejo: usamos 1-x para seguir la dirección de la pantalla.
 const wrist={x:1-hand[0].x,y:hand[0].y,time:now};
 wristHistory=wristHistory.filter(p=>now-p.time<=600);
 wristHistory.push(wrist);
 const first=wristHistory[0];
 const dx=wrist.x-first.x;
 if (Math.abs(dx)>.20 && Math.abs(wrist.y-first.y)<.18) {
  wristHistory=[];
  return dx<0 ? "Deslizar derecha a izquierda" : "Deslizar izquierda a derecha";
 }
 const fingers=[extended(hand,8,6),extended(hand,12,10),
  extended(hand,16,14),extended(hand,20,18)];
 const raised=fingers.filter(Boolean).length;
 // Primero comprobamos el pulgar con los otros cuatro dedos doblados.
 if (raised===0 && hand[4].y<hand[3].y && hand[3].y<hand[2].y &&
  hand[4].y<hand[0].y-.12) return "Pulgar arriba";
 // Mientras la mano se mueve, esperamos antes de aceptar un gesto estático.
 if (Math.abs(dx)>.04) return "";
 if (raised===4) return "Mano abierta";
 return "";
}
const gestureActions={
 "Deslizar derecha a izquierda":"Abrir puerta",
 "Deslizar izquierda a derecha":"Cerrar puerta",
 "Mano abierta":"Iniciar carga",
 "Manos juntas / cruzadas":"Detener equipos",
 "Pulgar arriba":"Confirmar tarea"
};
function processGesture(hands,now) {
 const gesture=getGesture(hands,now);
 if (!hands.length) {
  currentGesture="";
  $("handStatus").textContent="Cámara activa. No se detectan manos.";
  return;
 }
 if (!gesture) {
  currentGesture="";
  $("handStatus").textContent=hands.length+" mano(s) detectada(s). Sin gesto reconocido.";
  return;
 }
 $("handStatus").textContent="Gesto detectado: "+gesture;
 const swipe=gesture.startsWith("Deslizar");
 if (gesture!==currentGesture) { currentGesture=gesture; gestureStart=now; }
 // Los gestos fijos deben mantenerse y dejamos 1,8 s entre acciones.
 if ((swipe || now-gestureStart>=850) && now-lastActionTime>=1800) {
  executeAction(gestureActions[gesture],"Gesto");
  lastActionTime=now;
  gestureStart=now;
  $("handStatus").textContent="Gesto reconocido: "+gesture;
 }
}
function drawHands(hands) {
 canvas.width=video.clientWidth;
 canvas.height=video.clientHeight;
 const scale=Math.max(canvas.width/video.videoWidth,canvas.height/video.videoHeight);
 const offsetX=(canvas.width-video.videoWidth*scale)/2;
 const offsetY=(canvas.height-video.videoHeight*scale)/2;
 context.clearRect(0,0,canvas.width,canvas.height);
 context.fillStyle="#f2b51d";
 hands.forEach(hand=>hand.forEach(p=>{
  context.beginPath();
  context.arc(p.x*video.videoWidth*scale+offsetX,
   p.y*video.videoHeight*scale+offsetY,3,0,Math.PI*2);
  context.fill();
 }));
}
function analyzeFrame(now) {
 if (!cameraActive) return;
 try {
  // Analizamos como máximo unos diez fotogramas por segundo.
  if (video.readyState>=2 && video.currentTime!==lastVideoTime && now-lastAnalysis>=100) {
   lastVideoTime=video.currentTime;
   lastAnalysis=now;
   const result=handLandmarker.detectForVideo(video,now);
   drawHands(result.landmarks);
   processGesture(result.landmarks,now);
  }
  frameId=requestAnimationFrame(analyzeFrame);
 } catch (error) {
  stopCamera();
  $("handStatus").textContent="Error al analizar la cámara. Puedes utilizar los botones.";
 }
}
$("startCamera").addEventListener("click",startCamera);
$("stopCamera").addEventListener("click",stopCamera);

// Al cambiar de modo o salir, dejamos de utilizar los sensores.
document.querySelectorAll(".tab").forEach(tab=>tab.addEventListener("click",()=>{
 if (tab.dataset.tab==="voice") stopCamera();
 else { stopVoice(); $("voiceStatus").textContent="Reconocimiento detenido"; }
}));
window.addEventListener("pagehide",()=>{
 stopVoice(); stopCamera();
 if (handLandmarker) {handLandmarker.close();handLandmarker=null;}
});
renderTasks();
