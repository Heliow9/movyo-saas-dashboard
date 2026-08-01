import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BarChart3, Building2, CalendarClock, CheckCircle2, CreditCard, DollarSign, Edit3, Eye, Lock, LogOut, Plus, RefreshCcw, Rocket, Save, Search, ShieldCheck, Store, Trash2, Truck, Users, X, Utensils, WalletCards, Ban, Power, Activity, AlertTriangle, KeyRound, Bot, Mail, TrendingUp, TrendingDown, Download, ClipboardList, Menu } from 'lucide-react';
import './styles/app.css';
import './styles/ux.css';
import { PLANOS_OFICIAIS } from './data/mockData';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'https://api.movyo.delivery/api';
const planoOptions = ['free','starter-mobile','essencial','professional','premium','full'];
const statusOptions = ['ativo','teste','vencido','bloqueado','cancelado'];

function money(v){ return Number(v || 0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}); }
function localTodayISO(){ const d = new Date(); const pad = (n) => String(n).padStart(2,'0'); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; }
function addDaysISO(base, days){ const d = new Date(`${base || localTodayISO()}T00:00:00`); d.setDate(d.getDate() + Number(days || 0)); const pad = (n) => String(n).padStart(2,'0'); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; }
function planoPrazo(plano){ return String(plano || '').toLowerCase() === 'free' ? 7 : 30; }
function statusPorPlano(plano){ return String(plano || '').toLowerCase() === 'free' ? 'teste' : 'ativo'; }
function isoDatePart(v){ if(!v) return ''; const s = String(v); const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if(m) return `${m[1]}-${m[2]}-${m[3]}`; return ''; }
function fmtDate(v){
  if(!v) return '—';
  const iso = isoDatePart(v);
  if(iso){ const [year, month, day] = iso.split('-'); return `${day}/${month}/${year}`; }
  const d = new Date(v);
  return isNaN(d.getTime()) ? String(v).slice(0,10) : d.toLocaleDateString('pt-BR');
}
function fmtDateTime(v){
  if(!v) return '--';
  const text=String(v).trim();
  const local=text.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
  const hasTimezone=/(?:z|[+-]\d{2}:?\d{2})$/i.test(text);
  if(local&&!hasTimezone) return `${local[3]}/${local[2]}/${local[1]} ${local[4]}:${local[5]}`;
  const d=new Date(v);
  return isNaN(d.getTime()) ? text : d.toLocaleString('pt-BR',{
    day:'2-digit',
    month:'2-digit',
    year:'numeric',
    hour:'2-digit',
    minute:'2-digit',
    timeZone:'America/Sao_Paulo'
  });
}
function inputDate(v){ if(!v) return ''; return isoDatePart(v) || ''; }
function planTone(p){ return p === 'full' ? 'danger' : p === 'premium' ? 'gold' : p === 'professional' ? 'purple' : p === 'starter-mobile' ? 'success' : p === 'free' ? 'neutral' : 'blue'; }
function statusTone(s){ return s === 'ativo' ? 'success' : s === 'teste' ? 'warning' : s === 'bloqueado' || s === 'cancelado' ? 'danger' : 'neutral'; }
function idOf(v){ return v?._id || v?.id || v || ''; }
function planoMeta(codigo){ return PLANOS_OFICIAIS.find(p => p.codigo === codigo) || {}; }
function planoAnualMensal(plano){ return Number(plano?.valorAnualMensal ?? planoMeta(plano?.codigo)?.valorAnualMensal ?? 0); }
function isFreteProduto(p){ const nome = String(p?.nome || '').trim().toLowerCase(); return nome === 'frete' || nome.startsWith('frete '); }
function produtosSemFrete(lista){ return (lista || []).filter(p => !isFreteProduto(p)); }
function Badge({children,tone='neutral'}){ return <span className={`badge ${tone}`}>{children}</span>; }
function friendlyApiMessage(message='', status=0){
  const text=String(message||'').trim();
  if(/failed to fetch|networkerror|load failed/i.test(text)) return 'Não foi possível conectar à API. Confira sua conexão e tente novamente.';
  if(status>=500) return 'A API encontrou um problema interno. Tente novamente em alguns instantes.';
  return text || 'Não foi possível concluir esta ação.';
}
const ToastContext=createContext(()=>{});
function useToast(){ return useContext(ToastContext); }
function ToastRegion({items,onDismiss}){
  return <div className="toast-region" aria-live="polite" aria-atomic="false">{items.map(item=><div key={item.id} className={`toast ${item.tone||'success'}`} role="status"><div><strong>{item.title}</strong>{item.message&&<span>{item.message}</span>}</div><button aria-label="Fechar notificação" onClick={()=>onDismiss(item.id)}><X size={16}/></button></div>)}</div>;
}
function PageState({title='Não foi possível carregar os dados',message,onRetry,loading=false}){
  return <div className={`page-state ${loading?'loading':''}`} role={loading?'status':'alert'}>{loading?<RefreshCcw size={24}/>:<AlertTriangle size={24}/>}<div><strong>{loading?'Carregando dados…':title}</strong><span>{message}</span></div>{onRetry&&!loading&&<button className="secondary" onClick={onRetry}><RefreshCcw size={16}/> Tentar novamente</button>}</div>;
}
function ModalShell({title,id='modal-title',children,onClose,wide=false,className=''}) {
  const closeRef=useRef(null);
  const cardRef=useRef(null);
  useEffect(()=>{
    const target=cardRef.current?.querySelector('input:not([disabled]), select:not([disabled]), textarea:not([disabled])');
    (target||closeRef.current)?.focus();
    const onKey=e=>{
      if(e.key==='Escape') onClose();
      if(e.key==='Tab'){
        const focusable=[...(cardRef.current?.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])')||[])];
        if(!focusable.length)return;
        const first=focusable[0],last=focusable[focusable.length-1];
        if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
        else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
      }
    };
    window.addEventListener('keydown',onKey);
    return ()=>window.removeEventListener('keydown',onKey);
  },[onClose]);
  return <div className="modal" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><div ref={cardRef} className={`modal-card ${wide?'wide':''} ${className}`} role="dialog" aria-modal="true" aria-labelledby={id}><button ref={closeRef} className="close" aria-label="Fechar" onClick={onClose}><X/></button><h2 id={id}>{title}</h2>{children}</div></div>;
}
function ConfirmAction({title,message,confirmLabel='Confirmar',tone='danger',valueLabel,value,placeholder,onValueChange,onClose,onConfirm,loading=false,confirmationText}){
  const allowed=(!valueLabel||Boolean(String(value||'').trim()))&&(!confirmationText||value===confirmationText);
  return <ModalShell title={title} onClose={onClose}><p className="muted">{message}</p>{valueLabel&&<label className="standalone-label">{valueLabel}<input autoFocus value={value||''} placeholder={placeholder||''} onChange={e=>onValueChange?.(e.target.value)}/></label>}{confirmationText&&<p className="confirmation-hint">Digite <strong>{confirmationText}</strong> para confirmar.</p>}<div className="modal-actions end"><button className="secondary" onClick={onClose} disabled={loading}>Voltar</button><button className={`primary ${tone==='danger'?'destructive':''}`} disabled={loading||!allowed} onClick={onConfirm}>{loading?'Processando…':confirmLabel}</button></div></ModalShell>;
}

async function api(path, options={}){
  const token = localStorage.getItem('movyo_saas_token');
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers:{ 'Content-Type':'application/json', ...(token ? {Authorization:`Bearer ${token}`} : {}), ...(options.headers||{}) }});
  const data = await res.json().catch(()=>null);
  if(!res.ok){
    if(res.status===401 && token){ localStorage.removeItem('movyo_saas_token'); setTimeout(()=>window.location.reload(),50); }
    const error = new Error(friendlyApiMessage(data?.mensagem || data?.erro, res.status));
    error.status = res.status;
    throw error;
  }
  return data;
}

function Login({onLogin}){
  const [email,setEmail]=useState('helio.desenvolv@gmail.com');
  const [senha,setSenha]=useState('');
  const [showSenha,setShowSenha]=useState(false);
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(false);
  async function submit(e){
    e.preventDefault(); setError(''); setLoading(true);
    try{ const data=await api('/saas/login',{method:'POST',body:JSON.stringify({email,senha})}); localStorage.setItem('movyo_saas_token',data.token); onLogin(data); }
    catch(err){
      setError(err.status >= 500
        ? 'Não foi possível autenticar porque a API encontrou um erro interno. Tente novamente em instantes.'
        : err.message
      );
    }
    finally{ setLoading(false); }
  }
  return <div className="login-screen"><form className="login-card" onSubmit={submit}><div className="brand big"><div className="brand-mark">M</div><div><strong>Movyo</strong><span>Admin SaaS</span></div></div><div><h1>Gestão do SaaS Movyo</h1><p>Controle planos, restaurantes, operação e assinaturas em um só lugar.</p></div><label>Email<input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)} /></label><label>Senha<div className="password-field"><input type={showSenha?'text':'password'} autoComplete="current-password" required value={senha} onChange={e=>setSenha(e.target.value)} placeholder="Senha do admin SaaS" /><button type="button" aria-label={showSenha?'Ocultar senha':'Mostrar senha'} onClick={()=>setShowSenha(v=>!v)}><Eye size={17}/></button></div></label>{error && <div className="alert danger" role="alert"><Lock size={17}/><span>{error}</span></div>}<button disabled={loading} className="primary full"><ShieldCheck size={18}/> {loading?'Entrando…':'Entrar no painel'}</button><small className="login-security"><ShieldCheck size={14}/> Acesso restrito à administração Movyo</small></form></div>;
}

function Header({title,subtitle,children,onLogout,lastUpdated}){ return <header className="topbar"><div><h1>{title}</h1><p>{subtitle}</p>{lastUpdated&&<small className="last-updated">Atualizado {lastUpdated}</small>}</div><div className="top-actions">{children}<button className="icon-btn logout-btn" aria-label="Sair do painel" title="Sair do painel" onClick={onLogout}><LogOut size={18}/><span>Sair</span></button></div></header>; }
function StatCard({title,value,sub,icon:Icon,tone,onClick}){ const Tag=onClick?'button':'div'; return <Tag className={`stat-card ${onClick?'clickable':''}`} onClick={onClick}><div className={`stat-icon ${tone||''}`}><Icon size={21}/></div><div><p>{title}</p><strong>{value}</strong><span>{sub}</span></div>{onClick&&<span className="card-arrow">→</span>}</Tag>; }

function Overview({overview,onRefresh,onLogout,restaurantes,onNavigate,loading,error,lastUpdated}){
  const porPlano = overview?.porPlano || {};
  const porStatus = overview?.porStatus || {};
  const hoje = localTodayISO();
  const [rid,setRid]=useState('');
  const [dataInicio,setDataInicio]=useState(hoje);
  const [dataFim,setDataFim]=useState(hoje);
  const [rel,setRel]=useState(null);
  const atencao=useMemo(()=>{
    const hojeMs=new Date(`${hoje}T23:59:59`).getTime();
    const seteDias=hojeMs+7*86400000;
    return (restaurantes||[]).map(r=>({...r,fimMs:r.dataFimPlano?new Date(r.dataFimPlano).getTime():0})).filter(r=>r.statusAssinatura==='bloqueado'||r.statusAssinatura==='vencido'||(r.fimMs&&r.fimMs<=seteDias)).sort((a,b)=>(a.fimMs||Infinity)-(b.fimMs||Infinity)).slice(0,6);
  },[restaurantes,hoje]);
  function filtros(){ return {restauranteId:rid,dataInicio,dataFim}; }
  async function loadReport(){ const qs=new URLSearchParams(Object.entries(filtros()).filter(([,v])=>v)).toString(); setRel(await api(`/saas/relatorios/vendas?${qs}`)); }
  async function aplicar(){ await Promise.all([onRefresh(filtros()),loadReport()]); }
  useEffect(()=>{ loadReport().catch(()=>{}); },[]);
  return <>
    <Header title="Central de operação" subtitle="Indicadores, riscos e próximas ações da operação SaaS." onLogout={onLogout} lastUpdated={lastUpdated}>
      <select className="select-pill" value={rid} onChange={e=>setRid(e.target.value)}><option value="">Todos os restaurantes</option>{restaurantes.map(r=><option value={idOf(r)} key={idOf(r)}>{r.nome}</option>)}</select>
      <input className="date-pill" type="date" value={dataInicio} onChange={e=>setDataInicio(e.target.value)} />
      <input className="date-pill" type="date" value={dataFim} onChange={e=>setDataFim(e.target.value)} />
      <button className="secondary" onClick={aplicar}><RefreshCcw size={17}/> Aplicar</button>
    </Header>
    {loading&&!overview&&<PageState loading message="Buscando os indicadores mais recentes."/>}
    {error&&!overview&&<PageState message={error} onRetry={()=>onRefresh()}/>}
    {error&&overview&&<div className="alert danger" role="alert"><AlertTriangle size={17}/><span>{error} Os últimos dados carregados continuam visíveis.</span><button className="mini" onClick={()=>onRefresh()}>Tentar novamente</button></div>}
    {overview&&<><section className="attention-grid"><div className="attention-card"><div><span className="eyebrow dark">Prioridades de hoje</span><h2>{atencao.length ? `${atencao.length} cliente(s) precisam de atenção` : 'Operação sob controle'}</h2><p>{atencao.length?'Planos vencidos, bloqueados ou próximos do vencimento.':'Nenhuma assinatura crítica nos próximos sete dias.'}</p></div><button className="secondary" onClick={()=>onNavigate('restaurantes')}>Ver clientes <span>→</span></button></div><div className="quick-actions"><button onClick={()=>onNavigate('restaurantes',{create:true})}><Plus size={18}/><span><strong>Novo restaurante</strong><small>Cadastrar cliente</small></span></button><button onClick={()=>onNavigate('relatorios')}><TrendingUp size={18}/><span><strong>Abrir relatórios</strong><small>Analisar resultados</small></span></button><button onClick={()=>onNavigate('saude')}><Activity size={18}/><span><strong>Saúde da API</strong><small>Ver disponibilidade</small></span></button></div></section>
    <section className="grid stats"><StatCard title="MRR" value={money(overview?.mrr)} sub="receita mensal ativa" icon={DollarSign} tone="pink" onClick={()=>onNavigate('planos')}/><StatCard title="Restaurantes" value={overview?.totalRestaurantes || 0} sub={`${overview?.restaurantesAtivos||0} ativos`} icon={Store} tone="blue" onClick={()=>onNavigate('restaurantes')}/><StatCard title="Vendas no período" value={money(overview?.vendasHoje)} sub={`${overview?.pedidosHoje||0} pedidos filtrados`} icon={WalletCards} tone="green" onClick={()=>onNavigate('relatorios')}/><StatCard title="Caixas abertos" value={overview?.caixasAbertos || 0} sub="em operação agora" icon={CreditCard} tone="orange" onClick={()=>onNavigate('operacao')}/></section>
    <section className="grid stats"><StatCard title="Produtos" value={overview?.produtos || 0} sub="cadastrados na base" icon={Utensils} tone="blue"/><StatCard title="Mesas" value={overview?.mesas || 0} sub="criadas nos restaurantes" icon={Building2} tone="green"/><StatCard title="Operadores" value={overview?.operadores || 0} sub="caixa/garçons" icon={Users} tone="orange"/><StatCard title="Entregadores" value={overview?.entregadores || 0} sub="motoristas cadastrados" icon={Truck} tone="pink"/></section>
    <section className="grid two"><div className="panel"><div className="panel-head"><div><h2>Restaurantes por plano</h2><p>Distribuição comercial atual.</p></div></div><div className="health">{planoOptions.map(p=><div className="status-line" key={p}><span><Badge tone={planTone(p)}>{p}</Badge></span><strong>{porPlano[p] || 0}</strong></div>)}</div></div><div className="panel"><div className="panel-head"><div><h2>Status das assinaturas</h2><p>Bloqueios automáticos entram quando o vencimento passa.</p></div></div><div className="health">{statusOptions.map(s=><div className="status-line" key={s}><span><Badge tone={statusTone(s)}>{s}</Badge></span><strong>{porStatus[s] || 0}</strong></div>)}<div className="status-line"><span>Vencendo em 7 dias</span><strong>{overview?.vencendo7 || 0}</strong></div></div></div></section>
    <section className="grid two"><div className="panel"><div className="panel-head"><div><h2>Vendas por forma de pagamento</h2><p>Relatório do período selecionado.</p></div><Badge tone="blue">{rel?.quantidadePedidos||0} pedidos</Badge></div><div className="health">{Object.entries(rel?.porForma||{}).length ? Object.entries(rel.porForma).map(([k,v])=><div className="status-line" key={k}><span>{k}</span><strong>{money(v)}</strong></div>) : <p className="muted">Nenhuma venda no período.</p>}<div className="status-line"><span>Total</span><strong>{money(rel?.total||0)}</strong></div><div className="status-line"><span>Ticket médio</span><strong>{money(rel?.ticketMedio||0)}</strong></div></div></div><div className="panel"><div className="panel-head"><div><h2>Produtos mais vendidos</h2><p>Ranking por quantidade no período.</p></div></div><div className="health">{produtosSemFrete(rel?.produtosMaisVendidos).slice(0,8).map((p,i)=><div className="status-line" key={p.nome+i}><span>{i+1}. {p.nome}<small>Qtd: {p.quantidade}</small></span><strong>{money(p.total)}</strong></div>)}{!produtosSemFrete(rel?.produtosMaisVendidos).length && <p className="muted">Sem produtos vendidos no filtro atual.</p>}</div></div></section>
    <div className="panel"><h2>Como o MRR é calculado?</h2><p>MRR = soma do valor mensal cadastrado em <strong>Planos</strong> para todos os restaurantes ativos, não bloqueados, não cancelados e não vencidos. O filtro de restaurante afeta o MRR quando você seleciona um cliente específico; o filtro de data é usado para vendas/relatórios operacionais.</p></div></>}
  </>;
}

function PlanoEditor({planos,setPlanos,onLogout,loadError,onRetry}){
  const [editing,setEditing]=useState(null);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  const notify=useToast();
  async function save(){
    const payload = {
      ...editing,
      recursos: String(editing.recursosText || '').split('\n').map(s=>s.trim()).filter(Boolean),
      valorMensal: Number(editing.valorMensal || 0),
      valorAnualMensal: Number(editing.valorAnualMensal || 0)
    };
    setSaving(true);setError('');
    try{
      const saved = await api(`/saas/planos/${payload.codigo}`,{method:'PUT',body:JSON.stringify(payload)});
      setPlanos(prev=>prev.map(p=>p.codigo===payload.codigo ? {...saved, recursos:payload.recursos, valorAnualMensal:payload.valorAnualMensal} : p));
      setEditing(null); notify({title:'Plano atualizado',message:`As alterações do plano ${payload.nome} foram salvas.`});
    }catch(err){setError(err.message)}finally{setSaving(false)}
  }
  return <>
    <Header title="Cadastro de planos" subtitle="Valores comerciais, recursos e hierarquia oficial dos planos Movyo." onLogout={onLogout}/>
    <section className="grid three">
      {!planos.length&&<div className="empty-state panel"><CreditCard size={28}/><strong>Planos indisponíveis</strong><span>{loadError||'Não foi possível carregar o catálogo neste momento.'}</span>{onRetry&&<button className="secondary" onClick={onRetry}><RefreshCcw size={16}/> Tentar novamente</button>}</div>}
      {planos.map(p=>{
        const anual = planoAnualMensal(p);
        return <div className="plan" key={p.codigo}>
          <div className="plan-head"><h2>{p.nome || planoMeta(p.codigo).nome}</h2><Badge tone={planTone(p.codigo)}>{p.codigo}</Badge></div>
          <strong>{money(p.valorMensal)}<small>/mes</small></strong>
          {anual ? <span className="annual-price">Plano anual: 12x de {money(anual)}</span> : <span className="annual-price">Plano interno ou teste gratis</span>}
          <p>{p.descricao}</p>
          <ul>{(p.recursos||[]).slice(0,8).map(f=><li key={f}><CheckCircle2 size={15}/>{f}</li>)}</ul>
          <button className="secondary" onClick={()=>setEditing({...p, valorAnualMensal:anual, recursosText:(p.recursos||[]).join('\n')})}><Edit3 size={16}/> Editar valor/plano</button>
        </div>;
      })}
      {editing && <ModalShell title="Editar plano" onClose={()=>!saving&&setEditing(null)}><div className="form-grid one"><label>Código<input value={editing.codigo} disabled /></label><label>Nome<input value={editing.nome||''} onChange={e=>setEditing({...editing,nome:e.target.value})}/></label><label>Valor mensal<input type="number" min="0" step="0.01" value={editing.valorMensal||0} onChange={e=>setEditing({...editing,valorMensal:e.target.value})}/></label><label>Plano anual, valor mensal em 12x<input type="number" min="0" step="0.01" value={editing.valorAnualMensal||0} onChange={e=>setEditing({...editing,valorAnualMensal:e.target.value})}/></label><label>Descrição<textarea value={editing.descricao||''} onChange={e=>setEditing({...editing,descricao:e.target.value})}/></label><label>Recursos, um por linha<textarea rows="7" value={editing.recursosText||''} onChange={e=>setEditing({...editing,recursosText:e.target.value})}/></label></div>{error&&<div className="alert danger" role="alert"><AlertTriangle size={17}/><span>{error}</span></div>}<button className="primary full" disabled={saving} onClick={save}><Save size={17}/> {saving?'Salvando…':'Salvar plano'}</button></ModalShell>}
    </section>
  </>;
}

function RestauranteForm({initial,onClose,onSaved}){
  const initialForm=useMemo(()=>initial || { plano:'free', statusAssinatura:'teste', dataInicioPlano:localTodayISO(), dataFimPlano:addDaysISO(localTodayISO(),7) },[initial]);
  const [form,setForm]=useState(initialForm);
  const [step,setStep]=useState(0);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  const [confirmClose,setConfirmClose]=useState(false);
  const notify=useToast();
  const isEdit=!!(initial?.id || initial?._id); const id=idOf(initial);
  const dirty=JSON.stringify(form)!==JSON.stringify(initialForm);
  function set(k,v){
    if(k === 'plano'){
      const inicio = inputDate(form.dataInicioPlano) || localTodayISO();
      setForm(f=>({...f, plano:v, statusAssinatura:statusPorPlano(v), dataInicioPlano:inicio, dataFimPlano:addDaysISO(inicio, planoPrazo(v))}));
      return;
    }
    if(k === 'dataInicioPlano'){
      setForm(f=>({...f, dataInicioPlano:v, dataFimPlano:addDaysISO(v, planoPrazo(f.plano))}));
      return;
    }
    setForm(f=>({...f,[k]:v}));
  }
  function validateStep(index=step){
    if(index===0){
      if(!String(form.nome||'').trim()) return 'Informe o nome fantasia.';
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(form.email||''))) return 'Informe um e-mail de login válido.';
      if(!String(form.slugIdentificador||'').trim()) return 'Informe o slug do restaurante.';
    }
    if(index===1 && inputDate(form.dataInicioPlano)>inputDate(form.dataFimPlano)) return 'O vencimento não pode ser anterior ao início do plano.';
    return '';
  }
  function next(){ const message=validateStep(); if(message){setError(message);return} setError('');setStep(v=>Math.min(v+1,2)); }
  async function run(action,success){
    setSaving(true);setError('');
    try{const saved=await action();onSaved(saved);setForm(saved);notify({title:success,message:`${saved.nome||form.nome} foi atualizado com sucesso.`});return saved}
    catch(err){setError(err.message);return null}finally{setSaving(false)}
  }
  async function save(){ for(let i=0;i<2;i++){const message=validateStep(i);if(message){setStep(i);setError(message);return}} const saved=await run(()=>api(isEdit?`/saas/restaurantes/${id}`:'/saas/restaurantes',{method:isEdit?'PUT':'POST',body:JSON.stringify(form)}),isEdit?'Restaurante atualizado':'Restaurante cadastrado'); if(saved)onClose(); }
  async function liberarTeste(){ await run(()=>api(`/saas/restaurantes/${id}/liberar-teste`,{method:'POST',body:JSON.stringify({dias:7})}),'Teste liberado'); }
  async function liberarPlano(){ await run(()=>api(`/saas/restaurantes/${id}/liberar-plano`,{method:'POST',body:JSON.stringify(form)}),'Plano liberado'); }
  function requestClose(){ if(dirty&&!saving)setConfirmClose(true);else if(!saving)onClose(); }
  const steps=['Acesso','Plano e cobrança','Localização'];
  return <><ModalShell title={isEdit?'Editar restaurante':'Cadastrar restaurante'} onClose={requestClose} wide className="restaurant-form-modal"><div className="wizard"><div className="wizard-steps" aria-label="Etapas do cadastro">{steps.map((label,index)=><button key={label} className={`${step===index?'active':''} ${step>index?'done':''}`} onClick={()=>{if(index<step)setStep(index)}}><span>{step>index?'✓':index+1}</span>{label}</button>)}</div><div className="wizard-copy"><p className="muted">{step===0?'Dados usados para identificar o cliente e acessar a plataforma.':step===1?'Defina a licença, o vencimento e as condições comerciais.':'Complete os dados de contato e revise antes de salvar.'}</p></div>
  {step===0&&<div className="form-grid two-cols"><label>Nome fantasia <em>Obrigatório</em><input autoFocus required value={form.nome||''} onChange={e=>{set('nome',e.target.value);if(!isEdit&&!form.slugIdentificador)set('slugIdentificador',e.target.value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''))}} /></label><label>E-mail de login <em>Obrigatório</em><input type="email" required value={form.email||''} onChange={e=>set('email',e.target.value)} /></label><label>Senha {isEdit&&<em>Preencha apenas para alterar</em>}<input type="password" autoComplete="new-password" value={form.senha||''} onChange={e=>set('senha',e.target.value)} placeholder={isEdit?'Manter senha atual':'Senha inicial'} /></label><label>Slug <em>Obrigatório</em><div className="input-prefix"><span>/</span><input required value={form.slugIdentificador||''} onChange={e=>set('slugIdentificador',e.target.value.toLowerCase().replace(/[^a-z0-9-]/g,''))} /></div></label></div>}
  {step===1&&<><div className="plan-summary"><div><span>Plano selecionado</span><strong>{form.plano||'free'}</strong></div><div><span>Período</span><strong>{planoPrazo(form.plano)} dias</strong></div><div><span>Status</span><Badge tone={statusTone(form.statusAssinatura)}>{form.statusAssinatura}</Badge></div></div><div className="form-grid two-cols"><label>Plano<select value={form.plano||'free'} onChange={e=>set('plano',e.target.value)}>{planoOptions.map(p=><option key={p}>{p}</option>)}</select></label><label>Status<select value={form.statusAssinatura||'ativo'} onChange={e=>set('statusAssinatura',e.target.value)}>{statusOptions.map(s=><option key={s}>{s}</option>)}</select></label><label>Início do plano<input type="date" value={inputDate(form.dataInicioPlano)} onChange={e=>set('dataInicioPlano',e.target.value)} /></label><label>Vencimento<input type="date" value={inputDate(form.dataFimPlano)} onChange={e=>set('dataFimPlano',e.target.value)} /></label><label>E-mail de cobrança<input type="email" value={form.emailCobranca||''} onChange={e=>set('emailCobranca',e.target.value)} placeholder="financeiro@cliente.com" /></label><label>Taxa Pix (R$)<input type="number" min="0" step="0.01" value={form.taxaConvenienciaPix??0.5} onChange={e=>set('taxaConvenienciaPix',e.target.value)} /></label><label>Desconto mensalidade (%)<input type="number" min="0" max="100" step="0.01" value={form.descontoMensalidadePercentual??0} onChange={e=>set('descontoMensalidadePercentual',e.target.value)} /></label><label>Mensalidade customizada (R$)<input type="number" min="0" step="0.01" value={form.valorMensalidadeCustomizado??0} onChange={e=>set('valorMensalidadeCustomizado',e.target.value)} placeholder="0 usa valor do plano" /></label></div></>}
  {step===2&&<div className="form-grid two-cols"><label>Telefone<input inputMode="tel" value={form.telefone||''} onChange={e=>set('telefone',e.target.value)} /></label><label>CNPJ<input inputMode="numeric" value={form.cnpj||''} onChange={e=>set('cnpj',e.target.value)} /></label><label>Cidade<input value={form.enderecoCidade||''} onChange={e=>set('enderecoCidade',e.target.value)} /></label><label>Bairro<input value={form.enderecoBairro||''} onChange={e=>set('enderecoBairro',e.target.value)} /></label><label className="span2">Observação<textarea value={form.observacaoPlano||''} onChange={e=>set('observacaoPlano',e.target.value)} /></label></div>}
  {error&&<div className="alert danger" role="alert"><AlertTriangle size={17}/><span>{error}</span></div>}<div className="wizard-footer"><div>{step>0&&<button className="secondary" disabled={saving} onClick={()=>{setError('');setStep(v=>v-1)}}>← Voltar</button>}</div><div className="modal-actions end">{isEdit&&step===2&&<><button className="secondary" disabled={saving} onClick={liberarTeste}><Rocket size={17}/> Teste 7 dias</button><button className="secondary" disabled={saving} onClick={liberarPlano}><CalendarClock size={17}/> Liberar plano</button></>}{step<2?<button className="primary" onClick={next}>Continuar →</button>:<button className="primary" disabled={saving} onClick={save}><Save size={17}/> {saving?'Salvando…':'Salvar restaurante'}</button>}</div></div></div></ModalShell>{confirmClose&&<ConfirmAction title="Descartar alterações?" message="As informações preenchidas ainda não foram salvas." confirmLabel="Descartar alterações" value="" onClose={()=>setConfirmClose(false)} onConfirm={onClose}/>}</>;
}

function QuickPlanoModal({restaurante,onClose,onSaved}){
  const [plano,setPlano]=useState(restaurante?.plano || 'starter-mobile');
  const diasPlano = planoPrazo(plano);
  const statusPlano = statusPorPlano(plano);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState('');
  const notify=useToast();
  async function aplicar(){
    setLoading(true);setError('');
    try{
      const saved=await api(`/saas/restaurantes/${idOf(restaurante)}/liberar-plano`,{method:'POST',body:JSON.stringify({plano,dias:diasPlano,statusAssinatura:statusPlano})});
      onSaved(saved); onClose();
      notify({title:'Plano aplicado',message:`${restaurante?.nome} recebeu o plano ${plano} por ${diasPlano} dias.`});
    } catch(err){setError(err.message)} finally { setLoading(false); }
  }
  return <ModalShell title="Alterar plano" onClose={onClose}><p className="muted"><strong>{restaurante?.nome}</strong> receberá vencimento automático para {diasPlano} dias a partir de hoje. O plano free funciona como teste de sete dias.</p><label className="standalone-label">Plano<select value={plano} onChange={e=>setPlano(e.target.value)}>{planoOptions.map(p=><option key={p}>{p}</option>)}</select></label><div className="plan-summary"><div><span>Novo plano</span><strong>{plano}</strong></div><div><span>Vigência</span><strong>{diasPlano} dias</strong></div><div><span>Status</span><Badge tone={statusTone(statusPlano)}>{statusPlano}</Badge></div></div>{error&&<div className="alert danger" role="alert"><AlertTriangle size={17}/><span>{error}</span></div>}<button className="primary full" disabled={loading} onClick={aplicar}><CalendarClock size={17}/> {loading?'Aplicando…':`Aplicar plano por ${diasPlano} dias`}</button></ModalShell>;
}

function Restaurantes({restaurantes,setRestaurantes,onLogout,openCreate=false,onCreateHandled}){
  const [q,setQ]=useState(''); const [editing,setEditing]=useState(null); const [details,setDetails]=useState(null); const [loadingDetails,setLoadingDetails]=useState(false); const [quickPlano,setQuickPlano]=useState(null);
  const [planoFiltro,setPlanoFiltro]=useState(''); const [statusFiltro,setStatusFiltro]=useState(''); const [sort,setSort]=useState('nome');
  const [action,setAction]=useState(null); const [actionValue,setActionValue]=useState(''); const [actionLoading,setActionLoading]=useState(false); const [actionError,setActionError]=useState('');
  const notify=useToast();
  useEffect(()=>{if(openCreate){setEditing({});onCreateHandled?.()}},[openCreate,onCreateHandled]);
  const list=useMemo(()=>restaurantes.filter(r=>`${r.nome||''} ${r.email||''} ${r.slugIdentificador||''} ${r.plano||''}`.toLowerCase().includes(q.toLowerCase())).filter(r=>!planoFiltro||r.plano===planoFiltro).filter(r=>!statusFiltro||r.statusAssinatura===statusFiltro).sort((a,b)=>sort==='vencimento'?String(a.dataFimPlano||'9999').localeCompare(String(b.dataFimPlano||'9999')):String(a.nome||'').localeCompare(String(b.nome||''),'pt-BR')),[restaurantes,q,planoFiltro,statusFiltro,sort]);
  function saved(r){ setRestaurantes(prev=>{ const id=idOf(r); return prev.some(x=>idOf(x)===id) ? prev.map(x=>idOf(x)===id?r:x) : [r,...prev]; }); }
  function openAction(type,r){setAction({type,r});setActionError('');setActionValue(type==='email'?(r.emailCobranca||r.email||''):type==='cancel'?'Cancelamento solicitado pelo cliente':'')}
  async function showBot(r){setAction({type:'bot',r,data:null});setActionLoading(true);setActionError('');try{const data=await api(`/saas/restaurantes/${idOf(r)}/status-bot`);setAction({type:'bot',r,data})}catch(err){setActionError(err.message)}finally{setActionLoading(false)}}
  async function executeAction(){
    const {type,r}=action||{}; if(!r)return;
    setActionLoading(true);setActionError('');
    try{
      if(type==='delete'){await api(`/saas/restaurantes/${idOf(r)}`,{method:'DELETE'});setRestaurantes(prev=>prev.filter(x=>idOf(x)!==idOf(r)));notify({title:'Restaurante excluído',message:r.nome})}
      if(type==='reset'){await api(`/saas/restaurantes/${idOf(r)}/resetar-senha`,{method:'POST',body:JSON.stringify({senha:actionValue})});notify({title:'Senha redefinida',message:'As sessões antigas foram invalidadas.'})}
      if(type==='email'){const updated=await api(`/saas/restaurantes/${idOf(r)}/email-cobranca`,{method:'PUT',body:JSON.stringify({emailCobranca:actionValue})});saved(updated);notify({title:'E-mail de cobrança atualizado',message:r.nome})}
      if(type==='block'){const updated=await api(`/saas/restaurantes/${idOf(r)}/bloquear`,{method:'POST'});saved(updated);notify({title:'Restaurante bloqueado',message:r.nome})}
      if(type==='activate'){const updated=await api(`/saas/restaurantes/${idOf(r)}/ativar`,{method:'POST',body:JSON.stringify({statusAssinatura:'ativo'})});saved(updated);notify({title:'Restaurante ativado',message:r.nome})}
      if(type==='cancel'){const result=await api(`/saas/restaurantes/${idOf(r)}/cancelar-plano`,{method:'POST',body:JSON.stringify({motivo:actionValue})});if(result?.restaurante)saved(result.restaurante);const estorno=result?.estorno||{};notify({title:'Plano cancelado',message:estorno.automatico?`Estorno de ${money(estorno.valor||0)} concluído.`:estorno.precisaAcaoManual?'O estorno precisa de ação manual.':'Sem estorno automático aplicável.'})}
      setAction(null);
    }catch(err){setActionError(err.message)}finally{setActionLoading(false)}
  }
  async function openDetails(r){
    setDetails({restaurante:r, resumo:{}, pedidosRecentes:[], carregando:true});
    setLoadingDetails(true);
    try{ setDetails(await api(`/saas/restaurantes/${idOf(r)}/detalhes`)); }
    catch(err){ notify({tone:'danger',title:'Detalhes indisponíveis',message:err.message}); setDetails(null); }
    finally{ setLoadingDetails(false); }
  }
  const actionMeta=action&&{delete:{title:'Excluir restaurante',message:`Esta ação remove ${action.r.nome} e não pode ser desfeita.`,label:'Excluir definitivamente',confirmation:action.r.nome},reset:{title:'Redefinir senha',message:`Defina uma nova senha para ${action.r.nome}. Todas as sessões atuais serão encerradas.`,label:'Redefinir senha',valueLabel:'Nova senha'},email:{title:'E-mail de cobrança',message:`Atualize o endereço que receberá comunicações financeiras de ${action.r.nome}.`,label:'Salvar e-mail',valueLabel:'E-mail de cobrança'},block:{title:'Bloquear restaurante',message:`${action.r.nome} perderá o acesso ao sistema até ser reativado.`,label:'Bloquear acesso'},activate:{title:'Ativar restaurante',message:`O acesso de ${action.r.nome} será restaurado imediatamente.`,label:'Ativar acesso'},cancel:{title:'Cancelar plano',message:'O sistema calculará os dias não utilizados e tentará o estorno proporcional pelo Mercado Pago.',label:'Cancelar plano',valueLabel:'Motivo do cancelamento'}}[action.type];
  return <><Header title="Restaurantes" subtitle="Clientes, licenças, cobrança e operação em uma visão única." onLogout={onLogout}><button className="primary" onClick={()=>setEditing({})}><Plus size={18}/> Novo restaurante</button></Header><div className="panel"><div className="panel-head restaurant-toolbar"><div><h2>Base de clientes</h2><p>{list.length} de {restaurantes.length} restaurante(s).</p></div><div className="toolbar-filters"><div className="search"><Search size={18}/><input aria-label="Buscar restaurantes" placeholder="Buscar nome, e-mail ou slug" value={q} onChange={e=>setQ(e.target.value)}/></div><select aria-label="Filtrar por plano" value={planoFiltro} onChange={e=>setPlanoFiltro(e.target.value)}><option value="">Todos os planos</option>{planoOptions.map(p=><option key={p}>{p}</option>)}</select><select aria-label="Filtrar por status" value={statusFiltro} onChange={e=>setStatusFiltro(e.target.value)}><option value="">Todos os status</option>{statusOptions.map(s=><option key={s}>{s}</option>)}</select><select aria-label="Ordenar restaurantes" value={sort} onChange={e=>setSort(e.target.value)}><option value="nome">Ordem alfabética</option><option value="vencimento">Vencimento próximo</option></select></div></div><div className="table restaurants-table" role="table" aria-label="Restaurantes"><div className="tr th" role="row"><span role="columnheader">Restaurante</span><span role="columnheader">Plano</span><span role="columnheader">Status</span><span role="columnheader">Vencimento</span><span role="columnheader">Local</span><span role="columnheader">Ações</span></div>{list.map(r=><div className="tr" role="row" key={idOf(r)}><div role="cell" data-label="Restaurante"><button className="restaurant-link" onClick={()=>openDetails(r)}><strong>{r.nome}</strong><small>{r.email}<br/>{r.slugIdentificador}</small></button></div><div role="cell" data-label="Plano"><Badge tone={planTone(r.plano)}>{r.plano||'free'}</Badge></div><div role="cell" data-label="Status"><Badge tone={statusTone(r.statusAssinatura)}>{r.statusAssinatura||'ativo'}</Badge></div><div role="cell" data-label="Vencimento"><span className={new Date(r.dataFimPlano)<new Date()?'date-risk':''}>{fmtDate(r.dataFimPlano)}</span></div><div role="cell" data-label="Local"><small>{r.enderecoCidade || '—'}<br/>{r.enderecoBairro || ''}</small></div><div role="cell" data-label="Ações" className="row-actions compact"><button className="mini" onClick={()=>openDetails(r)}><Eye size={15}/> Ver</button><details className="action-menu"><summary aria-label={`Mais ações para ${r.nome}`}>•••</summary><div><strong>Gerenciar</strong><button onClick={()=>setEditing(r)}><Edit3 size={15}/> Editar cadastro</button><button onClick={()=>setQuickPlano(r)}><CalendarClock size={15}/> Alterar plano</button><button onClick={()=>openAction('email',r)}><Mail size={15}/> Cobrança</button><button onClick={()=>showBot(r)}><Bot size={15}/> Status do bot</button><button onClick={()=>openAction('reset',r)}><KeyRound size={15}/> Redefinir senha</button><hr/>{r.ativo===false||r.statusAssinatura==='bloqueado'?<button onClick={()=>openAction('activate',r)}><Power size={15}/> Ativar acesso</button>:<button onClick={()=>openAction('block',r)}><Ban size={15}/> Bloquear acesso</button>}<button className="danger-btn" onClick={()=>openAction('cancel',r)}><Ban size={15}/> Cancelar plano</button><button className="danger-btn" onClick={()=>openAction('delete',r)}><Trash2 size={15}/> Excluir restaurante</button></div></details></div></div>)}{!list.length&&<div className="empty-state"><Search size={28}/><strong>Nenhum restaurante encontrado</strong><span>Ajuste a busca ou limpe os filtros para visualizar outros clientes.</span><button className="secondary" onClick={()=>{setQ('');setPlanoFiltro('');setStatusFiltro('')}}>Limpar filtros</button></div>}</div></div>{editing && <RestauranteForm initial={Object.keys(editing).length?editing:null} onClose={()=>setEditing(null)} onSaved={saved}/>} {quickPlano && <QuickPlanoModal restaurante={quickPlano} onClose={()=>setQuickPlano(null)} onSaved={saved}/>} {details && <RestauranteDetalhe data={details} onClose={()=>setDetails(null)}/>} {action?.type==='bot'&&<ModalShell title={`Bot de ${action.r.nome}`} onClose={()=>setAction(null)}>{actionLoading&&<PageState loading message="Consultando conexão do bot."/>}{actionError&&<PageState message={actionError} onRetry={()=>showBot(action.r)}/>} {action.data&&<div className="bot-status"><div className={`bot-orb ${action.data.ligado?'online':'offline'}`}><Bot/><strong>{action.data.ligado?'Bot ligado':'Bot desligado'}</strong></div><pre>{JSON.stringify(action.data.statusBot||{},null,2)}</pre></div>}</ModalShell>} {actionMeta&&<ConfirmAction title={actionMeta.title} message={actionMeta.message} confirmLabel={actionMeta.label} valueLabel={actionMeta.valueLabel} value={actionValue} onValueChange={setActionValue} confirmationText={actionMeta.confirmation} loading={actionLoading} onClose={()=>setAction(null)} onConfirm={executeAction}/>} {actionError&&actionMeta&&<div className="floating-error alert danger" role="alert"><AlertTriangle size={17}/><span>{actionError}</span></div>}</>;
}

function RestauranteDetalhe({data,onClose}){
  const r=data.restaurante||{}, s=data.resumo||{};
  const loading = !!data.carregando;
  const recentes = data.pedidosRecentes || [];
  return <div className="modal" role="presentation"><div className="modal-card wide detail-modal" role="dialog" aria-modal="true" aria-labelledby="restaurant-detail-title">
    <button className="close" aria-label="Fechar detalhes" onClick={onClose}><X/></button>
    <div className="detail-hero">
      <div>
        <span className="eyebrow">Detalhes do restaurante</span>
        <h2 id="restaurant-detail-title">{r.nome || 'Restaurante'}</h2>
        <p>{r.email || '—'} • {r.slugIdentificador || 'sem slug'}<br/>Cobrança: {r.emailCobranca || '—'}{s.performanceMs ? ` • API ${s.performanceMs}ms` : ''}</p>
      </div>
      <div className="detail-badges"><Badge tone={planTone(r.plano)}>{r.plano || 'free'}</Badge><Badge tone={statusTone(r.statusAssinatura)}>{r.statusAssinatura || 'ativo'}</Badge></div>
    </div>
    {loading && <div className="loading-strip"><RefreshCcw size={16}/> Carregando indicadores otimizados...</div>}
    <section className="grid stats compact"><StatCard title="Pedidos hoje" value={s.pedidosHoje||0} sub={`${s.pedidos||0} no total • ${s.pedidosAbertos||0} abertos`} icon={BarChart3} tone="blue"/><StatCard title="Vendas hoje" value={money(s.vendasHoje)} sub="somente pedidos de hoje" icon={DollarSign} tone="green"/><StatCard title="Caixas abertos" value={s.caixasAbertos||0} sub={`${money(s.caixaHoje)} no caixa hoje`} icon={CreditCard} tone="orange"/><StatCard title="Mesas" value={s.mesasAbertas||0} sub={`${s.mesasOcupadas||0} ocupadas / ${s.mesas||0} cadastradas`} icon={Building2} tone="pink"/></section>
    <section className="grid stats compact"><StatCard title="Produtos" value={s.produtos||0} sub={`${s.categorias||0} categorias`} icon={Utensils} tone="blue"/><StatCard title="Operadores" value={s.operadores||0} sub="caixa/garçons" icon={Users} tone="green"/><StatCard title="Entregadores" value={s.entregadores||0} sub="motoristas cadastrados" icon={Truck} tone="orange"/><StatCard title="Plano" value={r.plano || 'free'} sub={`${fmtDate(r.dataInicioPlano)} até ${fmtDate(r.dataFimPlano)}`} icon={ShieldCheck} tone="pink"/></section>
    <div className="panel inner-panel"><div className="panel-head"><div><h2>Pedidos recentes de hoje</h2><p>Lista limitada aos últimos 10 pedidos para manter o modal rápido.</p></div><Badge tone="blue">{recentes.length} exibidos</Badge></div><div className="table simple"><div className="tr th"><span>Pedido</span><span>Cliente</span><span>Status</span><span>Pagamento</span><span>Total</span><span>Data</span></div>{recentes.map(p=><div className="tr" key={idOf(p)}><span>{p.numeroPedido||idOf(p).slice(-6)}</span><span>{p.nomeCliente||'—'}</span><span>{p.status||'—'}</span><span>{p.formaPagamento||'—'}</span><span>{money(p.total||p.valorTotal)}</span><span>{fmtDate(p.criadoEm||p.createdAt)}</span></div>)}{!loading && !recentes.length && <div className="empty-mini">Nenhum pedido encontrado hoje para este restaurante.</div>}</div></div>
  </div></div>;
}

function Operacao({operacao,setOperacao,restaurantes,onLogout}){
  const [rid,setRid]=useState('');
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState('');
  const requestRef = useRef(0);
  async function load(id=rid){
    const reqId = ++requestRef.current;
    setLoading(true);
    setError('');
    try{
      const data = await api(`/saas/operacao${id?`?restauranteId=${id}`:''}`);
      if(reqId === requestRef.current) setOperacao(data);
    } catch(err){
      if(reqId === requestRef.current) setError(err.message || 'Erro ao carregar operação.');
    } finally {
      if(reqId === requestRef.current) setLoading(false);
    }
  }
  useEffect(()=>{ load('').catch(()=>{}); },[]);
  const c=operacao?.cards||{};
  return <><Header title="Operação dos restaurantes" subtitle="Monitoramento otimizado por agregados da API: pedidos, caixa, mesas, produtos, operadores e entregadores." onLogout={onLogout}><select className="select-pill" value={rid} disabled={loading} onChange={e=>{const value=e.target.value; setRid(value); load(value)}}><option value="">Todos os restaurantes</option>{restaurantes.map(r=><option value={idOf(r)} key={idOf(r)}>{r.nome}</option>)}</select><button className="secondary" disabled={loading} onClick={()=>load()}><RefreshCcw size={17}/> {loading?'Atualizando...':'Atualizar'}</button></Header>{error && <div className="alert danger"><AlertTriangle size={17}/><span>{error}</span></div>}{loading && <div className="loading-strip"><RefreshCcw size={16}/> Atualizando operação sem disparar chamadas duplicadas...</div>}<section className="grid stats"><StatCard title="Pedidos hoje" value={c.pedidosHoje||0} sub={`${c.pedidosPendentes||0} pendentes`} icon={BarChart3} tone="blue"/><StatCard title="Vendas hoje" value={money(c.vendasHoje)} sub={`${money(c.totalCaixaHoje)} no caixa`} icon={DollarSign} tone="green"/><StatCard title="Mesas abertas" value={c.mesasAbertas||0} sub={`${c.mesasOcupadas||0} ocupadas`} icon={Building2} tone="orange"/><StatCard title="Caixas abertos" value={c.caixasAbertos||0} sub="sessões em aberto" icon={CreditCard} tone="pink"/></section><section className="grid stats"><StatCard title="Produtos ativos" value={c.produtosAtivos||0} sub={`${c.categoriasAtivas||0} categorias`} icon={Utensils} tone="blue"/><StatCard title="Operadores ativos" value={c.operadoresAtivos||0} sub="caixa/garçom" icon={Users} tone="green"/><StatCard title="Entregadores ativos" value={c.entregadoresAtivos||0} sub="delivery" icon={Truck} tone="orange"/><StatCard title="Filtro" value={rid?'Cliente':'Global'} sub={operacao?.performanceMs ? `API ${operacao.performanceMs}ms` : 'visão atual'} icon={Eye} tone="pink"/></section><div className="panel"><h2>Pedidos recentes</h2><div className="table simple"><div className="tr th"><span>Pedido</span><span>Cliente</span><span>Origem</span><span>Status</span><span>Total</span><span>Data</span></div>{(operacao?.recentes||[]).map(p=><div className="tr" key={idOf(p)}><span>{p.numeroPedido||idOf(p).slice(-6)}</span><span>{p.nomeCliente||'—'}</span><span>{p.origem||'—'}</span><span>{p.status||'—'}</span><span>{money(p.total)}</span><span>{fmtDate(p.criadoEm)}</span></div>)}{!loading && !(operacao?.recentes||[]).length && <div className="empty-mini">Nenhum pedido encontrado no filtro atual.</div>}</div></div></>;
}

function SaudeApi({onLogout}){
  const [data,setData]=useState(null);
  const [loading,setLoading]=useState(false); const [error,setError]=useState('');
  async function load(){ setLoading(true);setError('');try{setData(await api('/saas/saude-api'))}catch(err){setError(err.message)}finally{setLoading(false)} }
  useEffect(()=>{ load().catch(()=>{}); },[]);
  return <><Header title="Saúde da API" subtitle="Disponibilidade, banco de dados e eventos que exigem atenção." onLogout={onLogout}><button className="secondary" disabled={loading} onClick={load}><RefreshCcw size={17}/> {loading?'Atualizando…':'Atualizar'}</button></Header>{loading&&!data&&<PageState loading message="Verificando serviços e banco de dados."/>}{error&&!data&&<PageState message={error} onRetry={load}/>} {data&&<><section className="grid stats"><StatCard title="API" value={data?.ok?'Online':'Indisponível'} sub={`uptime ${data?.uptimeSegundos||0}s`} icon={Activity} tone={data?.ok?'green':'red'}/><StatCard title="Banco" value={data?.db?.ok?'OK':'Falha'} sub={`${data?.db?.ms||0}ms`} icon={ShieldCheck} tone={data?.db?.ok?'blue':'red'}/><StatCard title="Erros recentes" value={data?.totalErrosRecentes||0} sub="últimos eventos capturados" icon={AlertTriangle} tone="orange"/><StatCard title="Rotas lentas" value={data?.totalRotasLentasRecentes||0} sub="acima de 1s" icon={TrendingUp} tone="pink"/></section><section className="grid two"><div className="panel"><h2>Erros da API</h2><div className="table simple"><div className="tr th"><span>Data</span><span>Rota</span><span>Status</span><span>Tempo</span><span>Mensagem</span><span></span></div>{(data?.errors||[]).map((e,i)=><div className="tr" key={i}><span>{fmtDateTime(e.at)}</span><span>{e.method} {e.path}</span><span>{e.statusCode}</span><span>{e.ms?`${e.ms}ms`:'—'}</span><span>{e.message||'—'}</span><span></span></div>)}{!(data?.errors||[]).length&&<EmptyMini>Nenhum erro recente capturado.</EmptyMini>}</div></div><div className="panel"><h2>Rotas lentas</h2><div className="health">{(data?.slowRequests||[]).map((e,i)=><div className="status-line" key={i}><span>{e.method} {e.path}<small>{fmtDateTime(e.at)}</small></span><strong>{e.ms}ms</strong></div>)}{!(data?.slowRequests||[]).length&&<p className="muted">Nenhuma rota lenta capturada.</p>}</div></div></section></>}</>;
}

function downloadCsv(filename, rows){
  const esc=v=>`"${String(v??'').replaceAll('"','""')}"`;
  const csv=rows.map(r=>r.map(esc).join(';')).join('\n');
  const blob=new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url);
}

const relatorioTabs = [
  ['vendas', TrendingUp, 'Vendas'],
  ['cancelamentos', AlertTriangle, 'Cancelamentos'],
  ['caixa', CreditCard, 'Caixa'],
  ['estoque', Utensils, 'Estoque'],
  ['entregas', Truck, 'Entregas'],
  ['integracoes', Bot, 'Integrações']
];
const relatorioEndpoint = {
  vendas:'/saas/relatorios/vendas',
  cancelamentos:'/saas/relatorios/cancelamentos',
  caixa:'/saas/relatorios/caixa',
  estoque:'/saas/relatorios/estoque',
  entregas:'/saas/relatorios/entregas',
  integracoes:'/saas/relatorios/integracoes'
};
function number(v){ return Number(v || 0).toLocaleString('pt-BR'); }
function percent(part,total){ return `${Math.round((Number(part||0) / Math.max(Number(total||0),1)) * 100)}%`; }
function rowsFromObject(obj={}, label='nome', value='valor'){ return Object.entries(obj || {}).map(([k,v])=>({[label]:k,[value]:Number(v||0)})); }
function EmptyMini({children='Sem dados para o filtro atual.'}){ return <div className="empty-mini">{children}</div>; }
function ChartPanel({title,sub,children}){ return <div className="panel chart-panel"><div className="panel-head"><div><h2>{title}</h2><p>{sub}</p></div></div><div className="chart-frame">{children}</div></div>; }
function SimpleBars({data,valueFormatter=money}){
  if(!data?.length) return <EmptyMini/>;
  return <ResponsiveContainer width="100%" height="100%"><BarChart data={data} margin={{top:8,right:10,left:0,bottom:0}}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="nome" tickLine={false} axisLine={false}/><YAxis tickLine={false} axisLine={false} width={74} tickFormatter={(v)=>valueFormatter(v).replace('R$','')}/><Tooltip formatter={(v)=>valueFormatter(v)}/><Bar dataKey="valor" radius={[8,8,0,0]} fill="#1677ff"/></BarChart></ResponsiveContainer>;
}
function SimpleArea({data}){
  if(!data?.length) return <EmptyMini/>;
  return <ResponsiveContainer width="100%" height="100%"><AreaChart data={data} margin={{top:8,right:12,left:0,bottom:0}}><defs><linearGradient id="movyoArea" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#0ca678" stopOpacity={0.35}/><stop offset="95%" stopColor="#0ca678" stopOpacity={0.02}/></linearGradient></defs><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="nome" tickLine={false} axisLine={false}/><YAxis tickLine={false} axisLine={false} width={74} tickFormatter={(v)=>money(v).replace('R$','')}/><Tooltip formatter={(v)=>money(v)}/><Area type="monotone" dataKey="valor" stroke="#0ca678" strokeWidth={3} fill="url(#movyoArea)"/></AreaChart></ResponsiveContainer>;
}
function StatusDot({ok}){ return <span className={`status-dot ${ok?'ok':'bad'}`}/>; }

function RelatoriosAvancados({restaurantes,onLogout}){
  const hoje = localTodayISO();
  const [active,setActive]=useState('vendas');
  const [rid,setRid]=useState('');
  const [dataInicio,setDataInicio]=useState(hoje);
  const [dataFim,setDataFim]=useState(hoje);
  const [data,setData]=useState({});
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState('');
  const [lastUpdated,setLastUpdated]=useState(null);
  const requestRef=useRef(0);
  const rel=data[active];
  async function load(tab=active){
    if(tab!=='integracoes' && dataInicio>dataFim){setError('A data inicial não pode ser maior que a final.');return}
    const requestId=++requestRef.current;
    setLoading(true);setError('');
    try{
      const params={...(rid?{restauranteId:rid}:{}),...(tab!=='integracoes'?{dataInicio,dataFim}:{})};
      const qs=new URLSearchParams(params).toString();
      const loaded=await api(`${relatorioEndpoint[tab]}${qs?'?'+qs:''}`);
      if(requestId===requestRef.current){setData(prev=>({...prev,[tab]:loaded}));setLastUpdated(new Date())}
    }catch(e){if(requestId===requestRef.current)setError(e.message)}finally{if(requestId===requestRef.current)setLoading(false)}
  }
  useEffect(()=>{ load(active).catch(()=>{}); },[active]);
  function setPreset(days){
    const fim=localTodayISO(); const inicio=addDaysISO(fim,-(days-1));
    setDataInicio(inicio);setDataFim(fim);
  }
  function exportar(){
    if(active==='vendas'){downloadCsv(`movyo-vendas-${dataInicio}-${dataFim}.csv`,[['Pedido','Cliente','Forma','Status','Status pagamento','Total','Data'],...(rel?.pedidos||[]).map(p=>[p.numeroPedido||p.id,p.cliente,p.formaPagamento,p.status,p.statusPagamento,Number(p.total||0).toFixed(2),p.pagoEm||p.criadoEm])]);}
    if(active==='cancelamentos'){downloadCsv(`movyo-cancelamentos-${dataInicio}-${dataFim}.csv`,[['Restaurante','Pedido','Cliente','Forma','Motivo','Cancelado','Estorno status','Valor cancelado','Valor estornado'],...(rel?.pedidos||[]).map(p=>[p.restaurante,p.numeroPedido||p.id,p.cliente,p.formaPagamento,p.motivoCancelamento,p.canceladoEm,p.estornoStatus,Number(p.valorCancelado||0).toFixed(2),Number(p.estornoValor||0).toFixed(2)])]);}
    if(active==='caixa'){downloadCsv(`movyo-caixa-${dataInicio}-${dataFim}.csv`,[['Restaurante','Operador','Status','Data operacional','Vendas','Pedidos','Aberto em','Fechado em'],...(rel?.caixas||[]).map(c=>[c.restaurante,c.operadorNome,c.status,c.dataOperacional,Number(c.totalVendas||0).toFixed(2),c.totalPedidos,c.abertoEm,c.fechadoEm])]);}
    if(active==='estoque'){downloadCsv(`movyo-estoque-${dataInicio}-${dataFim}.csv`,[['Restaurante','Insumo','Unidade','Estoque','Minimo','Custo medio'],...(rel?.abaixoMinimo||[]).map(i=>[i.restaurante,i.nome,i.baseUnit,i.estoqueAtualBase,i.estoqueMinimoBase,Number(i.custoMedioBase||0).toFixed(2)])]);}
    if(active==='entregas'){downloadCsv(`movyo-entregas-${dataInicio}-${dataFim}.csv`,[['Pedido','Restaurante','Cliente','Status','Entregador','Total','Data'],...(rel?.pedidosRecentes||[]).map(p=>[p.numeroPedido||p.id,p.restaurante,p.cliente,p.status,p.entregador,Number(p.total||0).toFixed(2),p.criadoEm])]);}
    if(active==='integracoes'){downloadCsv('movyo-integracoes.csv',[['Restaurante','Plano','Bot','iFood','Mercado Pago','Cartao','Push'],...(rel?.linhas||[]).map(r=>[r.nome,r.plano,r.botLigado?'ligado':'desligado',r.ifoodConectado?'conectado':'pendente',r.mercadoPagoConectado?'conectado':'pendente',r.pagamentoCartaoAtivo?'ativo':'inativo',r.pushAtivos])]);}
  }
  const hasRows = active==='vendas' ? !!rel?.pedidos?.length : active==='cancelamentos' ? !!rel?.pedidos?.length : active==='caixa' ? !!rel?.caixas?.length : active==='estoque' ? !!rel?.abaixoMinimo?.length : active==='entregas' ? !!rel?.pedidosRecentes?.length : !!rel?.linhas?.length;
  return <><Header title="Relatórios avançados" subtitle="Vendas, caixa, estoque, entregas e integrações em uma visão consolidada." onLogout={onLogout} lastUpdated={lastUpdated?.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}>
    <select className="select-pill" value={rid} onChange={e=>setRid(e.target.value)}><option value="">Todos os restaurantes</option>{restaurantes.map(r=><option value={idOf(r)} key={idOf(r)}>{r.nome}</option>)}</select>
    {active!=='integracoes'&&<><input className="date-pill" type="date" value={dataInicio} onChange={e=>setDataInicio(e.target.value)}/><input className="date-pill" type="date" value={dataFim} onChange={e=>setDataFim(e.target.value)}/></>}
    <button className="secondary" disabled={loading} onClick={()=>load()}><RefreshCcw size={17}/> {loading?'Atualizando...':'Aplicar'}</button>
    <button className="secondary" disabled={!hasRows} onClick={exportar}><Download size={17}/> CSV</button>
  </Header>
  {active!=='integracoes'&&<div className="period-presets" aria-label="Atalhos de período"><span>Período rápido</span><button onClick={()=>setPreset(1)}>Hoje</button><button onClick={()=>setPreset(7)}>7 dias</button><button onClick={()=>setPreset(30)}>30 dias</button><button onClick={()=>{const d=new Date();setDataInicio(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-01`);setDataFim(localTodayISO())}}>Este mês</button></div>}
  <div className="segmented reports-tabs" role="tablist" aria-label="Tipos de relatório">{relatorioTabs.map(([key,Icon,label])=><button role="tab" aria-selected={active===key} key={key} className={active===key?'active':''} onClick={()=>setActive(key)}><Icon size={16}/>{label}</button>)}</div>
  {error&&<div className="alert danger"><AlertTriangle size={17}/><span>{error}</span></div>}
  {loading&&<div className="loading-strip"><RefreshCcw size={16}/> Carregando dados do relatorio...</div>}
  {loading&&!rel?<PageState loading message="Consolidando os dados do relatório selecionado."/>:<>
  {active==='vendas'&&<RelatorioVendasView rel={rel} rid={rid} dataInicio={dataInicio} dataFim={dataFim}/>}
  {active==='cancelamentos'&&<RelatorioCancelamentosView rel={rel} rid={rid} dataInicio={dataInicio} dataFim={dataFim}/>}
  {active==='caixa'&&<RelatorioCaixaView rel={rel}/>}
  {active==='estoque'&&<RelatorioEstoqueView rel={rel}/>}
  {active==='entregas'&&<RelatorioEntregasView rel={rel}/>}
  {active==='integracoes'&&<RelatorioIntegracoesView rel={rel}/>}</>}
  </>;
}

function RelatorioVendasView({rel,rid,dataInicio,dataFim}){
  const formas=rowsFromObject(rel?.porForma);
  const dias=Object.entries((rel?.criterioCaixa && rel?.porCaixa) ? rel.porCaixa : (rel?.porDia||{})).map(([k,v])=>({nome: rel?.criterioCaixa ? k : fmtDate(k),valor:Number(v||0)}));
  const horas=rowsFromObject(rel?.porHora);
  const status=rowsFromObject(rel?.porStatus);
  return <><section className="grid stats"><StatCard title="Total vendido" value={money(rel?.total||0)} sub="vendas confirmadas" icon={DollarSign} tone="green"/><StatCard title="Pedidos" value={rel?.quantidadePedidos||0} sub="sem cancelados/pendentes" icon={BarChart3} tone="blue"/><StatCard title="Ticket médio" value={money(rel?.ticketMedio||0)} sub="total por pedido válido" icon={CreditCard} tone="orange"/><StatCard title="Maior pedido" value={money(rel?.maiorPedido||0)} sub={`${fmtDate(dataInicio)} até ${fmtDate(dataFim)}`} icon={TrendingUp} tone="pink"/></section>
  <section className="grid two"><ChartPanel title={rel?.criterioCaixa?"Evolução por caixa":"Evolução diária"} sub={rel?.criterioCaixa?"Receita agrupada pela sessão de caixa, sem quebrar na virada do dia.":"Receita confirmada no período."}><SimpleArea data={dias}/></ChartPanel><ChartPanel title="Formas de pagamento" sub="Distribuição financeira."><SimpleBars data={formas}/></ChartPanel></section>
  <section className="grid two"><ChartPanel title="Vendas por hora" sub="Ajuda a identificar picos operacionais."><SimpleBars data={horas}/></ChartPanel><ChartPanel title="Status dos pedidos" sub="Quantidade por status operacional."><SimpleBars data={status} valueFormatter={number}/></ChartPanel></section>
  <section className="grid two"><div className="panel"><h2>Produtos mais vendidos</h2><div className="health">{produtosSemFrete(rel?.produtosMaisVendidos).map((p,i)=><div className="status-line" key={p.nome+i}><span>{i+1}. {p.nome}<small>Qtd: {p.quantidade}</small></span><strong>{money(p.total)}</strong></div>)}{!produtosSemFrete(rel?.produtosMaisVendidos).length&&<EmptyMini/>}</div></div><div className="panel"><h2>Restaurantes com mais vendas</h2><div className="health">{(rel?.porRestaurante||[]).map(row=><div className="status-line" key={row.restauranteId||row.nome}><span>{row.nome}<small>{row.pedidos} pedidos / ticket {money(row.ticketMedio)}</small></span><strong>{money(row.total)}</strong></div>)}{!(rel?.porRestaurante||[]).length&&<EmptyMini/>}</div></div></section>
  <section className="grid two"><div className="panel"><h2>Por origem</h2><div className="health">{Object.entries(rel?.porOrigem||{}).map(([k,v])=><div className="status-line" key={k}><span>{k}</span><strong>{money(v)}</strong></div>)}{!Object.keys(rel?.porOrigem||{}).length&&<EmptyMini/>}</div></div><div className="panel"><h2>Por dia da semana</h2><div className="health">{Object.entries(rel?.porDiaSemana||{}).map(([k,v])=><div className="status-line" key={k}><span>{k}</span><strong>{money(v)}</strong></div>)}{!Object.keys(rel?.porDiaSemana||{}).length&&<EmptyMini/>}</div></div></section>
  <div className="panel"><h2>Pedidos considerados</h2><p className="muted">{rel?.criterio||'Somente vendas confirmadas.'}</p><div className="table simple"><div className="tr th"><span>Pedido</span><span>Cliente</span><span>Forma</span><span>Status</span><span>Total</span><span>Caixa/Data</span></div>{(rel?.pedidos||[]).map(p=><div className="tr" key={p.id}><span>{p.numeroPedido||p.id?.slice(-6)}</span><span>{p.cliente||'--'}</span><span>{p.formaPagamento||'--'}</span><span>{p.status||'--'}</span><span>{money(p.total)}</span><span>{p.caixa||fmtDate(p.pagoEm||p.criadoEm)}</span></div>)}{!(rel?.pedidos||[]).length&&<EmptyMini/>}</div></div></>;
}

function RelatorioCancelamentosView({rel,rid,dataInicio,dataFim}){
  return <><section className="grid stats"><StatCard title="Pedidos cancelados" value={rel?.cancelados||0} sub={`${fmtDate(dataInicio)} ate ${fmtDate(dataFim)}`} icon={AlertTriangle} tone="orange"/><StatCard title="Estornos concluidos" value={rel?.estornosConcluidos||0} sub="Mercado Pago confirmado" icon={CreditCard} tone="green"/><StatCard title="Valor cancelado" value={money(rel?.valorCancelado||0)} sub="valor original dos pedidos" icon={TrendingDown} tone="pink"/><StatCard title="Valor estornado" value={money(rel?.valorEstornado||0)} sub={rid?'Restaurante':'Global'} icon={DollarSign} tone="blue"/></section>
  <section className="grid two"><div className="panel"><h2>Por restaurante</h2><div className="health">{(rel?.porRestaurante||[]).map(row=><div className="status-line" key={row.restauranteId}><span>{row.restaurante}<small>{row.cancelados} cancelados / {row.estornosConcluidos} estornos</small></span><strong>{money(row.valorEstornado)}</strong></div>)}{!(rel?.porRestaurante||[]).length&&<EmptyMini/>}</div></div><div className="panel"><h2>Resumo financeiro</h2><div className="health"><div className="status-line"><span>Valor cancelado</span><strong>{money(rel?.valorCancelado||0)}</strong></div><div className="status-line"><span>Valor estornado</span><strong>{money(rel?.valorEstornado||0)}</strong></div></div></div></section>
  <div className="panel"><h2>Pedidos cancelados e estornos</h2><div className="table simple"><div className="tr th"><span>Pedido</span><span>Restaurante</span><span>Cliente</span><span>Estorno</span><span>Valor</span><span>Data</span></div>{(rel?.pedidos||[]).map(p=><div className="tr" key={p.id}><span>{p.numeroPedido||p.id?.slice(-6)}</span><span>{p.restaurante||'--'}</span><span>{p.cliente||'--'}</span><span>{p.estornoStatus||'nao_aplicavel'}</span><span>{money(p.estornoValor||p.valorCancelado||0)}</span><span>{fmtDate(p.canceladoEm)}</span></div>)}{!(rel?.pedidos||[]).length&&<EmptyMini/>}</div></div></>;
}

function RelatorioCaixaView({rel}){
  const r=rel?.resumo||{};
  return <><section className="grid stats"><StatCard title="Vendas no caixa" value={money(r.totalVendas)} sub={`${number(r.pedidos)} pedidos`} icon={DollarSign} tone="green"/><StatCard title="Caixas" value={r.caixas||0} sub={`${r.caixasAbertos||0} abertos / ${r.caixasFechados||0} fechados`} icon={CreditCard} tone="blue"/><StatCard title="Dinheiro projetado" value={money(r.saldoDinheiroProjetado)} sub="dinheiro + suprimentos - sangrias" icon={WalletCards} tone="orange"/><StatCard title="Movimentos" value={r.movimentos||0} sub="sangrias, suprimentos e vendas" icon={Activity} tone="pink"/></section>
  <section className="grid two"><ChartPanel title="Pagamento no caixa" sub="Totais por forma registrados nas sessoes."><SimpleBars data={rowsFromObject(rel?.porForma)}/></ChartPanel><div className="panel"><h2>Restaurantes com maior caixa</h2><div className="health">{(rel?.porRestaurante||[]).map(row=><div className="status-line" key={row.restauranteId}><span>{row.nome}<small>{row.caixas} caixas / {row.pedidos} pedidos</small></span><strong>{money(row.vendas)}</strong></div>)}{!(rel?.porRestaurante||[]).length&&<EmptyMini/>}</div></div></section>
  <div className="panel"><h2>Sessoes de caixa</h2><div className="table caixa-sessions"><div className="tr th"><span>Restaurante</span><span>Operador</span><span>Status</span><span>Data operacional</span><span>Aberto em</span><span>Fechado em</span><span>Vendas</span><span>Pedidos</span></div>{(rel?.caixas||[]).map(c=><div className="tr" key={c.id}><span>{c.restaurante}</span><span>{c.operadorNome||'--'}</span><span>{c.status||'--'}</span><span>{fmtDate(c.dataOperacional||c.abertoEm)}</span><span>{fmtDateTime(c.abertoEm)}</span><span>{c.fechadoEm?fmtDateTime(c.fechadoEm):'Em aberto'}</span><span>{money(c.totalVendas)}</span><span>{number(c.totalPedidos)}</span></div>)}{!(rel?.caixas||[]).length&&<EmptyMini/>}</div></div></>;
}

function RelatorioEstoqueView({rel}){
  const r=rel?.resumo||{};
  const risco=percent(r.abaixoMinimo,r.insumos);
  return <><section className="grid stats"><StatCard title="Insumos" value={r.insumos||0} sub={`${r.abaixoMinimo||0} abaixo do mínimo (${risco})`} icon={Utensils} tone="blue"/><StatCard title="Custo em estoque" value={money(r.custoEstoque)} sub="baseado no custo médio" icon={DollarSign} tone="green"/><StatCard title="Receitas" value={r.receitas||0} sub={`${r.receitasCriticas||0} com gargalo`} icon={ClipboardList} tone="orange"/><StatCard title="Movimentos" value={r.movimentos||0} sub="entradas, baixas e ajustes" icon={Activity} tone="pink"/></section>
  <section className="grid two"><ChartPanel title="Movimentos de estoque" sub="Quantidade base por tipo no período."><SimpleBars data={rowsFromObject(rel?.porTipoMovimento)} valueFormatter={number}/></ChartPanel><div className="panel"><h2>Risco por restaurante</h2><div className="health">{(rel?.porRestaurante||[]).map(row=><div className="status-line" key={row.restauranteId}><span>{row.nome}<small>{row.insumos} insumos</small></span><strong>{row.abaixoMinimo} alertas</strong></div>)}{!(rel?.porRestaurante||[]).length&&<EmptyMini/>}</div></div></section>
  <section className="grid two"><div className="panel"><h2>Insumos abaixo do mínimo</h2><div className="health">{(rel?.abaixoMinimo||[]).map(i=><div className="status-line" key={i.id}><span>{i.nome}<small>{i.restaurante} / {i.baseUnit||'un'}</small></span><strong>{number(i.estoqueAtualBase)} / {number(i.estoqueMinimoBase)}</strong></div>)}{!(rel?.abaixoMinimo||[]).length&&<EmptyMini/>}</div></div><div className="panel"><h2>Receitas com gargalo</h2><div className="health">{(rel?.receitasCriticas||[]).map(r=><div className="status-line" key={r.receitaId}><span>{r.nome}<small>{r.gargalo?.nome||'Sem gargalo'}</small></span><strong>{number(r.produzAte)} un.</strong></div>)}{!(rel?.receitasCriticas||[]).length&&<EmptyMini/>}</div></div></section></>;
}

function RelatorioEntregasView({rel}){
  const r=rel?.resumo||{};
  return <><section className="grid stats"><StatCard title="Pedidos entrega" value={r.pedidosEntrega||0} sub={`${r.entregues||0} entregues`} icon={Truck} tone="blue"/><StatCard title="Em rota" value={r.emRota||0} sub={`${r.semEntregador||0} sem entregador`} icon={Activity} tone="orange"/><StatCard title="Entregadores" value={r.entregadores||0} sub={`${r.entregadoresAtivos||0} ativos / ${r.onlineHoje||0} online hoje`} icon={Users} tone="green"/><StatCard title="Total delivery" value={money(r.totalEntrega)} sub="pedidos do periodo" icon={DollarSign} tone="pink"/></section>
  <section className="grid two"><ChartPanel title="Status das entregas" sub="Quantidade por status operacional."><SimpleBars data={rowsFromObject(rel?.porStatus)} valueFormatter={number}/></ChartPanel><div className="panel"><h2>Ranking de entregadores</h2><div className="health">{(rel?.porEntregador||[]).map(e=><div className="status-line" key={e.entregadorId}><span>{e.nome}<small>{e.pedidos} pedidos</small></span><strong>{money(e.total)}</strong></div>)}{!(rel?.porEntregador||[]).length&&<EmptyMini/>}</div></div></section>
  <div className="panel"><h2>Pedidos recentes de entrega</h2><div className="table simple"><div className="tr th"><span>Pedido</span><span>Restaurante</span><span>Cliente</span><span>Status</span><span>Total</span><span>Data</span></div>{(rel?.pedidosRecentes||[]).map(p=><div className="tr" key={p.id}><span>{p.numeroPedido||p.id?.slice(-6)}</span><span>{p.restaurante}</span><span>{p.cliente||'--'}</span><span>{p.status||'--'}</span><span>{money(p.total)}</span><span>{fmtDate(p.criadoEm)}</span></div>)}{!(rel?.pedidosRecentes||[]).length&&<EmptyMini/>}</div></div></>;
}

function RelatorioIntegracoesView({rel}){
  const r=rel?.resumo||{};
  return <><section className="grid stats"><StatCard title="Bots ligados" value={r.botsLigados||0} sub={`${percent(r.botsLigados,r.restaurantes)} da base filtrada`} icon={Bot} tone="blue"/><StatCard title="Mercado Pago" value={r.mercadoPagoConectados||0} sub={`${r.cartaoAtivo||0} com cartao ativo`} icon={CreditCard} tone="green"/><StatCard title="iFood" value={r.ifoodConectados||0} sub="conexoes OAuth registradas" icon={Store} tone="orange"/><StatCard title="Pendencias" value={r.pendencias||0} sub={`${r.pushAtivos||0} pushes ativos`} icon={AlertTriangle} tone="pink"/></section>
  <div className="panel"><h2>Status por restaurante</h2><div className="table integrations"><div className="tr th"><span>Restaurante</span><span>Bot</span><span>iFood</span><span>Mercado Pago</span><span>Cartao</span><span>Push</span></div>{(rel?.linhas||[]).map(row=><div className="tr" key={row.restauranteId}><span>{row.nome}<small>{row.plano} / {row.statusAssinatura}</small></span><span><StatusDot ok={row.botLigado}/>{row.botEstado}</span><span><StatusDot ok={row.ifoodConectado}/>{row.ifoodConectado?'conectado':'pendente'}</span><span><StatusDot ok={row.mercadoPagoConectado}/>{row.mercadoPagoConectado?'conectado':'pendente'}</span><span><StatusDot ok={row.pagamentoCartaoAtivo}/>{row.pagamentoCartaoAtivo?'ativo':'inativo'}</span><span>{row.pushAtivos||0}</span></div>)}{!(rel?.linhas||[]).length&&<EmptyMini/>}</div></div></>;
}

function Relatorios({restaurantes,onLogout}){
  const hoje = localTodayISO();
  const [rid,setRid]=useState(''); const [dataInicio,setDataInicio]=useState(hoje); const [dataFim,setDataFim]=useState(hoje); const [rel,setRel]=useState(null); const [loading,setLoading]=useState(false); const [error,setError]=useState('');
  async function load(){
    if(dataInicio>dataFim){setError('A data inicial não pode ser maior que a final.');return}
    setLoading(true);setError('');
    try{const qs=new URLSearchParams({...(rid?{restauranteId:rid}:{}),dataInicio,dataFim}).toString(); setRel(await api(`/saas/relatorios/vendas?${qs}`));}
    catch(e){setError(e.message)}finally{setLoading(false)}
  }
  useEffect(()=>{ load().catch(()=>{}); },[]);
  function exportar(){const rows=[['Pedido','Cliente','Forma','Status','Status pagamento','Total','Data'],...(rel?.pedidos||[]).map(p=>[p.numeroPedido||p.id,p.cliente,p.formaPagamento,p.status,p.statusPagamento,Number(p.total||0).toFixed(2),p.pagoEm||p.criadoEm])];downloadCsv(`movyo-vendas-${dataInicio}-${dataFim}.csv`,rows)}
  return <><Header title="Relatórios de vendas" subtitle="Valores refinados: somente vendas confirmadas, usando pagoEm e, quando ausente, criadoEm." onLogout={onLogout}><select className="select-pill" value={rid} onChange={e=>setRid(e.target.value)}><option value="">Todos</option>{restaurantes.map(r=><option value={idOf(r)} key={idOf(r)}>{r.nome}</option>)}</select><input className="date-pill" type="date" value={dataInicio} onChange={e=>setDataInicio(e.target.value)}/><input className="date-pill" type="date" value={dataFim} onChange={e=>setDataFim(e.target.value)}/><button className="secondary" disabled={loading} onClick={load}><RefreshCcw size={17}/> {loading?'Calculando...':'Aplicar'}</button><button className="secondary" disabled={!rel?.pedidos?.length} onClick={exportar}><Download size={17}/> CSV</button></Header>
  {error&&<div className="alert danger"><AlertTriangle size={17}/><span>{error}</span></div>}
  <section className="grid stats"><StatCard title="Total vendido" value={money(rel?.total||0)} sub="vendas confirmadas" icon={DollarSign} tone="green"/><StatCard title="Pedidos" value={rel?.quantidadePedidos||0} sub="sem cancelados/pendentes" icon={BarChart3} tone="blue"/><StatCard title="Ticket médio" value={money(rel?.ticketMedio||0)} sub="total ÷ pedidos válidos" icon={CreditCard} tone="orange"/><StatCard title="Critério" value={rid?'Restaurante':'Global'} sub={`${fmtDate(dataInicio)} até ${fmtDate(dataFim)}`} icon={Eye} tone="pink"/></section>
  <section className="grid two"><div className="panel"><h2>Por forma de pagamento</h2><div className="health">{Object.entries(rel?.porForma||{}).map(([k,v])=><div className="status-line" key={k}><span>{k}</span><strong>{money(v)}</strong></div>)}{!Object.keys(rel?.porForma||{}).length&&<p className="muted">Sem vendas no período.</p>}</div></div><div className="panel"><h2>Por origem</h2><div className="health">{Object.entries(rel?.porOrigem||{}).map(([k,v])=><div className="status-line" key={k}><span>{k}</span><strong>{money(v)}</strong></div>)}{!Object.keys(rel?.porOrigem||{}).length&&<p className="muted">Sem dados de origem.</p>}</div></div></section>
  <section className="grid two"><div className="panel"><h2>Produtos mais vendidos</h2><div className="health">{produtosSemFrete(rel?.produtosMaisVendidos).map((p,i)=><div className="status-line" key={p.nome+i}><span>{i+1}. {p.nome}<small>Qtd: {p.quantidade}</small></span><strong>{money(p.total)}</strong></div>)}</div></div><div className="panel"><h2>{rel?.criterioCaixa?"Evolução por caixa":"Evolução diária"}</h2><div className="health">{Object.entries((rel?.criterioCaixa&&rel?.porCaixa)?rel.porCaixa:(rel?.porDia||{})).map(([k,v])=><div className="status-line" key={k}><span>{rel?.criterioCaixa?k:fmtDate(k)}</span><strong>{money(v)}</strong></div>)}</div></div></section>
  <div className="panel"><h2>Pedidos considerados</h2><p className="muted">{rel?.criterio||'Somente vendas confirmadas.'}</p><div className="table simple"><div className="tr th"><span>Pedido</span><span>Cliente</span><span>Forma</span><span>Status</span><span>Total</span><span>Caixa/Data</span></div>{(rel?.pedidos||[]).map(p=><div className="tr" key={p.id}><span>{p.numeroPedido||p.id?.slice(-6)}</span><span>{p.cliente||'—'}</span><span>{p.formaPagamento||'—'}</span><span>{p.status||'—'}</span><span>{money(p.total)}</span><span>{p.caixa||fmtDate(p.pagoEm||p.criadoEm)}</span></div>)}</div></div></>;
}

function Auditoria({restaurantes,onLogout}){
 const [rid,setRid]=useState(''),[data,setData]=useState({logs:[]}),[loading,setLoading]=useState(false),[error,setError]=useState('');
 async function load(){setLoading(true);setError('');try{const qs=new URLSearchParams({...(rid?{restauranteId:rid}:{}),limit:'300'});setData(await api(`/saas/auditoria?${qs}`))}catch(e){setError(e.message)}finally{setLoading(false)}}
 useEffect(()=>{load()},[]);
 return <><Header title="Auditoria" subtitle="Histórico de ações críticas em caixas, operadores, licenças e administração SaaS." onLogout={onLogout}><select className="select-pill" value={rid} onChange={e=>setRid(e.target.value)}><option value="">Todos os restaurantes</option>{restaurantes.map(r=><option key={idOf(r)} value={idOf(r)}>{r.nome}</option>)}</select><button className="secondary" onClick={load} disabled={loading}><RefreshCcw size={17}/> {loading?'Carregando...':'Atualizar'}</button></Header>{error&&<div className="alert danger"><AlertTriangle size={17}/>{error}</div>}<div className="panel"><div className="table simple"><div className="tr th"><span>Data</span><span>Ação</span><span>Usuário</span><span>Entidade</span><span>Rota</span><span>IP</span></div>{(data.logs||[]).map(l=><div className="tr" key={idOf(l)}><span>{fmtDate(l.criadoEm)}</span><span>{l.acao}</span><span>{l.usuarioNome||l.role||'—'}</span><span>{l.entidade} {l.entidadeId?String(l.entidadeId).slice(-6):''}</span><span>{l.metodo} {l.rota}</span><span>{l.ip||'—'}</span></div>)}{!loading&&!(data.logs||[]).length&&<div className="empty-mini">Nenhum registro de auditoria encontrado.</div>}</div></div></>;
}

function Admins({onLogout}){
  const [admins,setAdmins]=useState([]); const [editing,setEditing]=useState(null); const [loading,setLoading]=useState(false); const [error,setError]=useState(''); const notify=useToast();
  async function load(){setLoading(true);setError('');try{setAdmins(await api('/saas/admins'))}catch(err){setError(err.message)}finally{setLoading(false)}}
  useEffect(()=>{ load().catch(()=>{}); },[]);
  async function save(){ if(!editing.nome?.trim()||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(editing.email||'')){setError('Informe nome e e-mail válidos.');return} const id=idOf(editing); const payload={...editing}; setLoading(true);setError('');try{const saved=await api(id?`/saas/admins/${id}`:'/saas/admins',{method:id?'PUT':'POST',body:JSON.stringify(payload)}); setAdmins(prev=>prev.some(a=>idOf(a)===idOf(saved))?prev.map(a=>idOf(a)===idOf(saved)?saved:a):[saved,...prev]); setEditing(null);notify({title:id?'Administrador atualizado':'Administrador criado',message:saved.email})}catch(err){setError(err.message)}finally{setLoading(false)} }
  return <><Header title="Administradores SaaS" subtitle="Usuários internos, perfis e status de acesso." onLogout={onLogout}><button className="primary" onClick={()=>{setError('');setEditing({tipo:'full',ativo:true})}}><Plus size={18}/> Novo admin</button></Header>{error&&!editing&&<PageState message={error} onRetry={load}/>}<div className="panel"><div className="table simple"><div className="tr th"><span>Nome</span><span>E-mail</span><span>Perfil</span><span>Status</span><span>Ações</span><span></span></div>{admins.map(a=><div className="tr" key={idOf(a)}><span>{a.nome}</span><span>{a.email}</span><span><Badge tone="danger">{a.tipo||'full'}</Badge></span><span><Badge tone={a.ativo!==false?'success':'danger'}>{a.ativo!==false?'ativo':'inativo'}</Badge></span><span><button className="mini" onClick={()=>{setError('');setEditing(a)}}><Edit3 size={15}/> Editar</button></span><span></span></div>)}{!loading&&!admins.length&&!error&&<EmptyMini>Nenhum administrador encontrado.</EmptyMini>}</div></div>{editing&&<ModalShell title={idOf(editing)?'Editar administrador':'Novo administrador'} onClose={()=>!loading&&setEditing(null)}><div className="form-grid one"><label>Nome <em>Obrigatório</em><input autoFocus required value={editing.nome||''} onChange={e=>setEditing({...editing,nome:e.target.value})}/></label><label>E-mail <em>Obrigatório</em><input type="email" required value={editing.email||''} onChange={e=>setEditing({...editing,email:e.target.value})}/></label><label>Senha<input type="password" autoComplete="new-password" value={editing.senha||''} onChange={e=>setEditing({...editing,senha:e.target.value})} placeholder="Preencha apenas para alterar"/></label><label>Perfil<select value={editing.tipo||'full'} onChange={e=>setEditing({...editing,tipo:e.target.value})}><option value="full">Administrador completo</option><option value="suporte">Suporte</option><option value="financeiro">Financeiro</option></select></label><label>Status<select value={editing.ativo===false?'false':'true'} onChange={e=>setEditing({...editing,ativo:e.target.value==='true'})}><option value="true">Ativo</option><option value="false">Inativo</option></select></label></div>{error&&<div className="alert danger" role="alert"><AlertTriangle size={17}/><span>{error}</span></div>}<button className="primary full" disabled={loading} onClick={save}><Save size={17}/> {loading?'Salvando…':'Salvar administrador'}</button></ModalShell>}</>;
}

function App(){
  const routes=['overview','restaurantes','operacao','relatorios','saude','planos','auditoria','admins'];
  const routeFromHash=()=>{const value=location.hash.replace(/^#/,'').split('?')[0];return routes.includes(value)?value:'overview'};
  const [logged,setLogged]=useState(!!localStorage.getItem('movyo_saas_token')); const [active,setActive]=useState(routeFromHash); const [menuOpen,setMenuOpen]=useState(false);
  const [restaurantes,setRestaurantes]=useState([]); const [planos,setPlanos]=useState([]); const [overview,setOverview]=useState(null); const [operacao,setOperacao]=useState(null);
  const [appLoading,setAppLoading]=useState(false); const [appError,setAppError]=useState(''); const [lastUpdated,setLastUpdated]=useState(null); const [createRestaurant,setCreateRestaurant]=useState(false);
  const [online,setOnline]=useState(navigator.onLine); const [toasts,setToasts]=useState([]);
  const [admin,setAdmin]=useState(()=>{try{return JSON.parse(localStorage.getItem('movyo_saas_admin')||'null')}catch{return null}});
  function notify(item){const id=Date.now()+Math.random();setToasts(prev=>[...prev.slice(-3),{id,...item}]);setTimeout(()=>setToasts(prev=>prev.filter(x=>x.id!==id)),5000)}
  async function loadAll(filters={}){
    const qs = new URLSearchParams(Object.entries(filters).filter(([,v])=>v)).toString();
    setAppLoading(true);setAppError('');
    try{ const [rs,ps,ov] = await Promise.all([api('/saas/restaurantes'), api('/saas/planos'), api(`/saas/overview${qs?'?'+qs:''}`)]); setRestaurantes(rs); setPlanos(ps); setOverview(ov); setLastUpdated(new Date()); }
    catch(e){ setAppError(e.message); }
    finally{setAppLoading(false)}
  }
  useEffect(()=>{ if(logged) loadAll(); },[logged]);
  useEffect(()=>{const syncRoute=()=>setActive(routeFromHash());window.addEventListener('hashchange',syncRoute);return()=>window.removeEventListener('hashchange',syncRoute)},[]);
  useEffect(()=>{const up=()=>setOnline(true),down=()=>setOnline(false);window.addEventListener('online',up);window.addEventListener('offline',down);return()=>{window.removeEventListener('online',up);window.removeEventListener('offline',down)}},[]);
  useEffect(()=>{ if('serviceWorker' in navigator){ const register=()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}); if(document.readyState==='complete')register();else window.addEventListener('load',register); return()=>window.removeEventListener('load',register) } },[]);
  function navigate(key,options={}){setActive(key);setMenuOpen(false);if(location.hash!==`#${key}`)location.hash=key;if(options.create)setCreateRestaurant(true)}
  function loggedIn(data){if(data?.admin){localStorage.setItem('movyo_saas_admin',JSON.stringify(data.admin));setAdmin(data.admin)}setLogged(true)}
  function logout(){ localStorage.removeItem('movyo_saas_token');localStorage.removeItem('movyo_saas_admin');setAdmin(null);setLogged(false); }
  if(!logged) return <Login onLogin={loggedIn}/>;
  const nav=[['overview',BarChart3,'Visão geral'],['restaurantes',Building2,'Restaurantes'],['operacao',WalletCards,'Operação'],['relatorios',TrendingUp,'Relatórios'],['saude',Activity,'Saúde API'],['planos',CreditCard,'Planos'],['auditoria',ClipboardList,'Auditoria'],['admins',ShieldCheck,'Admins']];
  return <ToastContext.Provider value={notify}><div className={`app ${menuOpen?'menu-open':''}`}>{!online&&<div className="offline-banner" role="status">Você está offline. Os dados não serão atualizados até a conexão voltar.</div>}<button className="mobile-menu-btn" aria-expanded={menuOpen} aria-controls="main-navigation" onClick={()=>setMenuOpen(v=>!v)}><Menu size={20}/> Menu</button>{menuOpen&&<button className="mobile-backdrop" aria-label="Fechar menu" onClick={()=>setMenuOpen(false)} />}<aside className="sidebar" id="main-navigation"><div className="brand"><div className="brand-mark">M</div><div><strong>Movyo</strong><span>Admin SaaS</span></div></div><nav aria-label="Navegação principal">{nav.map(([key,Icon,label])=><button key={key} aria-current={active===key?'page':undefined} className={active===key?'active':''} onClick={()=>navigate(key)}><Icon size={18}/> {label}</button>)}</nav><div className="sidebar-profile"><div className="avatar">{String(admin?.nome||admin?.email||'A').slice(0,1).toUpperCase()}</div><div><strong>{admin?.nome||'Administrador'}</strong><span>{admin?.email||'Movyo SaaS'}</span></div><button aria-label="Sair" title="Sair" onClick={logout}><LogOut size={17}/></button></div></aside><main>{active==='overview'&&<Overview overview={overview} onRefresh={loadAll} onLogout={logout} restaurantes={restaurantes} onNavigate={navigate} loading={appLoading} error={appError} lastUpdated={lastUpdated?.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}/>} {active==='restaurantes'&&<>{appError&&!restaurantes.length?<><Header title="Restaurantes" subtitle="Clientes, licenças, cobrança e operação em uma visão única." onLogout={logout}/><PageState message={appError} onRetry={loadAll}/></>:<Restaurantes restaurantes={restaurantes} setRestaurantes={setRestaurantes} onLogout={logout} openCreate={createRestaurant} onCreateHandled={()=>setCreateRestaurant(false)}/>}</>} {active==='operacao'&&<Operacao operacao={operacao} setOperacao={setOperacao} restaurantes={restaurantes} onLogout={logout}/>} {active==='relatorios'&&<RelatoriosAvancados restaurantes={restaurantes} onLogout={logout}/>} {active==='saude'&&<SaudeApi onLogout={logout}/>} {active==='planos'&&<PlanoEditor planos={planos} setPlanos={setPlanos} onLogout={logout} loadError={appError} onRetry={loadAll}/>} {active==='auditoria'&&<Auditoria restaurantes={restaurantes} onLogout={logout}/>} {active==='admins'&&<Admins onLogout={logout}/>}</main><ToastRegion items={toasts} onDismiss={id=>setToasts(prev=>prev.filter(x=>x.id!==id))}/></div></ToastContext.Provider>;
}

const rootElement=document.getElementById('root');
const appRoot=window.__movyoSaasRoot||(window.__movyoSaasRoot=createRoot(rootElement));
appRoot.render(<App/>);
