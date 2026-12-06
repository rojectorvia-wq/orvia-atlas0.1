(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const storeKey = "orvia.nebula.v1";
  const agents = [
    ["ORVIA LUCY","Directora general","Coordina el equipo, recibe solicitudes, presenta informes y solicita autorización humana para decisiones sensibles.","lucy"],
    ["ORVIA LUZ","Directora financiera","Analiza ingresos, gastos, costos, márgenes y rentabilidad del restaurante.","luz"],
    ["ORVIA JOTE","Jefe de inventario","Controla ingredientes, existencias, desperdicios y necesidades de abastecimiento.","jote"],
    ["ORVIA KIKE","Gerente operativo","Supervisa pedidos, preparación, cocina y operación diaria del restaurante.","kike"],
    ["ORVIA XEL","Director de marketing","Propone promociones, campañas y publicidad para atraer clientes.","xel"],
    ["ORVIA NANI","Directora de atención al cliente","Gestiona consultas, solicitudes, quejas y seguimiento de la experiencia del cliente.","nani"],
    ["ORVIA MEMO","Director de inteligencia comercial","Analiza tendencias, productos populares, horarios y oportunidades de crecimiento.","memo"],
    ["ORVIA JHOA","Ingeniería y resolución de problemas","Diagnostica fallos técnicos, analiza causas y propone soluciones verificables.","jhoa"],
    ["ORVIA DARI","Supervisión operativa","Revisa tareas, resultados y alertas; escala a Lucy los asuntos que requieren intervención humana.","dari"],
    ["ORVIA VERA","Seguridad y prevención de errores","Revisa riesgos, privacidad, permisos y posibles fallos antes de recomendar acciones.","vera"],
    ["ORVIA MAX","Calidad y pruebas","Comprueba consistencia, detecta contradicciones y define pruebas y criterios de aceptación.","max"]
  ];
  const state = loadState();
  let toastTimer;
  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(storeKey) || "{}");
      let orders = Array.isArray(saved.orders) ? saved.orders : [];
      let activity = Array.isArray(saved.activity) ? saved.activity : [];
      if (!orders.length && !saved.demoSeeded) {
        const now = Date.now();
        const sample = [
          ["Mesa 2","2 hamburguesas clásicas · 2 limonadas",56000,"Entregado",0],
          ["Laura M.","Pasta Alfredo · agua mineral",42000,"Preparando",1],
          ["Mesa 5","Pizza familiar · gaseosa",68000,"Listo",2],
          ["Andrés P.","2 bowls de pollo · jugo natural",49000,"Nuevo",3],
          ["Mesa 1","Ensalada César · limonada",31000,"Entregado",5],
          ["Sofía R.","Hamburguesa BBQ · papas",38000,"Entregado",7]
        ];
        orders = sample.map((item,index) => {
          const createdAt = new Date(now - item[4]*3600000).toISOString();
          return { id:"DEMO-"+String(index+1).padStart(3,"0"), customer:item[0], items:item[1], amount:item[2], status:item[3], date:todayKey(), createdAt };
        });
        activity = [
          { title:"Turno de demostración iniciado", detail:"Bistró Bahía Azul · datos ficticios", at:new Date(now-8*60000).toISOString() },
          { title:"Pedido DEMO-004 recibido", detail:"Andrés P. · $ 49.000 · Estado: Nuevo", at:new Date(now-12*60000).toISOString() },
          { title:"Pedido DEMO-002 en preparación", detail:"Laura M. · $ 42.000", at:new Date(now-25*60000).toISOString() }
        ];
        try { localStorage.setItem(storeKey, JSON.stringify({ orders, activity, demoSeeded:true })); } catch {}
      }
      return { orders, activity };
    } catch { return { orders: [], activity: [] }; }
  }
  function persist() {
    try { localStorage.setItem(storeKey, JSON.stringify(state)); }
    catch { notify("No se pudo guardar. Revisa el almacenamiento del navegador."); }
  }
  function money(value) {
    return new Intl.NumberFormat("es-CO", { style:"currency", currency:"COP", maximumFractionDigits:0 }).format(value || 0);
  }
  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
  }
  function todayKey() {
    const d = new Date();
    return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
  }
  function record(title, detail) {
    state.activity.unshift({ title, detail, at: new Date().toISOString() });
    state.activity = state.activity.slice(0,100);
    persist();
    renderActivity();
  }
  function notify(message) {
    const el = $("#toast");
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
  }
  function statusClass(status) {
    return status === "Preparando" ? "prep" : status === "Listo" ? "ready" : status === "Entregado" ? "done" : "";
  }
  function statusBadge(status) {
    return '<span class="status ' + statusClass(status) + '">' + escapeHtml(status) + '</span>';
  }
  function renderOverview() {
    const orders = state.orders;
    const sales = orders.filter(o => o.status === "Entregado").reduce((sum,o) => sum + o.amount,0);
    const today = orders.filter(o => o.date === todayKey());
    const preparing = orders.filter(o => o.status === "Preparando").length;
    $("#sales-total").textContent = money(sales);
    $("#orders-total").textContent = today.length;
    $("#preparing-total").textContent = preparing;
    $("#average-total").textContent = money(orders.length ? Math.round(orders.reduce((s,o)=>s+o.amount,0)/orders.length) : 0);
    $("#nav-order-count").textContent = orders.length;
    const recent = orders.slice().sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,5);
    $("#recent-orders").innerHTML = recent.length ? recent.map(o => '<div class="order-row"><div><b>#'+escapeHtml(o.id)+' · '+escapeHtml(o.customer)+'</b><small>'+escapeHtml(o.items)+'</small></div><div class="order-right"><strong>'+money(o.amount)+'</strong>'+statusBadge(o.status)+'</div></div>').join("") : '<div class="empty">Aún no hay pedidos. Crea el primero para comenzar.</div>';
  }
  function renderOrders() {
    const q = ($("#order-search").value || "").trim().toLowerCase();
    const filter = $("#status-filter").value;
    const orders = state.orders.filter(o => (filter === "all" || o.status === filter) && (o.customer.toLowerCase().includes(q) || o.items.toLowerCase().includes(q)));
    $("#all-orders").innerHTML = orders.length ? '<table class="order-table"><thead><tr><th>PEDIDO</th><th>CLIENTE</th><th>DETALLE</th><th>VALOR</th><th>ESTADO</th></tr></thead><tbody>' + orders.slice().sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).map(o => '<tr><td><strong>#'+escapeHtml(o.id)+'</strong><br><small>'+new Date(o.createdAt).toLocaleString("es-CO")+'</small></td><td>'+escapeHtml(o.customer)+'</td><td>'+escapeHtml(o.items)+'</td><td>'+money(o.amount)+'</td><td><select data-order-status="'+escapeHtml(o.id)+'" aria-label="Estado del pedido '+escapeHtml(o.id)+'">'+["Nuevo","Preparando","Listo","Entregado"].map(s=>'<option '+(o.status===s?'selected':'')+'>'+s+'</option>').join("")+'</select></td></tr>').join("") + '</tbody></table>' : '<div class="empty">No hay pedidos que coincidan con la búsqueda.</div>';
  }
  async function renderAgentTaskTracking(){
    const list=$("#agent-task-list"),summary=$("#agent-task-summary"),note=$("#agent-task-access-note");
    if(!list||!summary)return;
    if(DEMO_MODE){summary.innerHTML='<div class="empty">Demostración</div>';list.innerHTML='<div class="empty">Las tareas de esta demostración son ficticias. Inicia sesión en un restaurante para ver el historial real.</div>';return;}
    if(!activeRestaurantId||!clerkInstance){list.innerHTML='<div class="empty">Inicia sesión y selecciona un restaurante para consultar las tareas.</div>';return;}
    if(!["owner","manager"].includes(activeRestaurantRole)){summary.innerHTML="";list.innerHTML='<div class="empty">El seguimiento detallado está reservado al propietario o encargado.</div>';return;}
    list.innerHTML='<div class="empty">Consultando tareas de los agentes…</div>';
    try{
      const data=await restaurantApi("/api/agent-tasks?restaurantId="+encodeURIComponent(activeRestaurantId));
      const counts=data.summary||{};
      const cards=[["EN ESPERA",counts.queued||0,"queued"],["EN EJECUCIÓN",counts.running||0,"running"],["REQUIEREN APROBACIÓN",counts.waiting_approval||0,"waiting"],["COMPLETADAS",counts.completed||0,"completed"],["CON ERROR",counts.failed||0,"failed"],["CANCELADAS",counts.cancelled||0,"cancelled"]];
      summary.innerHTML=cards.map(item=>'<article class="stat-card"><span>'+item[0]+'</span><strong>'+item[1]+'</strong><small>'+({queued:"Pendientes de iniciar",running:"En proceso",waiting:"Decisión humana pendiente",completed:"Resultado entregado",failed:"Necesitan revisión",cancelled:"Detenidas"}[item[2]])+'</small></article>').join("");
      const statusLabel={queued:"En espera",running:"En ejecución",waiting_approval:"Necesita aprobación",completed:"Completada",failed:"Con error",cancelled:"Cancelada"};
      list.innerHTML=(data.tasks||[]).length?data.tasks.map(task=>{
        const status=task.status||"queued";
        const agentName=task.agentName||("ORVIA "+String(task.agentId||"").toUpperCase());
        const date=task.updatedAt?new Date(task.updatedAt).toLocaleString("es-CO"):"Fecha no disponible";
        return '<article class="agent-task-row"><div class="agent-task-main"><div class="alert-meta"><span class="status '+(status==="failed"?"prep":status==="completed"?"done":"")+'">'+escapeHtml(statusLabel[status]||status)+'</span><span class="alert-status">'+escapeHtml(agentName)+'</span></div><b>'+escapeHtml(task.taskType||"Tarea")+'</b><p>'+escapeHtml(task.message||"Consulta sin descripción")+'</p>'+(task.answer?'<details><summary>Ver resultado</summary><p class="agent-task-answer">'+escapeHtml(task.answer)+'</p></details>':'')+(task.errorCode?'<small class="auth-error">Código de error: '+escapeHtml(task.errorCode)+'</small>':'')+'<small>Última actualización: '+escapeHtml(date)+'</small></div></article>';
      }).join(""):'<div class="empty">Todavía no hay tareas registradas para este restaurante.</div>';
      if(note)note.textContent="Se muestran hasta 50 tareas recientes. Consulta de solo lectura; aprobar o ejecutar acciones todavía requiere un flujo separado.";
    }catch(error){list.innerHTML='<div class="auth-error" role="alert">'+escapeHtml(error.message||"No se pudo consultar el seguimiento.")+'</div>';}
  }
  function renderAgents() {
    $("#agents-grid").innerHTML = agents.map((agent,i) => '<article class="agent-card"><div class="agent-top"><div class="agent-icon">'+String(i+1).padStart(2,"0")+'</div><span class="agent-state">Demo</span></div><h3>'+escapeHtml(agent[0])+'</h3><b class="agent-role">'+escapeHtml(agent[1])+'</b><p>'+escapeHtml(agent[2])+'</p><small>Equipo coordinado en pruebas · Acciones sensibles protegidas</small><button class="text-button agent-ask" type="button" data-agent-id="'+escapeHtml(agent[3])+'">Consultar agente →</button></article>').join("");
  }
  function renderActivity() {
    $("#activity-list").innerHTML = state.activity.length ? state.activity.map(a => '<div class="activity-item"><i class="activity-dot"></i><div><b>'+escapeHtml(a.title)+'</b><p>'+escapeHtml(a.detail)+'</p><time>'+new Date(a.at).toLocaleString("es-CO")+'</time></div></div>').join("") : '<div class="empty">Todavía no hay actividad registrada.</div>';
  }
  function showView(name) {
    document.querySelectorAll(".view").forEach(v => v.classList.toggle("active", v.id === "view-"+name));
    document.querySelectorAll(".nav-link").forEach(b => b.classList.toggle("active", b.dataset.view === name));
    $("#breadcrumb").textContent = ({overview:"Resumen",orders:"Pedidos",agents:"Centro de agentes",activity:"Registro de actividad"})[name] || "Resumen";
    $("#sidebar").classList.remove("open");
    if (name === "orders") renderOrders();
    if (name === "menu") renderMenuManagement();
    if (name === "pos") renderPointOfSale();
    if (name === "cash") renderCashManagement();
    if (name === "purchases") renderPurchases();
    if (name === "agents") renderAgentTaskTracking();
  }
  function openOrderDialog() { $("#order-dialog").showModal(); }
  function closeOrderDialog() { $("#order-dialog").close(); }
  document.querySelectorAll(".nav-link").forEach(b => b.addEventListener("click",()=>showView(b.dataset.view)));
  document.querySelectorAll("[data-go]").forEach(b => b.addEventListener("click",()=>showView(b.dataset.go)));
  $("#menu-toggle").addEventListener("click",()=>$("#sidebar").classList.toggle("open"));
  $("#new-order").addEventListener("click",openOrderDialog);
  $("#new-order-top").addEventListener("click",openOrderDialog);
  $("#close-dialog").addEventListener("click",closeOrderDialog);
  $("#cancel-dialog").addEventListener("click",closeOrderDialog);
  $("#order-form").addEventListener("submit",event=>{
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const customer = String(form.get("customer") || "").trim();
    const items = String(form.get("items") || "").trim();
    const amount = Number(form.get("amount"));
    const status = String(form.get("status"));
    if (!customer || !items || !Number.isSafeInteger(amount) || amount < 1) { notify("Revisa los datos del pedido."); return; }
    const id = String(Date.now()).slice(-7);
    state.orders.push({ id, customer, items, amount, status, date:todayKey(), createdAt:new Date().toISOString() });
    persist();
    record("Pedido #"+id+" creado","Cliente: "+customer+" · "+money(amount)+" · Estado: "+status);
    event.currentTarget.reset();
    closeOrderDialog();
    renderAll();
    notify("Pedido guardado en este dispositivo.");
  });
  $("#order-search").addEventListener("input",renderOrders);
  $("#status-filter").addEventListener("change",renderOrders);
  $("#all-orders").addEventListener("change",event=>{
    const select = event.target.closest("[data-order-status]");
    if (!select) return;
    const order = state.orders.find(o=>o.id===select.dataset.orderStatus);
    if (!order || order.status === select.value) return;
    const previous = order.status;
    order.status = select.value;
    persist();
    record("Estado del pedido #"+order.id+" actualizado",previous+" → "+order.status);
    renderAll();
    notify("Estado actualizado.");
  });
  $("#clear-activity").addEventListener("click",()=>{
    if (!state.activity.length) return;
    if (!confirm("¿Limpiar el registro local de actividad?")) return;
    state.activity = [];
    persist();
    renderActivity();
    notify("Registro local limpiado.");
  });
  function renderAll() { renderOverview(); renderOrders(); renderActivity(); }
  $("#enter-demo").addEventListener("click",()=>enterDemoMode());
  let authMode="login";
  let clerkInstance=null;
  let clerkLoaded=false;
  let authLoading=false;
  let activeRestaurantId=null;
  let activeRestaurantRole=null;
  let DEMO_MODE=false;
  function enterDemoMode(){
    DEMO_MODE=true;
    $("#welcome-screen").classList.add("hidden");
    $(".app-shell").classList.remove("hidden");
    notify("Bienvenido a Bistró Bahía Azul, nuestro restaurante de demostración.");
  }
  function demoAgentReply(agentId,message){
    if(agentId==="lucy") return demoTeamReply(message);
    const names={lucy:"LUCY",luz:"LUZ",jote:"JOTE",kike:"KIKE",xel:"XEL",nani:"NANI",memo:"MEMO",jhoa:"JHOA",dari:"DARI",vera:"VERA",max:"MAX"};
    const tips={luz:"Revisaría ventas, costos y margen por producto antes de recomendar cambios de precio.",jote:"Conviene comparar existencias actuales con el consumo promedio y definir alertas de reposición.",kike:"Analizaría tiempos de preparación, pedidos pendientes y distribución de tareas del turno.",xel:"Propondría una promoción medible y probaría su resultado antes de ampliar la campaña.",nani:"Clasificaría la consulta del cliente, respondería con empatía y registraría el motivo para detectar patrones.",memo:"Compararía productos más solicitados, franjas horarias y tendencias de ventas disponibles.",jhoa:"Revisaría el estado del sistema, reproduciría el inconveniente y documentaría el diagnóstico.",vera:"Revisaría riesgos de seguridad, privacidad, permisos y posibles fallos antes de recomendar una acción.",max:"Comprobaría la consistencia de los resultados, detectaría contradicciones y propondría pruebas verificables.",dari:"Verificaría la coherencia de los datos, los riesgos y qué decisiones necesitan autorización.",lucy:"Coordinaría a los especialistas adecuados y resumiría sus hallazgos en un plan priorizado."};
    return "【SIMULACIÓN DE DEMOSTRACIÓN】\\n\\n"+names[agentId]+": "+(tips[agentId]||tips.lucy)+"\\n\\nSolicitud recibida: "+message+"\\n\\nEsta respuesta es una simulación con información ficticia de Bistró Bahía Azul; no consulta ni modifica sistemas reales.";
  }
  function demoTeamReply(message){
    const q=String(message||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
    const selected=new Set();
    const rules=[
      ["xel",/marketing|promocion|campana|publicidad|atraer|conseguir clientes|redes sociales|mas clientes/],
      ["luz",/venta|ingreso|gasto|costo|precio|margen|rentabilidad|finanz|presupuesto|utilidad/],
      ["jote",/inventario|stock|existencia|ingrediente|insumo|desperdicio|proveedor|abastecimiento/],
      ["kike",/pedido|cocina|preparacion|operacion|turno|demora|tiempo de servicio/],
      ["nani",/queja|reclamo|cliente|atencion|resena|experiencia|fidelizar/],
      ["memo",/tendencia|producto|horario|analisis|datos|competencia|demanda/],
      ["jhoa",/error|fallo|tecnico|sistema|problema|incidencia/],
      ["memo",/crecimiento|oportunidad|estrategia empresarial|rentabilidad|expandir/],
      ["dari",/supervision|riesgo|control|revision|incidente/],
      ["vera",/seguridad|privacidad|permiso|vulnerabilidad|prevencion/],
      ["max",/calidad|prueba|test|consistencia|contradiccion/]
    ];
    for(const [id,pattern] of rules) if(pattern.test(q)) selected.add(id);
    if(!selected.size) ["memo","kike"].forEach(id=>selected.add(id));
    const labels={luz:"LUZ",jote:"JOTE",kike:"KIKE",xel:"XEL",nani:"NANI",memo:"MEMO",jhoa:"JHOA",dari:"DARI",vera:"VERA",max:"MAX"};
    const advice={
      xel:"XEL propone: 1) elegir un producto atractivo con margen y stock comprobados; 2) lanzar una oferta sencilla en una franja de baja demanda; 3) publicar una pieza clara en Instagram y WhatsApp Business; 4) medir clientes nuevos, pedidos adicionales, costo por cliente y margen final. No recomiendo descuentos sin revisar costos.",
      luz:"LUZ revisaría el costo real del producto, margen de contribución, presupuesto máximo y punto de equilibrio antes de aprobar una promoción.",
      jote:"JOTE comprobaría existencias, consumo esperado y capacidad de abastecimiento para no promocionar productos que puedan agotarse.",
      kike:"KIKE revisaría capacidad de cocina, tiempos de preparación, horarios y coordinación del personal antes de atraer más pedidos.",
      nani:"NANI prepararía respuestas para consultas frecuentes y un seguimiento respetuoso para convertir consultas en visitas, sin enviar mensajes sin autorización.",
      memo:"MEMO compararía días y horas de mayor y menor demanda, productos populares y tendencias. Se necesitan datos históricos para afirmar qué horario conviene.",
      jhoa:"JHOA revisaría incidencias técnicas descritas y documentaría una comprobación segura; no modificaría el sistema automáticamente.",
      dari:"DARI revisaría riesgos operativos, tareas pendientes y decisiones que requieren aprobación.",
      vera:"VERA revisaría seguridad, privacidad, permisos y riesgos de error antes de cualquier acción.",
      max:"MAX comprobaría la consistencia de las recomendaciones y propondría pruebas para verificar sus resultados."
    };
    return "【ORVIA · COORDINACIÓN DE DEMOSTRACIÓN】\n\nLUCY: Entendí tu solicitud y asigné el análisis a "+[...selected].map(id=>labels[id]).join(", ")+".\n\n"+
      [...selected].map(id=>labels[id]+": "+advice[id]).join("\n\n")+
      "\n\nVERA: Revisión de seguridad y riesgos. MAX: revisión de calidad y pruebas. Las recomendaciones deben contrastarse con datos reales; esta maqueta no garantiza ausencia de errores ni corrige sistemas en producción.\n\n"+
      "LUCY: Mi recomendación es empezar con una prueba pequeña, definir presupuesto y responsable, medir resultados y pedir tu aprobación antes de publicar o gastar.\n\n"+
      "Nota: respuesta simulada para Bistró Bahía Azul; no se publicaron campañas ni se contactó a clientes.";
  }
  let workspaceLoading=false;
  async function loadClerk(){
    if(clerkLoaded && clerkInstance) return clerkInstance;
    if(authLoading) {
      while(authLoading) await new Promise(resolve=>setTimeout(resolve,100));
      return clerkInstance;
    }
    authLoading=true;
    try {
      const configResponse=await fetch("/api/auth-config",{headers:{"Accept":"application/json"},cache:"no-store"});
      const config=await configResponse.json();
      if(!config.configured || !config.publishableKey) throw new Error("Falta configurar CLERK_PUBLISHABLE_KEY en el entorno Preview de Vercel.");
      await new Promise((resolve,reject)=>{
        const script=document.createElement("script");
        script.src="https://cdn.jsdelivr.net/npm/@clerk/clerk-js@5/dist/clerk.browser.js";
        script.async=true;
        script.crossOrigin="anonymous";
        script.onload=resolve;
        script.onerror=()=>reject(new Error("No se pudo cargar el servicio de autenticación."));
        document.head.appendChild(script);
      });
      if(!window.Clerk) throw new Error("El servicio de autenticación no está disponible.");
      clerkInstance=window.Clerk;
      await clerkInstance.load({publishableKey:config.publishableKey});
      clerkInstance.addListener(({user})=>{
        if(user) activateAuthenticatedView(user);
        else deactivateAuthenticatedView();
      });
      clerkLoaded=true;
      if(clerkInstance.user) activateAuthenticatedView(clerkInstance.user);
      return clerkInstance;
    } finally { authLoading=false; }
  }
  async function initializeWorkspace(){
    if(workspaceLoading || activeRestaurantId || !clerkInstance) return;
    workspaceLoading=true;
    try{
      const token=await clerkInstance.getToken();
      const response=await fetch("/api/onboarding",{headers:{Authorization:"Bearer "+token,Accept:"application/json"},cache:"no-store"});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error || "No se pudo cargar el espacio del restaurante.");
      if(Array.isArray(data.restaurants) && data.restaurants.length){
        activeRestaurantId=data.restaurants[0].id;
        activeRestaurantRole=data.restaurants[0].role;
        $(".workspace b").textContent=data.restaurants[0].name;
        $(".workspace small").textContent="Espacio conectado · "+data.restaurants[0].role;
      }else{
        $("#workspace-dialog").showModal();
      }
    }finally{workspaceLoading=false;}
  }
  function activateAuthenticatedView(user){
    DEMO_MODE=false;
    const displayName=user.fullName || user.firstName || user.primaryEmailAddress?.emailAddress || "Usuario ORVIA";
    $("#auth-user-label").textContent=displayName;
    $("#auth-account-button").textContent=(displayName.trim()[0] || "U").toUpperCase();
    $("#auth-dialog").close();
    $("#welcome-screen").classList.add("hidden");
    $(".app-shell").classList.remove("hidden");
    notify("Sesión iniciada. Tu cuenta está autenticada.");
    initializeWorkspace().catch(error=>notify(error.message || "No se pudo conectar el espacio."));
  }
  function deactivateAuthenticatedView(){
    activeRestaurantId=null;
    activeRestaurantRole=null;
    workspaceLoading=false;
    $("#auth-user-label").textContent="Sin sesión";
    $("#auth-account-button").textContent="U";
    $(".app-shell").classList.add("hidden");
    $("#welcome-screen").classList.remove("hidden");
    $("#lucy-panel").classList.remove("open");
  }
  async function openAuth(mode){
    authMode=mode;
    $("#auth-title").textContent=mode==="login"?"Iniciar sesión":"Crear cuenta de propietario";
    $("#auth-guidance").textContent=mode==="login"?"Accede con tu correo, contraseña o Google.":"Crea tu cuenta de propietario con correo, contraseña o Google.";
    $("#auth-dialog").showModal();
    const mount=$("#clerk-auth-mount");
    mount.innerHTML='<div class="auth-loading">Conectando el acceso seguro…</div>';
    try{
      const clerk=await loadClerk();
      mount.innerHTML="";
      const appearance={variables:{colorPrimary:"#3988ff",colorBackground:"#0d1726",colorText:"#eef4ff",colorInputBackground:"#091321",colorInputText:"#eef4ff",borderRadius:"8px"},elements:{card:{background:"transparent",boxShadow:"none",border:"0"},headerTitle:{color:"#eef4ff"},headerSubtitle:{color:"#9aabc1"},formFieldLabel:{color:"#b4c3d8"},formFieldInput:{background:"#091321",border:"1px solid #26374f",color:"#eef4ff"},footer:{display:"none"}}};
      if(mode==="login") clerk.mountSignIn(mount,{appearance,signUpUrl:"#"});
      else clerk.mountSignUp(mount,{appearance,signInUrl:"#"});
    }catch(error){
      mount.innerHTML='<div class="auth-error" role="alert">'+escapeHtml(error.message || "No se pudo preparar el acceso.")+'</div><p class="muted small">La autenticación real requiere configurar la clave pública de Clerk en Vercel Preview. No compartas claves privadas en el chat.</p>';
    }
  }
  $("#workspace-form").addEventListener("submit",async event=>{
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    const name=String(form.get("name")||"").trim();
    try{
      const token=await clerkInstance.getToken();
      const response=await fetch("/api/onboarding",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({name})});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error || "No se pudo crear el espacio.");
      activeRestaurantId=data.restaurant.id;
      activeRestaurantRole="owner";
      $(".workspace b").textContent=data.restaurant.name;
      $(".workspace small").textContent="Espacio conectado · propietario";
      $("#workspace-dialog").close();
      event.currentTarget.reset();
      notify("Restaurante registrado correctamente.");
    }catch(error){notify(error.message || "No se pudo crear el restaurante.");}
  });
  $("#close-auth").addEventListener("click",()=>$("#auth-dialog").close());
  $("#welcome-login")?.addEventListener("click",()=>openAuth("login"));
  $("#welcome-register")?.addEventListener("click",()=>openAuth("register"));
  $("#auth-account-button")?.addEventListener("click",async()=>{
    if(!clerkInstance || !clerkInstance.user){notify("Estás en modo demostración.");return;}
    if(confirm("¿Quieres cerrar tu sesión de ORVIA?")) await clerkInstance.signOut();
  });
  function lucyDemoReply(message){
    const q=message.toLowerCase();
    if(/hola|buenas|buenos días|buenas tardes/.test(q)) return "Hola. Soy Lucy, directora general de ORVIA. Puedo orientarte sobre los módulos y el equipo previsto. Esta versión es una demostración: todavía no consulto datos reales ni ejecuto tareas.";
    if(/venta|ingreso|gasto|costo|margen|rentabilidad|finanza/.test(q)) return "Para el análisis financiero, ORVIA cuenta con LUZ. Su especialidad prevista es revisar ingresos, gastos, costos, márgenes y rentabilidad. En esta maqueta aún no está conectada a datos contables.";
    if(/inventario|ingrediente|existencia|desperdicio|abastecimiento/.test(q)) return "JOTE es el responsable previsto de inventario: ingredientes, existencias, desperdicios y abastecimiento. Su conexión operativa todavía está pendiente.";
    if(/pedido|cocina|preparación|operación/.test(q)) return "KIKE está diseñado para supervisar pedidos, preparación, cocina y operación diaria. Puedes probar el módulo Pedidos con información ficticia.";
    if(/marketing|promoción|campaña|publicidad|cliente nuevo/.test(q)) return "XEL se encargará de marketing, promociones, campañas y publicidad para atraer clientes. Sus herramientas aún no están conectadas.";
    if(/queja|consulta|atención|cliente|servicio/.test(q)) return "NANI tiene a cargo la atención al cliente: consultas, solicitudes, quejas y seguimiento. En esta versión solo mostramos su función prevista.";
    if(/tendencia|popular|horario|crecimiento|comercial/.test(q)) return "MEMO analizará tendencias, productos populares, horarios y oportunidades de crecimiento. Todavía no tiene datos reales para analizar.";
    if(/error|fallo|técnico|tecnico|problema/.test(q)) return "JHOA está previsto para diagnóstico técnico y análisis de incidencias. Preparará posibles correcciones, pero no aplicará cambios sensibles sin autorización.";
    if(/supervisión|supervision|alerta|revisión|revision/.test(q)) return "DARI supervisará tareas, resultados y alertas, y escalará a Lucy los asuntos que necesiten intervención humana.";
    if(/agente|equipo|quién|quien/.test(q)) return "El equipo previsto tiene once agentes: Lucy coordina; LUZ lleva finanzas; JOTE, inventario; KIKE, operación; XEL, marketing; NANI, atención al cliente; MEMO, inteligencia comercial; JHOA, ingeniería y resolución de problemas; DARI, supervisión y autonomía operativa; VERA, seguridad y prevención de errores; y MAX, calidad y pruebas. La simulación no representa ejecución real de operaciones.";
    return "Te he leído. En esta maqueta puedo explicarte los módulos y las responsabilidades del equipo ORVIA. Aún no tengo conexión con inteligencia artificial ni acceso a datos reales, así que no puedo ejecutar esa solicitud todavía.";
  }
  $("#lucy-toggle").addEventListener("click",()=>$("#lucy-panel").classList.toggle("open"));
  $("#lucy-close").addEventListener("click",()=>$("#lucy-panel").classList.remove("open"));

  $("#team-orchestrate").addEventListener("click",async()=>{
    const input=$("#lucy-input");const message=input.value.trim();
    if(!message){notify("Escribe primero qué necesitas analizar.");input.focus();return;}
    const box=$("#lucy-messages");const userBubble=document.createElement("div");userBubble.className="lucy-message user";userBubble.textContent=message;box.append(userBubble);
    const reply=document.createElement("div");reply.className="lucy-message";reply.textContent="Lucy está coordinando a los especialistas y a DARI…";box.append(reply);input.value="";
    if(DEMO_MODE){reply.textContent=demoTeamReply(message);box.scrollTop=box.scrollHeight;return;}
    if(!activeRestaurantId){reply.textContent="Primero debes conectar o registrar el restaurante.";return;}
    try{
      const token=await clerkInstance.getToken();
      const response=await fetch("/api/orchestrate",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({restaurantId:activeRestaurantId,message})});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error || "No se pudo coordinar al equipo.");
      reply.textContent=data.answer+"\\n\\nEquipo participante: "+data.participatingAgents.join(", ")+".\\n\\nRevisión VERA y MAX: "+(data.qualityReview||"No se recibió revisión de VERA y MAX.")+"\\n\\nNinguna acción externa o cambio de datos fue ejecutado.";
      record("Equipo ORVIA coordinado","Participaron: "+data.participatingAgents.join(", "));
    }catch(error){reply.textContent=error.message || "No se pudo conectar con el equipo ORVIA.";}
    box.scrollTop=box.scrollHeight;
  });
  $("#lucy-form").addEventListener("submit",async e=>{
    e.preventDefault();
    const input=$("#lucy-input");const message=input.value.trim();if(!message)return;
    const box=$("#lucy-messages");const userBubble=document.createElement("div");userBubble.className="lucy-message user";userBubble.textContent=message;box.append(userBubble);
    const reply=document.createElement("div");reply.className="lucy-message";reply.textContent="Preparando consulta…";box.append(reply);input.value="";box.scrollTop=box.scrollHeight;
    if(DEMO_MODE){reply.textContent=demoAgentReply($("#lucy-agent-select").value,message);box.scrollTop=box.scrollHeight;return;}
    if(!activeRestaurantId){reply.textContent="Primero debes conectar o registrar el restaurante. Si no aparece el formulario, revisa la conexión con la base de datos.";return;}
    try{
      const token=await clerkInstance.getToken();
      const response=await fetch("/api/agents",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({restaurantId:activeRestaurantId,agentId:$("#lucy-agent-select").value,message})});
      const data=await response.json();
      reply.textContent=response.ok ? data.answer : (data.error || "No se pudo completar la consulta.");
    }catch(error){reply.textContent="No se pudo conectar con el agente. Inténtalo más tarde."}
    box.scrollTop=box.scrollHeight;
  });
  $("#agents-grid").addEventListener("click",event=>{
    const button=event.target.closest("[data-agent-id]");if(!button)return;
    $("#lucy-agent-select").value=button.dataset.agentId;
    $("#lucy-panel").classList.add("open");
    $("#lucy-input").focus();
  });

  // ORVIA 0.2 — Nébula: módulos ampliados de demostración.
  const extraModules = [
    ["pos","Punto de venta","＄"],["cash","Caja y cierre","▣"],["menu","Menú y recetas","☷"],["finance","Finanzas","◈"],["inventory","Inventario","▦"],["alerts","Alertas","!"],["marketing","Marketing","✦"],
    ["customers","Clientes","♙"],["purchases","Compras","⇄"],["staff","Personal","♧"],
    ["restaurant","Restaurante","⌂"],["analytics","Analítica","⌁"],["settings","Configuración","⚙"]
  ];
  const moduleNames = {pos:"Punto de venta",cash:"Caja y cierre",menu:"Menú y recetas",finance:"Finanzas",inventory:"Inventario",alerts:"Alertas",marketing:"Marketing",customers:"Clientes",purchases:"Compras",staff:"Personal",restaurant:"Restaurante",analytics:"Analítica",settings:"Configuración"};
  const nav = $(".nav");
  const main = $(".main");
  extraModules.forEach(([id,label,icon])=>{
    const button=document.createElement("button");
    button.className="nav-link";button.dataset.view=id;button.innerHTML="<span>"+icon+"</span> "+label;
    button.addEventListener("click",()=>showView(id));
    nav.append(button);
    const section=document.createElement("section");
    section.className="view";section.id="view-"+id;
    section.innerHTML='<div class="page-heading"><div><div class="eyebrow">ORVIA · MÓDULO DE DEMOSTRACIÓN</div><h1>'+label+'</h1><p>Información ficticia de Bistró Bahía Azul · entorno de prueba</p></div></div><div class="module-content" id="module-'+id+'"></div>';
    main.append(section);
  });
  const agentRuntime = Object.fromEntries(agents.map(a=>[a[3],{status:"En espera",task:"Disponible para una tarea de demostración",runs:0}]));
  const agentSequence = ["lucy","luz","jote","kike","xel","nani","memo","jhoa","dari","vera","max"];
  let pulseIndex=0;
  let autopilotStarted=false;
  let autopilotStepTimer=null;
  let autopilotOrderTimer=null;
  let autopilotSequence=100;
  const inventoryItems = [
    {name:"Carne de res",qty:8,unit:"kg",min:5},{name:"Pan de hamburguesa",qty:24,unit:"unidades",min:12},
    {name:"Queso mozzarella",qty:3,unit:"kg",min:4},{name:"Tomate",qty:11,unit:"kg",min:5},
    {name:"Lechuga",qty:6,unit:"unidades",min:4},{name:"Papas",qty:14,unit:"kg",min:6},
    {name:"Limón",qty:4,unit:"kg",min:5},{name:"Gaseosa",qty:30,unit:"unidades",min:10}
  ];
  const financeExpenses = [{name:"Compra de ingredientes",amount:720000},{name:"Nómina de demostración",amount:430000},{name:"Servicios",amount:120000},{name:"Publicidad",amount:80000}];
  const campaigns = [{name:"Combo Bahía",channel:"Redes sociales",status:"Borrador",budget:90000,reach:0}];
  const customers = ["Laura M.","Andrés P.","Sofía R.","Mesa 2","Mesa 5"];
  function moduleCard(label,value,foot){return '<article class="stat-card"><span>'+label+'</span><strong>'+value+'</strong><small class="stat-foot">'+foot+'</small></article>';}
  let menuItemsLive=[];
  let inventoryLive=[];
  let recipesLive=[];
  let menuLoading=false;
  async function restaurantApi(path, options={}){
    if(!clerkInstance || !activeRestaurantId) throw new Error("Inicia sesión y conecta un restaurante.");
    const token=await clerkInstance.getToken();
    const response=await fetch(path,{
      ...options,
      headers:{Authorization:"Bearer "+token,Accept:"application/json",...(options.body?{"Content-Type":"application/json"}:{}),...(options.headers||{})},
      cache:"no-store"
    });
    const data=await response.json();
    if(!response.ok) throw new Error(data.error || "No se pudo completar la operación.");
    return data;
  }
  async function renderPurchases(){
    const root=$("#module-purchases");
    if(DEMO_MODE){root.innerHTML='<div class="notice"><span>ⓘ</span><p>Compras de demostración: estos datos son ficticios y no modifican Los Originales.</p></div><section class="panel"><div class="empty">Conecta un restaurante autenticado para registrar compras reales.</div></section>';return;}
    if(!activeRestaurantId||!clerkInstance){root.innerHTML='<section class="panel"><div class="empty">Inicia sesión y conecta un restaurante para gestionar compras.</div></section>';return;}
    if(!["owner","manager"].includes(activeRestaurantRole)){root.innerHTML='<section class="panel"><div class="empty">Las compras y los saldos de proveedores son visibles solo para el propietario o encargado.</div></section>';return;}
    root.innerHTML='<section class="panel"><div class="empty">Consultando proveedores, inventario y compras…</div></section>';
    try{
      const data=await restaurantApi("/api/purchases?restaurantId="+encodeURIComponent(activeRestaurantId));
      const suppliers=data.suppliers||[],inventory=data.inventory||[],purchases=data.purchases||[];
      const fmt=(n)=>money(Number(n||0));
      root.innerHTML='<div class="notice"><span>ⓘ</span><p><b>Compras y abastecimiento.</b> Al registrar una compra, los insumos recibidos aumentan el inventario. Solo los abonos registrados aparecen como egresos en caja y finanzas.</p></div>'+
        '<div class="stats-grid">'+moduleCard("COMPRAS REGISTRADAS",purchases.length,"Historial de abastecimiento")+moduleCard("SALDO PENDIENTE",fmt(purchases.reduce((s,p)=>s+Number(p.balanceCop||0),0)),"Deudas con proveedores")+moduleCard("PROVEEDORES",suppliers.length,"Activos")+'</div>'+
        '<section class="panel"><div class="panel-heading"><div><h3>Registrar proveedor</h3><p>Agrega un proveedor al directorio de este restaurante.</p></div></div><form id="purchase-supplier-form" class="module-form"><label>Nombre comercial<input name="name" required minlength="2" maxlength="120" placeholder="Distribuidora Central"></label><label>Persona de contacto<input name="contactName" maxlength="100"></label><label>Teléfono<input name="phone" maxlength="30"></label><label>Correo<input name="email" type="email" maxlength="254"></label><button class="button primary" type="submit">Guardar proveedor</button></form></section>'+
        '<section class="panel"><div class="panel-heading"><div><h3>Registrar compra recibida</h3><p>Selecciona proveedor, insumos y cantidades que llegaron.</p></div></div>'+
        (suppliers.length&&inventory.length?'<form id="purchase-create-form" class="module-form purchase-form"><label>Proveedor<select name="supplierId" required>'+suppliers.map(s=>'<option value="'+escapeHtml(s.id)+'">'+escapeHtml(s.name)+'</option>').join("")+'</select></label><div class="purchase-lines-head"><b>Insumos recibidos</b><button class="button subtle" type="button" id="purchase-add-line">Agregar insumo</button></div><div id="purchase-lines">'+purchaseLineMarkup(inventory,0)+'</div><label>Número de factura (opcional)<input name="invoiceNumber" maxlength="80" placeholder="Ej. FAC-001"></label><label>Fecha de vencimiento (opcional)<input name="dueDate" type="date"></label><label>Abono inicial (COP)<input name="amountPaidCop" type="number" min="0" step="1" value="0" required></label><label>Medio de pago<select name="paymentMethod"><option value="efectivo">Efectivo</option><option value="transferencia">Transferencia</option><option value="tarjeta">Tarjeta</option><option value="otro">Otro</option></select></label><label>Notas<textarea name="notes" maxlength="500" rows="2"></textarea></label><button class="button primary" type="submit">Registrar compra y recibir insumos</button></form>':'<div class="empty">Necesitas al menos un proveedor activo y un insumo activo. Regístralos en sus módulos primero.</div>')+'</section>'+
        '<section class="panel"><div class="panel-heading"><div><h3>Historial de compras</h3><p>Abonos, saldos y existencias recibidas.</p></div><button class="button subtle" id="purchase-refresh">Actualizar</button></div>'+
        (purchases.length?'<div class="purchase-list">'+purchases.map(p=>'<article class="purchase-card"><div class="purchase-card-top"><div><b>'+escapeHtml(p.supplierName)+'</b><small>'+new Date(p.receivedAt).toLocaleString("es-CO")+(p.invoiceNumber?" · Factura "+escapeHtml(p.invoiceNumber):"")+(p.dueDate?" · Vence "+escapeHtml(String(p.dueDate).slice(0,10)):"")+'</small></div><span class="status '+(p.dueStatus==="overdue"?"prep":p.paymentStatus==="paid"?"done":p.paymentStatus==="partial"?"prep":"")+'">'+(p.dueStatus==="overdue"?"Vencida":({paid:"Pagada",partial:"Pago parcial",pending:"Pendiente"}[p.paymentStatus]||"Pendiente"))+'</span></div><div class="purchase-card-lines">'+(p.lines||[]).map(l=>'<div><span>'+escapeHtml(l.itemName)+' · '+Number(l.quantity).toLocaleString("es-CO")+' '+escapeHtml(l.unit)+'</span><b>'+fmt(l.lineTotalCop)+'</b></div>').join("")+'</div><div class="purchase-card-totals"><span>Total: <b>'+fmt(p.totalCop)+'</b></span><span>Pagado: <b>'+fmt(p.amountPaidCop)+'</b></span><span>Pendiente: <b>'+fmt(p.balanceCop)+'</b></span></div>'+(Number(p.balanceCop)>0?'<button class="button subtle" type="button" data-purchase-pay="'+escapeHtml(p.id)+'" data-balance="'+Number(p.balanceCop)+'">Registrar abono</button>':'')+'</article>').join("")+'</div>':'<div class="empty">Todavía no hay compras registradas.</div>')+'</section>';
      $("#purchase-refresh").addEventListener("click",renderPurchases);
      $("#purchase-supplier-form").addEventListener("submit",async event=>{
        event.preventDefault();const f=new FormData(event.currentTarget);
        try{await restaurantApi("/api/suppliers",{method:"POST",body:JSON.stringify({restaurantId:activeRestaurantId,name:String(f.get("name")).trim(),contactName:String(f.get("contactName")||""),phone:String(f.get("phone")||""),email:String(f.get("email")||""),notes:""})});notify("Proveedor guardado.");await renderPurchases();}
        catch(error){notify(error.message||"No se pudo guardar el proveedor.");}
      });
      let lineCount=1;
      $("#purchase-add-line")?.addEventListener("click",()=>{$("#purchase-lines").insertAdjacentHTML("beforeend",purchaseLineMarkup(inventory,lineCount++));});
      $("#purchase-lines")?.addEventListener("click",event=>{const btn=event.target.closest("[data-remove-purchase-line]");if(btn){const rows=$("#purchase-lines").querySelectorAll(".purchase-line-row");if(rows.length>1)btn.closest(".purchase-line-row").remove();}});
      $("#purchase-lines")?.addEventListener("change",event=>{const select=event.target.closest("[data-purchase-item]");if(!select)return;const item=inventory.find(i=>i.id===select.value);const cost=select.closest(".purchase-line-row").querySelector("[name=unitCostCop]");if(item&&cost)cost.value=Number(item.unitCostCop||0);});
      $("#purchase-create-form")?.addEventListener("submit",async event=>{
        event.preventDefault();const form=event.currentTarget,f=new FormData(form);
        const lines=[...form.querySelectorAll(".purchase-line-row")].map(row=>({inventoryItemId:row.querySelector("[name=inventoryItemId]").value,quantity:Number(row.querySelector("[name=quantity]").value),unitCostCop:Number(row.querySelector("[name=unitCostCop]").value)}));
        if(lines.some(l=>!l.inventoryItemId||!Number.isFinite(l.quantity)||l.quantity<=0||!Number.isSafeInteger(l.unitCostCop)||l.unitCostCop<0)){notify("Revisa cada insumo, cantidad y costo.");return;}
        const payload={restaurantId:activeRestaurantId,supplierId:String(f.get("supplierId")),invoiceNumber:String(f.get("invoiceNumber")||"").trim(),dueDate:String(f.get("dueDate")||"")||null,idempotencyKey:"purchase-"+Date.now()+"-"+Math.random().toString(36).slice(2,10),lines,amountPaidCop:Number(f.get("amountPaidCop")),paymentMethod:String(f.get("paymentMethod")),notes:String(f.get("notes")||"")};
        try{const result=await restaurantApi("/api/purchases",{method:"POST",body:JSON.stringify(payload)});notify("Compra recibida. Saldo pendiente: "+fmt(result.purchase.balanceCop));await renderPurchases();}
        catch(error){notify(error.message||"No se pudo registrar la compra.");}
      });
      root.querySelectorAll("[data-purchase-pay]").forEach(button=>button.addEventListener("click",async()=>{
        const amountText=prompt("Saldo pendiente: "+fmt(button.dataset.balance)+"\n¿Cuánto deseas abonar en pesos colombianos?");
        if(amountText===null)return;const amount=Number(amountText);
        if(!Number.isSafeInteger(amount)||amount<=0||amount>Number(button.dataset.balance)){notify("El abono debe ser un valor válido y no superar el saldo.");return;}
        const method=prompt("Medio de pago: efectivo, transferencia, tarjeta u otro","efectivo");
        if(method===null)return;const paymentMethod=method.trim().toLowerCase();
        if(!["efectivo","transferencia","tarjeta","otro"].includes(paymentMethod)){notify("Medio de pago no válido.");return;}
        try{await restaurantApi("/api/purchase-payments",{method:"POST",body:JSON.stringify({restaurantId:activeRestaurantId,purchaseId:button.dataset.purchasePay,idempotencyKey:"supplier-pay-"+Date.now()+"-"+Math.random().toString(36).slice(2,10),paymentMethod,amountCop:amount})});notify("Abono registrado.");await renderPurchases();}
        catch(error){notify(error.message||"No se pudo registrar el abono.");}
      }));
    }catch(error){root.innerHTML='<section class="panel"><div class="auth-error" role="alert">'+escapeHtml(error.message||"No se pudieron consultar las compras.")+'</div><button class="button subtle" id="purchase-retry">Reintentar</button></section>';$("#purchase-retry").addEventListener("click",renderPurchases);}
  }
  function purchaseLineMarkup(inventory,index){
    return '<div class="purchase-line-row"><label>Insumo<select name="inventoryItemId" data-purchase-item required>'+inventory.map(i=>'<option value="'+escapeHtml(i.id)+'">'+escapeHtml(i.name)+' ('+escapeHtml(i.unit)+')</option>').join("")+'</select></label><label>Cantidad recibida<input name="quantity" type="number" min="0.001" max="1000000000" step="0.001" required value="1"></label><label>Costo por unidad (COP)<input name="unitCostCop" type="number" min="0" max="1000000000" step="1" required value="'+Number(inventory[0]?.unitCostCop||0)+'"></label><button class="button subtle" type="button" data-remove-purchase-line aria-label="Quitar insumo">Quitar</button></div>';
  }
  async function renderCashManagement(){
    const root=$("#module-cash");
    if(DEMO_MODE){
      root.innerHTML='<div class="notice"><span>ⓘ</span><p>La caja de la demostración usa datos ficticios y no registra cierres reales.</p></div><section class="panel"><div class="empty">Inicia sesión y conecta un restaurante para consultar la caja real.</div></section>';return;
    }
    if(!activeRestaurantId || !clerkInstance){
      root.innerHTML='<section class="panel"><div class="empty">Inicia sesión y conecta un restaurante para gestionar la caja.</div></section>';return;
    }
    if(!["owner","manager"].includes(activeRestaurantRole)){
      root.innerHTML='<section class="panel"><div class="empty">Los datos financieros y los cierres de caja son visibles solo para el propietario o encargado.</div></section>';return;
    }
    root.innerHTML='<section class="panel"><div class="empty">Consultando movimientos y cierres…</div></section>';
    try{
      const [financeData,closingData]=await Promise.all([
        restaurantApi("/api/finance?restaurantId="+encodeURIComponent(activeRestaurantId)),
        restaurantApi("/api/cash-close?restaurantId="+encodeURIComponent(activeRestaurantId))
      ]);
      const totals=financeData.totals||{};
      const closings=closingData.closings||[];
      const todayParts=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Bogota",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
      const today=todayParts.filter(part=>["year","month","day"].includes(part.type)).map(part=>part.value).join("-");
      const todayClosing=closings.find(item=>String(item.closingDate).slice(0,10)===today);
      const fmt=value=>money(Number(value)||0);
      root.innerHTML=
        '<div class="notice"><span>ⓘ</span><p><b>Control de caja · hora Colombia.</b> Los ingresos y egresos se agrupan por fecha local. Un cierre registrado bloquea nuevos movimientos retroactivos de esa jornada.</p></div>'+
        '<div class="stats-grid">'+moduleCard("INGRESOS DE HOY",fmt(totals.todayIncomeCop),"Todos los medios de pago")+moduleCard("EGRESOS DE HOY",fmt(totals.todayExpenseCop),"Todos los medios de pago")+moduleCard("RESULTADO DEL DÍA",fmt(Number(totals.todayIncomeCop||0)-Number(totals.todayExpenseCop||0)),"Ingresos menos egresos")+moduleCard("CIERRES REGISTRADOS",closings.length,"Historial reciente")+'</div>'+
        (todayClosing?'<section class="panel"><div class="panel-heading"><div><h3>Caja de hoy cerrada</h3><p>'+escapeHtml(today)+'</p></div><span class="status done">Cerrada</span></div><div class="stats-grid">'+moduleCard("EFECTIVO ESPERADO",fmt(todayClosing.expectedCashCop),"Según movimientos")+moduleCard("EFECTIVO CONTADO",fmt(todayClosing.countedCashCop),"Conteo registrado")+moduleCard("DIFERENCIA",fmt(todayClosing.cashDifferenceCop),"Contado menos esperado")+'</div><p class="muted small">No se puede volver a cerrar esta fecha ni añadir movimientos retroactivos.</p></section>':
        '<section class="panel"><div class="panel-heading"><div><h3>Cerrar caja de hoy</h3><p>Registra el efectivo inicial y el dinero contado al terminar el turno.</p></div></div><form id="cash-close-form" class="module-form"><label>Efectivo inicial (COP)<input name="openingCashCop" type="number" min="0" step="1" value="0" required></label><label>Efectivo contado (COP)<input name="countedCashCop" type="number" min="0" step="1" required></label><label>Notas (opcional)<input name="notes" maxlength="500" placeholder="Observaciones del cierre"></label><button class="button primary" type="submit">Calcular y cerrar caja</button></form><p class="muted small">El servidor calcula el efectivo esperado con ingresos y egresos en efectivo. El cierre es irreversible desde esta pantalla.</p></section>')+
        '<section class="panel"><div class="panel-heading"><div><h3>Historial de cierres</h3><p>Últimos cierres del restaurante</p></div><button class="button subtle" id="cash-refresh">Actualizar</button></div>'+
        (closings.length?'<div class="menu-admin-list">'+closings.map(item=>'<article class="menu-admin-row"><div class="menu-admin-main"><b>'+escapeHtml(String(item.closingDate).slice(0,10))+'</b><small>Esperado: '+fmt(item.expectedCashCop)+' · Contado: '+fmt(item.countedCashCop)+'</small><strong>Diferencia: '+fmt(item.cashDifferenceCop)+'</strong></div><span class="status '+(Number(item.cashDifferenceCop)===0?"done":"prep")+'">'+(Number(item.cashDifferenceCop)===0?"Cuadrada":"Revisar")+'</span></article>').join("")+'</div>':'<div class="empty">Todavía no hay cierres registrados.</div>')+'</section>';
      $("#cash-refresh").addEventListener("click",renderCashManagement);
      $("#cash-close-form")?.addEventListener("submit",async event=>{
        event.preventDefault();
        const form=new FormData(event.currentTarget);
        const openingCashCop=Number(form.get("openingCashCop")),countedCashCop=Number(form.get("countedCashCop"));
        if(!Number.isSafeInteger(openingCashCop)||openingCashCop<0||!Number.isSafeInteger(countedCashCop)||countedCashCop<0){notify("Introduce valores enteros válidos en COP.");return;}
        if(!window.confirm("El cierre de caja de hoy no se puede revertir. ¿Confirmas el efectivo contado de "+fmt(countedCashCop)+"?"))return;
        try{
          const result=await restaurantApi("/api/cash-close",{method:"POST",body:JSON.stringify({restaurantId:activeRestaurantId,openingCashCop,countedCashCop,notes:String(form.get("notes")||"").trim()})});
          const closing=result.closing;
          notify("Caja cerrada. Diferencia: "+fmt(closing.cashDifferenceCop)+".");
          await renderCashManagement();
        }catch(error){notify(error.message||"No se pudo cerrar la caja.");}
      });
    }catch(error){
      root.innerHTML='<section class="panel"><div class="auth-error" role="alert">'+escapeHtml(error.message||"No se pudo consultar la caja.")+'</div><button class="button subtle" id="cash-retry">Reintentar</button></section>';
      $("#cash-retry").addEventListener("click",renderCashManagement);
    }
  }
  async function renderPointOfSale(){
    const root=$("#module-pos");
    if(DEMO_MODE){
      root.innerHTML='<div class="notice"><span>ⓘ</span><p>El punto de venta real solo funciona con sesión autenticada y un restaurante conectado. La demostración no registra cobros ni modifica inventario.</p></div><section class="panel"><div class="empty">Conecta un restaurante para comenzar a registrar pedidos reales.</div></section>';
      return;
    }
    if(!activeRestaurantId || !clerkInstance){
      root.innerHTML='<section class="panel"><div class="empty">Inicia sesión y conecta un restaurante para usar el punto de venta.</div></section>';return;
    }
    root.innerHTML='<section class="panel"><div class="empty">Cargando productos y pedidos…</div></section>';
    try{
      const [menuData,orderData]=await Promise.all([
        restaurantApi("/api/menu?restaurantId="+encodeURIComponent(activeRestaurantId)),
        restaurantApi("/api/orders?restaurantId="+encodeURIComponent(activeRestaurantId))
      ]);
      const products=(menuData.items||[]).filter(item=>item.isActive);
      const orders=orderData.orders||[];
      const canPay=["owner","manager"].includes(activeRestaurantRole);
      root.innerHTML=
        '<div class="notice"><span>ⓘ</span><p><b>Ventas conectadas.</b> El servidor calcula los precios desde el menú; el navegador no puede alterar el total. Confirmar un pago completo activa la validación de receta e inventario.</p></div>'+
        '<section class="panel"><div class="panel-heading"><div><h3>Nuevo pedido</h3><p>Selecciona productos y cantidades</p></div></div>'+
        (products.length?'<form id="pos-order-form" class="module-form"><label>Cliente o mesa<input name="customer" maxlength="100" placeholder="Cliente mostrador"></label><div class="recipe-ingredients">'+products.map(item=>'<label class="recipe-ingredient"><span><b>'+escapeHtml(item.name)+'</b><small>'+money(Number(item.priceCop))+'</small></span><input type="number" min="0" max="1000" step="1" value="0" inputmode="numeric" aria-label="Cantidad de '+escapeHtml(item.name)+'" data-pos-product="'+escapeHtml(item.id)+'"></label>').join("")+'</div><button class="button primary" type="submit">Crear pedido</button></form>':'<div class="empty">No hay productos activos. Primero configura el menú.</div>')+
        '</section><section class="panel"><div class="panel-heading"><div><h3>Pedidos recientes</h3><p>'+orders.length+' pedidos consultados · datos del restaurante</p></div><button class="button subtle" id="pos-refresh">Actualizar</button></div>'+
        (orders.length?'<div class="order-list">'+orders.map(order=>{
          const amount=Number(order.amount)||0;
          const paymentStatus=order.paymentStatus||"pending";
          return '<article class="menu-admin-row"><div class="menu-admin-main"><b>'+escapeHtml(order.customer||"Cliente")+' · '+money(amount)+'</b><small>'+escapeHtml(order.items||"")+'</small><span class="status '+(paymentStatus==="paid"?"done":"prep")+'">'+(paymentStatus==="paid"?"Pagado":paymentStatus==="partial"?"Pago parcial":"Pendiente de pago")+'</span></div>'+
            (canPay && paymentStatus!=="paid"?'<button class="button primary" type="button" data-pos-pay="'+escapeHtml(order.id)+'" data-pos-amount="'+amount+'">Cobrar '+money(amount)+'</button>':'')+'</article>';
        }).join("")+'</div>':'<div class="empty">Todavía no hay pedidos registrados.</div>')+'</section>';
      $("#pos-refresh").addEventListener("click",renderPointOfSale);
      $("#pos-order-form")?.addEventListener("submit",async event=>{
        event.preventDefault();
        const form=event.currentTarget;
        const lines=[...form.querySelectorAll("[data-pos-product]")].map(input=>({menuItemId:input.dataset.posProduct,quantity:Number(input.value)})).filter(line=>line.quantity>0);
        if(!lines.length){notify("Selecciona al menos un producto.");return;}
        const customer=String(new FormData(form).get("customer")||"").trim()||"Cliente mostrador";
        try{
          const created=await restaurantApi("/api/orders",{method:"POST",body:JSON.stringify({restaurantId:activeRestaurantId,customer,idempotencyKey:crypto.randomUUID(),lines})});
          notify("Pedido creado. Total calculado por el servidor: "+money(Number(created.order.amount)));
          await renderPointOfSale();
        }catch(error){notify(error.message||"No se pudo crear el pedido.");}
      });
      root.querySelectorAll("[data-pos-pay]").forEach(button=>button.addEventListener("click",async()=>{
        if(!canPay){notify("Solo propietario o encargado puede confirmar pagos.");return;}
        const orderId=button.dataset.posPay, amountCop=Number(button.dataset.posAmount);
        const paymentMethod=window.prompt("Medio de pago: efectivo, transferencia, tarjeta u otro","efectivo");
        if(!paymentMethod)return;
        const method=paymentMethod.trim().toLowerCase();
        if(!["efectivo","transferencia","tarjeta","otro"].includes(method)){notify("Medio de pago no válido.");return;}
        if(!window.confirm("¿Confirmar el pago completo de "+money(amountCop)+"?"))return;
        try{
          await restaurantApi("/api/order-payment",{method:"POST",body:JSON.stringify({restaurantId:activeRestaurantId,orderId,idempotencyKey:crypto.randomUUID(),paymentMethod:method,amountCop})});
          notify("Pago confirmado. Inventario y finanzas actualizados por el servidor.");
          await renderPointOfSale();
        }catch(error){notify(error.message||"No se pudo confirmar el pago.");}
      }));
    }catch(error){
      root.innerHTML='<section class="panel"><div class="auth-error" role="alert">'+escapeHtml(error.message||"No se pudo cargar el punto de venta.")+'</div><button class="button subtle" id="pos-retry">Reintentar</button></section>';
      $("#pos-retry").addEventListener("click",renderPointOfSale);
    }
  }
  async function renderMenuManagement(){
    const root=$("#module-menu");
    if(DEMO_MODE){
      root.innerHTML='<div class="notice"><span>ⓘ</span><p>La demostración conserva sus datos ficticios. Para configurar el menú real de un restaurante, inicia sesión con una cuenta autorizada.</p></div><section class="panel"><div class="empty">El menú y las recetas reales estarán disponibles al conectar un restaurante.</div></section>';
      return;
    }
    if(!activeRestaurantId){
      root.innerHTML='<section class="panel"><div class="empty">Inicia sesión y registra o selecciona un restaurante para gestionar su menú.</div></section>';
      return;
    }
    if(menuLoading)return;
    menuLoading=true;
    root.innerHTML='<section class="panel"><div class="empty">Cargando menú, inventario y recetas…</div></section>';
    try{
      const [menuData,inventoryData,recipeData]=await Promise.all([
        restaurantApi("/api/menu?restaurantId="+encodeURIComponent(activeRestaurantId)),
        restaurantApi("/api/inventory?restaurantId="+encodeURIComponent(activeRestaurantId)),
        restaurantApi("/api/recipes?restaurantId="+encodeURIComponent(activeRestaurantId))
      ]);
      menuItemsLive=Array.isArray(menuData.items)?menuData.items:[];
      inventoryLive=Array.isArray(inventoryData.items)?inventoryData.items:[];
      recipesLive=Array.isArray(recipeData.recipes)?recipeData.recipes:[];
      const canManage=["owner","manager"].includes(activeRestaurantRole);
      const recipeByMenu=new Map(recipesLive.map(recipe=>[recipe.menuItemId,recipe]));
      root.innerHTML=
        '<div class="notice"><span>ⓘ</span><p><b>Menú del restaurante conectado.</b> Los precios se guardan en COP. Las recetas definen qué insumos se descontarán cuando el flujo de cobro habilitado complete un pedido.</p></div>'+
        (canManage?'<section class="panel"><div class="panel-heading"><div><h3>Agregar producto</h3><p>Solo propietario o encargado</p></div></div><form id="menu-create-form" class="module-form"><label>Nombre<input name="name" required minlength="2" maxlength="100" placeholder="Hamburguesa clásica"></label><label>Descripción<input name="description" maxlength="500" placeholder="Descripción breve (opcional)"></label><label>Precio (COP)<input name="priceCop" type="number" min="1" step="1" required placeholder="18000"></label><button class="button primary" type="submit">Guardar producto</button></form></section>':'')+
        '<section class="panel"><div class="panel-heading"><div><h3>Productos del menú</h3><p>'+menuItemsLive.length+' productos · '+inventoryLive.length+' insumos disponibles</p></div><button class="button subtle" id="menu-refresh">Actualizar</button></div>'+
        (menuItemsLive.length?'<div class="menu-admin-list">'+menuItemsLive.map(item=>{
          const recipe=recipeByMenu.get(item.id);
          const count=recipe&&Array.isArray(recipe.ingredients)?recipe.ingredients.length:0;
          return '<article class="menu-admin-row"><div class="menu-admin-main"><b>'+escapeHtml(item.name)+'</b><small>'+escapeHtml(item.description||"Sin descripción")+'</small><strong>'+money(Number(item.priceCop))+'</strong><span class="status '+(item.isActive?"done":"")+'">'+(item.isActive?"Activo":"Inactivo")+'</span></div>'+
            (canManage?'<button class="button subtle" type="button" data-recipe-menu="'+escapeHtml(item.id)+'">'+(count?"Editar receta":"Configurar receta")+' · '+count+' insumos</button>':'<small class="muted">Receta: '+count+' insumos</small>')+'</article>';
        }).join("")+'</div>':'<div class="empty">Todavía no hay productos. Agrega el primero para comenzar.</div>')+'</section>'+
        '<section class="panel" id="recipe-editor"><div class="panel-heading"><div><h3>Recetas e ingredientes</h3><p>Selecciona un producto para configurar su consumo por unidad.</p></div></div><div class="empty">'+(canManage?"Elige “Configurar receta” en un producto.":"Solo el propietario o encargado puede editar recetas.")+'</div></section>';
      $("#menu-refresh").addEventListener("click",renderMenuManagement);
      $("#menu-create-form")?.addEventListener("submit",async event=>{
        event.preventDefault();
        const form=new FormData(event.currentTarget);
        const payload={restaurantId:activeRestaurantId,name:String(form.get("name")).trim(),description:String(form.get("description")||""),priceCop:Number(form.get("priceCop")),isActive:true};
        try{
          await restaurantApi("/api/menu",{method:"POST",body:JSON.stringify(payload)});
          notify("Producto guardado en el menú.");
          await renderMenuManagement();
        }catch(error){notify(error.message||"No se pudo guardar el producto.");}
      });
      root.querySelectorAll("[data-recipe-menu]").forEach(button=>button.addEventListener("click",()=>renderRecipeEditor(button.dataset.recipeMenu)));
    }catch(error){
      root.innerHTML='<section class="panel"><div class="auth-error" role="alert">'+escapeHtml(error.message||"No se pudo cargar el menú.")+'</div><button class="button subtle" id="menu-retry">Reintentar</button></section>';
      $("#menu-retry").addEventListener("click",renderMenuManagement);
    }finally{menuLoading=false;}
  }
  function renderRecipeEditor(menuItemId){
    const root=$("#recipe-editor");
    const product=menuItemsLive.find(item=>item.id===menuItemId);
    if(!product)return;
    const existing=recipesLive.find(recipe=>recipe.menuItemId===menuItemId);
    const selected=new Map((existing?.ingredients||[]).map(item=>[item.inventoryItemId,String(item.quantityPerUnit)]));
    root.innerHTML='<div class="panel-heading"><div><h3>Receta · '+escapeHtml(product.name)+'</h3><p>Indica cuánto insumo se usa para preparar una unidad.</p></div></div>'+
      '<form id="recipe-form" class="recipe-form"><label>Instrucciones (opcional)<textarea name="instructions" maxlength="1000" rows="2">'+escapeHtml(existing?.instructions||"")+'</textarea></label>'+
      (inventoryLive.filter(item=>item.isActive).length?'<div class="recipe-ingredients">'+inventoryLive.filter(item=>item.isActive).map(item=>'<label class="recipe-ingredient"><span><b>'+escapeHtml(item.name)+'</b><small>'+escapeHtml(item.unit)+' · disponible: '+escapeHtml(item.quantity)+'</small></span><input type="number" min="0" step="0.001" inputmode="decimal" placeholder="0" aria-label="Cantidad de '+escapeHtml(item.name)+'" data-ingredient-id="'+escapeHtml(item.id)+'" value="'+escapeHtml(selected.get(item.id)||"")+'"></label>').join("")+'</div>':'<div class="empty">Primero debes registrar insumos en Inventario.</div>')+
      '<div class="modal-actions"><button class="button primary" type="submit">Guardar receta</button></div></form>';
    $("#recipe-form").addEventListener("submit",async event=>{
      event.preventDefault();
      const ingredients=[...event.currentTarget.querySelectorAll("[data-ingredient-id]")].filter(input=>input.value.trim()!=="").map(input=>({inventoryItemId:input.dataset.ingredientId,quantityPerUnit:Number(input.value)}));
      if(!ingredients.length || ingredients.some(item=>!Number.isFinite(item.quantityPerUnit)||item.quantityPerUnit<=0)){
        notify("Agrega al menos un insumo con una cantidad mayor que cero.");return;
      }
      const payload={restaurantId:activeRestaurantId,menuItemId, instructions:String(new FormData(event.currentTarget).get("instructions")||""),ingredients};
      try{
        await restaurantApi("/api/recipes",{method:"PUT",body:JSON.stringify(payload)});
        notify("Receta guardada correctamente.");
        await renderMenuManagement();
      }catch(error){notify(error.message||"No se pudo guardar la receta.");}
    });
  }

  function renderFinance(){
    const income=state.orders.filter(o=>o.status==="Entregado").reduce((s,o)=>s+o.amount,0);
    const expenses=financeExpenses.reduce((s,e)=>s+e.amount,0);
    $("#module-finance").innerHTML='<div class="notice"><span>ⓘ</span><p><b>ORVIA FINANCE · COP.</b> Cifras de ejemplo calculadas con los pedidos ficticios y gastos ilustrativos. No representa una cuenta bancaria ni dinero real.</p></div><div class="stats-grid">'+moduleCard("INGRESOS REGISTRADOS",money(income),"Pedidos entregados")+moduleCard("EGRESOS DE EJEMPLO",money(expenses),"Gastos ficticios")+moduleCard("RESULTADO ESTIMADO",money(income-expenses),"Ingresos menos gastos")+moduleCard("MOVIMIENTOS",state.orders.length+financeExpenses.length,"Ventas y gastos de muestra")+'</div><section class="panel"><div class="panel-heading"><div><h3>Movimientos financieros</h3><p>Registro ilustrativo en pesos colombianos</p></div></div><div class="order-table-wrap"><table class="order-table"><thead><tr><th>CONCEPTO</th><th>TIPO</th><th>VALOR</th></tr></thead><tbody>'+state.orders.filter(o=>o.status==="Entregado").map(o=>'<tr><td>Venta '+escapeHtml(o.id)+'</td><td>Ingreso</td><td>'+money(o.amount)+'</td></tr>').join("")+financeExpenses.map(e=>'<tr><td>'+e.name+'</td><td>Egreso</td><td>− '+money(e.amount)+'</td></tr>').join("")+'</tbody></table></div></section>';
  }
  async function renderInventory(){
    const root=$("#module-inventory");
    if(DEMO_MODE){
      root.innerHTML='<div class="notice"><span>ⓘ</span><p>Inventario de demostración: estos datos son ficticios y no afectan a Los Originales.</p></div><section class="panel"><div class="empty">Inicia sesión y conecta un restaurante para consultar o modificar existencias reales.</div></section>';
      return;
    }
    if(!activeRestaurantId || !clerkInstance){
      root.innerHTML='<section class="panel"><div class="empty">Inicia sesión y conecta un restaurante para gestionar el inventario.</div></section>';return;
    }
    root.innerHTML='<section class="panel"><div class="empty">Consultando existencias y movimientos…</div></section>';
    try{
      const data=await restaurantApi("/api/inventory?restaurantId="+encodeURIComponent(activeRestaurantId));
      const items=Array.isArray(data.items)?data.items:[];
      inventoryLive=items;
      const canManage=["owner","manager"].includes(activeRestaurantRole);
      const low=items.filter(item=>item.isActive && item.lowStock);
      const fmtQty=(value)=>Number(value).toLocaleString("es-CO",{maximumFractionDigits:3});
      root.innerHTML=
        '<div class="notice"><span>ⓘ</span><p><b>Inventario conectado.</b> Las compras aumentan existencias; el consumo y las mermas las reducen. Cada movimiento queda auditado. No se generan órdenes a proveedores automáticamente.</p></div>'+
        '<div class="stats-grid">'+moduleCard("INSUMOS REGISTRADOS",items.length,"En este restaurante")+moduleCard("STOCK BAJO",low.length,"En o por debajo del mínimo")+moduleCard("INSUMOS ACTIVOS",items.filter(x=>x.isActive).length,"Disponibles para recetas")+'</div>'+
        (canManage?'<section class="panel"><div class="panel-heading"><div><h3>Registrar insumo</h3><p>Define unidad, mínimo y saldo inicial.</p></div></div><form id="inventory-create-form" class="module-form"><label>Nombre<input name="name" required minlength="2" maxlength="100" placeholder="Carne de res"></label><label>Unidad<select name="unit"><option value="unidad">Unidad</option><option value="g">Gramos</option><option value="kg">Kilogramos</option><option value="ml">Mililitros</option><option value="l">Litros</option><option value="porcion">Porción</option></select></label><label>Stock inicial<input name="openingQuantity" type="number" min="0" step="0.001" value="0" required></label><label>Stock mínimo<input name="minimumQuantity" type="number" min="0" step="0.001" value="0" required></label><label>Costo unitario (COP)<input name="unitCostCop" type="number" min="0" step="1" value="0" required></label><button class="button primary" type="submit">Guardar insumo</button></form></section>':'')+
        '<section class="panel"><div class="panel-heading"><div><h3>Existencias</h3><p>'+low.length+' insumos requieren revisión de reposición.</p></div><button class="button subtle" id="inventory-refresh">Actualizar</button></div>'+
        (items.length?'<div class="menu-admin-list">'+items.map(item=>'<article class="menu-admin-row"><div class="menu-admin-main"><b>'+escapeHtml(item.name)+'</b><small>'+fmtQty(item.quantity)+' '+escapeHtml(item.unit)+' · mínimo '+fmtQty(item.minimumQuantity)+' '+escapeHtml(item.unit)+'</small><strong>'+(item.unitCostCop==null?'Costo reservado':money(Number(item.unitCostCop))+' por '+escapeHtml(item.unit))+'</strong></div><span class="status '+(!item.isActive?'':item.lowStock?'prep':'done')+'">'+(!item.isActive?'Inactivo':item.lowStock?'Stock bajo':'Disponible')+'</span>'+(canManage&&item.isActive?'<button class="button subtle" type="button" data-stock-item="'+escapeHtml(item.id)+'">Registrar movimiento</button>':'')+'</article>').join("")+'</div>':'<div class="empty">Aún no hay insumos registrados. Agrega el primero arriba.</div>')+'</section>'+
        '<section class="panel" id="inventory-movement-editor"><div class="panel-heading"><div><h3>Movimientos de inventario</h3><p>Registra compras, consumo operativo o mermas.</p></div></div><div class="empty">'+(canManage?'Selecciona “Registrar movimiento” junto a un insumo.':'El personal puede consultar existencias; solo propietario o encargado registra movimientos.')+'</div></section>';
      $("#inventory-refresh").addEventListener("click",renderInventory);
      $("#inventory-create-form")?.addEventListener("submit",async event=>{
        event.preventDefault();
        const form=new FormData(event.currentTarget);
        const payload={restaurantId:activeRestaurantId,name:String(form.get("name")).trim(),unit:String(form.get("unit")),openingQuantity:Number(form.get("openingQuantity")),minimumQuantity:Number(form.get("minimumQuantity")),unitCostCop:Number(form.get("unitCostCop"))};
        if(!Number.isFinite(payload.openingQuantity)||payload.openingQuantity<0||!Number.isFinite(payload.minimumQuantity)||payload.minimumQuantity<0||!Number.isSafeInteger(payload.unitCostCop)||payload.unitCostCop<0){notify("Revisa las cantidades y el costo.");return;}
        try{await restaurantApi("/api/inventory",{method:"POST",body:JSON.stringify(payload)});notify("Insumo registrado.");await renderInventory();}
        catch(error){notify(error.message||"No se pudo guardar el insumo.");}
      });
      root.querySelectorAll("[data-stock-item]").forEach(button=>button.addEventListener("click",()=>{
        const item=items.find(x=>x.id===button.dataset.stockItem);if(!item)return;
        const editor=$("#inventory-movement-editor");
        editor.innerHTML='<div class="panel-heading"><div><h3>Movimiento · '+escapeHtml(item.name)+'</h3><p>Disponible: '+fmtQty(item.quantity)+' '+escapeHtml(item.unit)+'</p></div></div><form id="inventory-movement-form" class="module-form"><label>Tipo<select name="movementType"><option value="purchase">Compra / entrada</option><option value="consumption">Consumo / salida</option><option value="waste">Merma</option></select></label><label>Cantidad<input name="quantity" type="number" min="0.001" step="0.001" max="1000000000" required></label><label>Costo unitario (COP, opcional)<input name="unitCostCop" type="number" min="0" step="1"></label><label>Nota<input name="note" maxlength="500" placeholder="Factura, motivo o referencia"></label><button class="button primary" type="submit">Guardar movimiento</button></form>';
        $("#inventory-movement-form").addEventListener("submit",async event=>{
          event.preventDefault();const form=new FormData(event.currentTarget);
          const quantity=Number(form.get("quantity")),movementType=String(form.get("movementType")),rawCost=String(form.get("unitCostCop")||"");
          if(!Number.isFinite(quantity)||quantity<=0){notify("La cantidad debe ser mayor que cero.");return;}
          const payload={restaurantId:activeRestaurantId,itemId:item.id,movementType,quantity,note:String(form.get("note")||"").trim()};
          if(rawCost!==""){payload.unitCostCop=Number(rawCost);if(!Number.isSafeInteger(payload.unitCostCop)||payload.unitCostCop<0){notify("El costo debe ser un valor entero en COP.");return;}}
          try{await restaurantApi("/api/inventory-movements",{method:"POST",body:JSON.stringify(payload)});notify("Movimiento registrado y auditado.");await renderInventory();}
          catch(error){notify(error.message||"No se pudo registrar el movimiento.");}
        });
        editor.scrollIntoView({behavior:"smooth",block:"center"});
      }));
    }catch(error){
      root.innerHTML='<section class="panel"><div class="auth-error" role="alert">'+escapeHtml(error.message||"No se pudo consultar el inventario.")+'</div><button class="button subtle" id="inventory-retry">Reintentar</button></section>';
      $("#inventory-retry").addEventListener("click",renderInventory);
    }
  }
  async function renderOperationalAlerts(){
    const root=$("#module-alerts");
    if(DEMO_MODE){
      root.innerHTML='<div class="notice"><span>ⓘ</span><p>Esta demostración utiliza datos ficticios. Las alertas reales de Los Originales aparecerán al iniciar sesión y conectar su espacio de restaurante.</p></div><section class="panel"><div class="empty">Centro de alertas listo para conectarse al sistema operativo.</div></section>';
      return;
    }
    if(!activeRestaurantId || !clerkInstance){
      root.innerHTML='<section class="panel"><div class="empty">Inicia sesión y conecta un restaurante para consultar sus alertas.</div></section>';
      return;
    }
    root.innerHTML='<section class="panel"><div class="empty">Consultando alertas del restaurante…</div></section>';
    try{
      const token=await clerkInstance.getToken();
      const response=await fetch("/api/alerts?restaurantId="+encodeURIComponent(activeRestaurantId),{headers:{Authorization:"Bearer "+token,Accept:"application/json"},cache:"no-store"});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error || "No se pudieron cargar las alertas.");
      const alerts=Array.isArray(data.alerts)?data.alerts:[];
      const openAlerts=alerts.filter(a=>a.status!=="resolved");
      const critical=openAlerts.filter(a=>a.severity==="critical").length;
      const warning=openAlerts.filter(a=>a.severity==="warning").length;
      const acknowledged=openAlerts.filter(a=>a.status==="acknowledged").length;
      const canManage=["owner","manager"].includes(activeRestaurantRole);
      const areaName=(type)=>({inventory_item:"Inventario",cash_closing:"Caja",supplier_purchase:"Proveedores",order:"Pedidos"}[type]||"Operación");
      const priorityMarkup=openAlerts.slice(0,3).map(a=>'<article class="alert-row"><div class="alert-main"><div class="alert-meta"><span class="status '+(a.severity==="critical"?"prep":"")+'">'+escapeHtml(a.severity==="critical"?"Prioridad crítica":"Revisión necesaria")+'</span><span class="alert-status">'+escapeHtml(areaName(a.entityType))+'</span></div><b>'+escapeHtml(a.title)+'</b><p>'+escapeHtml(a.message)+'</p></div></article>').join("");
      const roleNote=canManage
        ?"LUCY coordina la vista general y DARI ordena los asuntos por gravedad y antigüedad. La priorización usa reglas verificables; no ejecuta cambios por sí sola."
        :"Vista de personal: solo muestra alertas operativas autorizadas. La información de caja y cuentas por pagar permanece reservada.";
      root.innerHTML='<div class="section-heading"><div><h2>Centro de supervisión</h2><p>Vista priorizada de la operación del restaurante.</p></div><button class="button primary" id="alerts-evaluate">Evaluar ahora</button></div>'+
        '<section class="panel supervisor-panel"><div class="panel-heading"><div><h3>LUCY · Coordinación / DARI · Supervisión</h3><p>'+escapeHtml(roleNote)+'</p></div><span class="agent-state">'+(canManage?"Vista de dirección":"Vista de personal")+'</span></div>'+
        '<div class="stats-grid">'+moduleCard("PENDIENTES",openAlerts.length,"Alertas sin resolver")+moduleCard("CRÍTICAS",critical,"Atender primero")+moduleCard("ADVERTENCIAS",warning,"Requieren seguimiento")+moduleCard("RECONOCIDAS",acknowledged,"En proceso de atención")+'</div>'+
        '<div class="panel-heading" style="margin-top:18px"><div><h3>Prioridades sugeridas</h3><p>Hasta tres asuntos con mayor urgencia.</p></div></div>'+
        '<div class="alert-list">'+(priorityMarkup||'<div class="empty">No hay asuntos pendientes. La operación no presenta alertas abiertas en esta consulta.</div>')+'</div>'+
        '<div class="lucy-report-actions"><button class="button primary" id="lucy-report-button">Solicitar informe a LUCY</button><span class="muted small">Análisis bajo demanda · no realiza cambios</span></div>'+
        '<div id="lucy-report-result" class="lucy-report-result" aria-live="polite" hidden></div></section>'+
        (canManage?'<section class="panel decision-history-panel"><div class="panel-heading"><div><h3>Historial de decisiones</h3><p>Recomendaciones, decisiones del responsable y resultados anotados.</p></div><button class="text-button" id="decision-history-refresh">Actualizar</button></div><div id="decision-history-list" class="decision-history-list"><div class="empty">Cargando historial…</div></div><form id="decision-history-form" class="module-form decision-history-form"><input type="hidden" name="sourceEventId"><label>Recomendación o asunto<input name="title" required minlength="3" maxlength="180" placeholder="Ej. Revisar el mínimo de inventario"></label><label>Agente<select name="agentId">'+agents.map(a=>'<option value="'+escapeHtml(a[3])+'">'+escapeHtml(a[0])+'</option>').join('')+'</select></label><label>Decisión<select name="decision"><option value="accepted">Aceptada para revisión</option><option value="rejected">Rechazada</option><option value="result_recorded">Registrar resultado observado</option></select></label><label>Nota o resultado<textarea name="note" rows="2" maxlength="1000" placeholder="Motivo de la decisión o resultado observado"></textarea></label><button class="button primary" type="submit">Guardar en el historial</button></form><p class="muted small">El registro no ejecuta cambios. “Aceptada” significa que el responsable la aprobó para gestionarla; el resultado se registra manualmente y no se verifica automáticamente.</p></section>':'')+
        '<section class="panel"><div class="panel-heading"><div><h3>Bandeja de alertas</h3><p>'+(canManage?"Reconocer y resolver alertas deja un registro auditable.":"El personal puede consultar; solo propietario o encargado puede actualizar alertas.")+'</p></div><button class="text-button" id="alerts-refresh">Actualizar</button></div><div class="alert-list">'+(alerts.length?alerts.map(a=>'<article class="alert-row"><div class="alert-main"><div class="alert-meta"><span class="status '+(a.severity==="critical"?"prep":a.status==="resolved"?"done":"")+'">'+escapeHtml(a.severity==="critical"?"Crítica":a.severity==="warning"?"Advertencia":"Información")+'</span><span class="alert-status">'+escapeHtml(a.status==="resolved"?"Resuelta":a.status==="acknowledged"?"Reconocida":"Abierta")+'</span></div><b>'+escapeHtml(a.title)+'</b><p>'+escapeHtml(a.message)+'</p><small>Detectada: '+(a.detectedAt?new Date(a.detectedAt).toLocaleString("es-CO"):"—")+'</small></div><div class="alert-actions">'+(canManage&&a.status==="open"?'<button class="button subtle" data-alert-action="acknowledge" data-alert-id="'+escapeHtml(a.id)+'">Reconocer</button>':'')+(canManage&&a.status!=="resolved"?'<button class="button primary" data-alert-action="resolve" data-alert-id="'+escapeHtml(a.id)+'">Resolver</button>':'')+'</div></article>').join(""):'<div class="empty">No hay alertas registradas. Puedes ejecutar una evaluación.</div>')+'</div></section>';
      $("#alerts-evaluate").addEventListener("click",()=>evaluateOperationalAlerts());
      $("#lucy-report-button").addEventListener("click",requestLucyOperationalReport);
      if(canManage){
        $("#decision-history-refresh").addEventListener("click",loadDecisionHistory);
        $("#decision-history-form").addEventListener("submit",saveDecisionHistoryEntry);
        loadDecisionHistory();
      }
      $("#alerts-refresh").addEventListener("click",()=>renderOperationalAlerts());
      root.querySelectorAll("[data-alert-action]").forEach(button=>button.addEventListener("click",()=>updateOperationalAlert(button.dataset.alertId,button.dataset.alertAction)));
    }catch(error){
      root.innerHTML='<section class="panel"><div class="auth-error" role="alert">'+escapeHtml(error.message||"No se pudieron consultar las alertas.")+'</div></section>';
    }
  }
  async function loadDecisionHistory(){
    const list=$("#decision-history-list");
    if(!list)return;
    list.innerHTML='<div class="empty">Actualizando historial…</div>';
    try{
      const data=await restaurantApi("/api/decision-history?restaurantId="+encodeURIComponent(activeRestaurantId));
      const entries=Array.isArray(data.entries)?data.entries:[];
      const labels={"recommendation.generated":"Recomendación generada","decision.accepted":"Aceptada para revisión","decision.rejected":"Rechazada","decision.result_recorded":"Resultado anotado"};
      list.innerHTML=entries.length?entries.map(entry=>{
        const detail=entry.detail||{};
        const recommendation=entry.eventType==="recommendation.generated";
        const agent=agents.find(item=>item[3]===detail.agentId);
        return '<article class="decision-history-item"><div class="decision-history-copy"><div class="alert-meta"><span class="status '+(recommendation?'':'done')+'">'+escapeHtml(labels[entry.eventType]||"Registro")+'</span><span class="alert-status">'+escapeHtml(agent?agent[0]:String(detail.agentId||"ORVIA"))+'</span></div><b>'+escapeHtml(detail.title||"Sin título")+'</b>'+(detail.summary?'<p>'+escapeHtml(detail.summary)+'</p>':'')+(detail.note?'<p>'+escapeHtml(detail.note)+'</p>':'')+'<small>'+ (entry.createdAt?new Date(entry.createdAt).toLocaleString("es-CO"):"Fecha no disponible")+'</small></div>'+(recommendation?'<button class="button subtle" type="button" data-use-recommendation="'+escapeHtml(entry.id)+'" data-rec-title="'+escapeHtml(detail.title||"")+'" data-rec-agent="'+escapeHtml(detail.agentId||"lucy")+'">Registrar decisión</button>':'')+'</article>';
      }).join(""):'<div class="empty">Todavía no hay recomendaciones ni decisiones registradas.</div>';
      list.querySelectorAll("[data-use-recommendation]").forEach(button=>button.addEventListener("click",()=>{
        const form=$("#decision-history-form");
        form.elements.sourceEventId.value=button.dataset.useRecommendation;
        form.elements.title.value=button.dataset.recTitle||"";
        form.elements.agentId.value=button.dataset.recAgent||"lucy";
        form.elements.decision.value="accepted";
        form.scrollIntoView({behavior:"smooth",block:"center"});
      }));
    }catch(error){list.innerHTML='<div class="auth-error" role="alert">'+escapeHtml(error.message||"No se pudo cargar el historial.")+'</div>';}
  }
  async function saveDecisionHistoryEntry(event){
    event.preventDefault();
    const form=event.currentTarget;
    const values=new FormData(form);
    const payload={restaurantId:activeRestaurantId,title:String(values.get("title")||"").trim(),agentId:String(values.get("agentId")||"lucy"),decision:String(values.get("decision")||"accepted"),note:String(values.get("note")||"").trim(),sourceEventId:String(values.get("sourceEventId")||"")||undefined};
    if(payload.decision==="result_recorded"&&!payload.note){notify("Describe el resultado observado antes de guardarlo.");return;}
    const submit=form.querySelector('button[type="submit"]');
    submit.disabled=true;
    try{
      await restaurantApi("/api/decision-history",{method:"POST",body:JSON.stringify(payload)});
      notify("Registro guardado. No se ejecutó ninguna acción operativa.");
      form.reset();
      await loadDecisionHistory();
    }catch(error){notify(error.message||"No se pudo guardar la decisión.");}
    finally{submit.disabled=false;}
  }
  async function requestLucyOperationalReport(){
    const button=$("#lucy-report-button");
    const result=$("#lucy-report-result");
    if(!button||!result||!activeRestaurantId||!clerkInstance)return;
    button.disabled=true;
    button.textContent="LUCY está analizando…";
    result.hidden=false;
    result.className="lucy-report-result";
    result.textContent="Revisando las alertas autorizadas del restaurante. Esto puede tardar unos segundos.";
    try{
      const data=await restaurantApi("/api/agents",{method:"POST",body:JSON.stringify({
        restaurantId:activeRestaurantId,
        agentId:"lucy",
        message:"Prepara un informe operativo breve en español usando exclusivamente las alertas abiertas que recibes en el contexto autorizado. Organiza la respuesta así: 1) situación general; 2) prioridades en orden, explicando por qué; 3) qué debería revisar primero el responsable; 4) datos que faltan o límites del análisis. Distingue hechos de recomendaciones. Si no hay alertas, dilo claramente. No inventes cifras, no supongas causas y no ejecutes ni declares acciones realizadas. Toda acción sensible requiere aprobación humana."
      })});
      result.textContent=data.answer||"LUCY no devolvió un informe.";
      result.className="lucy-report-result completed";
    }catch(error){
      result.textContent=error.message||"No se pudo solicitar el informe de LUCY.";
      result.className="lucy-report-result failed";
    }finally{
      button.disabled=false;
      button.textContent="Solicitar nuevo informe a LUCY";
    }
  }
  async function evaluateOperationalAlerts(){
    if(DEMO_MODE || !activeRestaurantId || !clerkInstance){notify("Conecta un restaurante con sesión iniciada para evaluar alertas.");return;}
    try{
      const token=await clerkInstance.getToken();
      const response=await fetch("/api/alerts",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({restaurantId:activeRestaurantId})});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||"No se pudieron evaluar las alertas.");
      notify("Evaluación completada. Alertas revisadas: "+(data.alerts?.length||0)+".");
      await renderOperationalAlerts();
    }catch(error){notify(error.message||"No se pudo completar la evaluación.");}
  }
  async function updateOperationalAlert(alertId,action){
    if(!activeRestaurantId || !clerkInstance)return;
    try{
      const token=await clerkInstance.getToken();
      const response=await fetch("/api/alerts",{method:"PATCH",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({restaurantId:activeRestaurantId,alertId,action})});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||"No se pudo actualizar la alerta.");
      notify(action==="resolve"?"Alerta resuelta y registrada.":"Alerta reconocida y registrada.");
      await renderOperationalAlerts();
    }catch(error){notify(error.message||"No se pudo actualizar la alerta.");}
  }
  function renderMarketing(){
    $("#module-marketing").innerHTML='<div class="notice"><span>ⓘ</span><p>XEL prepara campañas de ejemplo. No se publica contenido ni se contactan clientes reales.</p></div><section class="panel"><div class="panel-heading"><div><h3>Campañas de marketing</h3><p>Ideas y estado de cada campaña</p></div><button class="button primary" id="marketing-launch">Activar campaña demo</button></div><div class="order-list">'+campaigns.map((c,i)=>'<div class="order-row"><div><b>'+escapeHtml(c.name)+'</b><small>'+escapeHtml(c.channel)+' · Presupuesto ilustrativo: '+money(c.budget)+'</small></div><div class="order-right"><strong>'+c.status+'</strong><small>'+c.reach+' alcance simulado</small></div></div>').join("")+'</div></section><div class="content-grid"><section class="panel"><h3>Oportunidad detectada</h3><p class="muted small">Promocionar un combo de hamburguesa y limonada en horas de menor demanda, midiendo pedidos antes y después.</p></section><section class="panel"><h3>Recomendación de XEL</h3><p class="muted small">Probar una campaña pequeña, comparar resultados y ajustar el presupuesto según el rendimiento.</p></section></div>';
    $("#marketing-launch").addEventListener("click",()=>{campaigns[0].status="Activa · demo";campaigns[0].reach=240;record("XEL · Campaña activada en demostración","Combo Bahía · alcance ficticio de 240 personas.");pulseAgent("xel","Activó la campaña Combo Bahía en modo demo");renderMarketing();notify("Campaña de demostración activada.");});
  }
  function renderSimpleModule(id){
    const data={
      customers:['Directorio de clientes',customers.map((n,i)=>({a:n,b:"Cliente de ejemplo · "+(i+1)+" visitas",c:"Activo"}))],
      purchases:['Abastecimiento y proveedores',[{a:"Distribuidora Bahía",b:"Ingredientes y frescos",c:"Proveedor demo"},{a:"Bebidas del Caribe",b:"Bebidas",c:"Proveedor demo"},{a:"Empaques Costa",b:"Empaques",c:"Proveedor demo"}]],
      staff:['Equipo del restaurante',[{a:"María · Cocina",b:"Turno de mañana",c:"Programado"},{a:"Carlos · Servicio",b:"Turno de tarde",c:"Programado"},{a:"Elena · Caja",b:"Turno de tarde",c:"Programado"}]],
      restaurant:['Salón y mesas',[{a:"Mesa 1",b:"En servicio",c:"Ocupada"},{a:"Mesa 2",b:"Disponible",c:"Libre"},{a:"Mesa 3",b:"Disponible",c:"Libre"},{a:"Mesa 4",b:"En servicio",c:"Ocupada"},{a:"Mesa 5",b:"Preparando cuenta",c:"Atención"}]],
      analytics:['Indicadores de operación',[{a:"Producto destacado",b:"Hamburguesa clásica",c:"Más solicitado en demo"},{a:"Franja activa",b:"12:00–14:00",c:"Mayor movimiento de ejemplo"},{a:"Ticket promedio",b:money(state.orders.length?Math.round(state.orders.reduce((s,o)=>s+o.amount,0)/state.orders.length):0),c:"Calculado sobre pedidos"}]],
      settings:['Preferencias de la maqueta',[{a:"Idioma",b:"Español",c:"Activo"},{a:"Moneda",b:"Peso colombiano (COP)",c:"Demostración"},{a:"Restaurante",b:"Bistró Bahía Azul",c:"Ficticio"},{a:"Modo de datos",b:"Local y simulado",c:"Activo"},{a:"Conector con tu software personal",b:"Espacio reservado para API / webhook seguro",c:"Pendiente de integración"}]]
    };
    const [title,rows]=data[id];
    $("#module-"+id).innerHTML='<section class="panel"><div class="panel-heading"><div><h3>'+title+'</h3><p>Datos ficticios para recorrer el módulo</p></div></div><div class="order-list">'+rows.map(r=>'<div class="order-row"><div><b>'+escapeHtml(r.a)+'</b><small>'+escapeHtml(r.b)+'</small></div><div class="order-right"><span class="status">'+escapeHtml(r.c)+'</span></div></div>').join("")+'</div></section>';
  }
  function pulseAgent(id,task){
    const item=agentRuntime[id];if(!item)return;
    item.status="Trabajando";item.task=task;item.runs++;
    record(agents.find(a=>a[3]===id)[0]+" · tarea iniciada",task+" · simulación");
    renderAgents();
    setTimeout(()=>{item.status="En espera";item.task="Última tarea: "+task;renderAgents();},1500);
  }
  function renderLiveAgents(){
    const live=$("#agent-live-feed");
    if(live)live.innerHTML=agentSequence.map(id=>{const a=agents.find(x=>x[3]===id),r=agentRuntime[id];return '<div class="activity-item"><i class="activity-dot '+(r.status==="Trabajando"?"live-dot":"")+'"></i><div><b>'+a[0]+' · '+r.status+'</b><p>'+escapeHtml(r.task)+' · '+r.runs+' tareas demo</p></div></div>';}).join("");
  }
  const baseRenderAgents=renderAgents;
  renderAgents=function(){
    $("#agents-grid").innerHTML=agents.map((agent,i)=>{const r=agentRuntime[agent[3]];return '<article class="agent-card '+(r.status==="Trabajando"?"agent-working":"")+'"><div class="agent-top"><div class="agent-icon">'+String(i+1).padStart(2,"0")+'</div><span class="agent-state '+(r.status==="Trabajando"?"agent-state-live":"")+'">'+r.status+'</span></div><h3>'+escapeHtml(agent[0])+'</h3><b class="agent-role">'+escapeHtml(agent[1])+'</b><p>'+escapeHtml(agent[2])+'</p><small>'+escapeHtml(r.task)+'</small><button class="text-button agent-ask" type="button" data-agent-id="'+escapeHtml(agent[3])+'">Consultar agente →</button></article>';}).join("");
    renderLiveAgents();
  };
  function buildLivePanel(){
    const section=$("#view-agents");
    const panel=document.createElement("section");panel.className="panel agent-live-panel";
    panel.innerHTML='<div class="panel-heading"><div><h3>Centro de autonomía</h3><p id="autopilot-status">Restaurante en espera · simulación local</p></div><div class="panel-actions"><button class="button subtle" id="run-agent-cycle">Ciclo de agentes</button><button class="button primary" id="toggle-autopilot">Iniciar autopiloto</button></div></div><div id="agent-live-feed" class="activity-list"></div>';
    section.append(panel);
    $("#run-agent-cycle").addEventListener("click",runAgentCycle);
    $("#toggle-autopilot").addEventListener("click",()=>autopilotStarted?stopDemoAutopilot():startDemoAutopilot());
  }
  function runAgentCycle(){
    const tasks=["Coordina el turno y distribuye tareas","Calcula el resumen financiero ilustrativo","Comprueba ingredientes y alertas de stock","Revisa pedidos y tiempos de preparación","Prepara una propuesta de promoción","Clasifica una consulta de cliente ficticia","Analiza productos y horarios populares","Comprueba el estado técnico de la maqueta","Supervisa resultados y señala aprobaciones necesarias","Audita respuestas y resultados de los agentes","Analiza oportunidades de crecimiento del restaurante"];
    agentSequence.forEach((id,i)=>setTimeout(()=>pulseAgent(id,tasks[i]),i*260));
    record("LUCY · Ciclo de equipo iniciado","Once agentes recorren tareas demostrativas en secuencia.");
    notify("Ciclo de demostración de once agentes iniciado.");
  }
  function consumeDemoIngredients(order){
    const text=String(order.items||"").toLowerCase();
    if(text.includes("hamburguesa")){
      const bread=inventoryItems.find(x=>x.name==="Pan de hamburguesa");
      const beef=inventoryItems.find(x=>x.name==="Carne de res");
      if(bread) bread.qty=Math.max(0,bread.qty-1);
      if(beef) beef.qty=Math.max(0,beef.qty-0.2);
    }
    if(text.includes("pizza")){
      const cheese=inventoryItems.find(x=>x.name==="Queso mozzarella");
      if(cheese) cheese.qty=Math.max(0,cheese.qty-0.25);
    }
    if(text.includes("limonada")||text.includes("limón")){
      const lemon=inventoryItems.find(x=>x.name==="Limón");
      if(lemon) lemon.qty=Math.max(0,lemon.qty-0.15);
    }
    renderInventory();
  }
  function advanceDemoKitchen(){
    if(!autopilotStarted) return;
    const order=state.orders.filter(o=>["Nuevo","Preparando","Listo"].includes(o.status)).sort((a,b)=>a.createdAt.localeCompare(b.createdAt))[0];
    if(!order) return;
    const previous=order.status;
    if(previous==="Nuevo"){
      order.status="Preparando";
      consumeDemoIngredients(order);
      pulseAgent("kike","KIKE envió el pedido #"+order.id+" a preparación");
      pulseAgent("jote","JOTE actualizó consumo ficticio de ingredientes");
      record("Cocina · pedido #"+order.id+" en preparación",order.items+" · ingredientes de demostración descontados");
    }else if(previous==="Preparando"){
      order.status="Listo";
      pulseAgent("kike","KIKE confirmó que el pedido #"+order.id+" está listo");
      record("Cocina · pedido #"+order.id+" listo","Preparación de demostración finalizada");
    }else{
      order.status="Entregado";
      pulseAgent("nani","NANI registró la entrega del pedido #"+order.id);
      pulseAgent("luz","LUZ actualizó las ventas ilustrativas");
      record("Servicio · pedido #"+order.id+" entregado","Venta ficticia registrada: "+money(order.amount));
    }
    persist();
    renderAll();
    renderFinance();
    renderMarketing();
  }
  function createAutopilotOrder(){
    const examples=[
      ["Mesa 3","Hamburguesa clásica · limonada",42000],
      ["Camila R.","Pizza personal · gaseosa",39000],
      ["Mesa 6","Hamburguesa BBQ · papas",46000],
      ["Daniel G.","Pasta Alfredo · limonada",44000]
    ];
    const sample=examples[autopilotSequence%examples.length];
    const id="AUTO-"+String(autopilotSequence++).padStart(3,"0");
    const order={id,customer:sample[0],items:sample[1],amount:sample[2],status:"Nuevo",date:todayKey(),createdAt:new Date().toISOString(),demoAutopilot:true};
    state.orders.push(order);
    persist();
    record("NANI · nuevo pedido recibido","#"+id+" · "+sample[0]+" · "+money(sample[2])+" · enviado a KIKE");
    pulseAgent("nani","Registró el pedido ficticio #"+id);
    pulseAgent("lucy","Coordinó el nuevo pedido #"+id);
    renderAll();
  }
  function startDemoAutopilot(){
    if(autopilotStarted) return;
    autopilotStarted=true;
    $("#autopilot-status").textContent="Autopiloto activo · pedidos, cocina e inventario simulados";
    $("#toggle-autopilot").textContent="Pausar autopiloto";
    record("LUCY · autopiloto iniciado","ORVIA coordina pedidos ficticios, preparación, inventario y entrega en modo demostración.");
    createAutopilotOrder();
    advanceDemoKitchen();
    autopilotStepTimer=setInterval(advanceDemoKitchen,4500);
    autopilotOrderTimer=setInterval(createAutopilotOrder,18000);
    notify("Autopiloto del restaurante iniciado. Todo ocurre con datos ficticios.");
  }
  function stopDemoAutopilot(){
    autopilotStarted=false;
    clearInterval(autopilotStepTimer);
    clearInterval(autopilotOrderTimer);
    autopilotStepTimer=null;
    autopilotOrderTimer=null;
    $("#autopilot-status").textContent="Autopiloto pausado · puedes reanudarlo cuando quieras";
    $("#toggle-autopilot").textContent="Reanudar autopiloto";
    record("LUCY · autopiloto pausado","La simulación dejó de crear pedidos y avanzar la cocina.");
    notify("Autopiloto pausado.");
  }
  function renderExtraModules(){
    renderFinance();renderInventory();renderMarketing();
    ["customers","purchases","staff","restaurant","analytics","settings"].forEach(renderSimpleModule);
  }
  const previousAgentReply=demoAgentReply;
  demoAgentReply=function(id,message){pulseAgent(id,"Respondió una consulta individual");return previousAgentReply(id,message);};
  const previousTeamReply=demoTeamReply;
  demoTeamReply=function(message){runAgentCycle();return previousTeamReply(message);};
  const originalShowView=showView;
  showView=function(name){
    originalShowView(name);
    $("#breadcrumb").textContent=moduleNames[name]||({overview:"Resumen",orders:"Pedidos",agents:"Centro de agentes",activity:"Registro de actividad"})[name]||"Resumen";
    if(name==="menu")renderMenuManagement();
    if(name==="pos")renderPointOfSale();
    if(name==="finance")renderFinance();
    if(name==="inventory")renderInventory();
    if(name==="alerts")renderOperationalAlerts();
    if(name==="marketing")renderMarketing();
    if(["customers","purchases","staff","restaurant","analytics","settings"].includes(name))renderSimpleModule(name);
  };
  buildLivePanel();
  renderExtraModules();
  const originalEnterDemo=enterDemoMode;
  enterDemoMode=function(){originalEnterDemo();runAgentCycle();startDemoAutopilot();};
  setInterval(()=>{pulseIndex=(pulseIndex+1)%agentSequence.length;const id=agentSequence[pulseIndex];if(agentRuntime[id].status!=="Trabajando"){agentRuntime[id].status="Trabajando";agentRuntime[id].task="Revisión periódica de demostración";renderAgents();setTimeout(()=>{agentRuntime[id].status="En espera";renderAgents();},1700);}},4200);

  $("#today-label").textContent = new Date().toLocaleDateString("es-CO",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
  renderAgents();
  renderAll();
  // La presentación se conserva: el usuario entra a la demo al pulsar el CTA.
})();